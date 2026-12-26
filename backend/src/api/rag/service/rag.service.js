import "dotenv/config";
import fs from "fs/promises";
import path from "path";
import { PDFParse } from "pdf-parse";
import { UPLOADS_ROOT } from "../config/rag.upload.config.js";
import { GoogleGenAI } from "@google/genai";


import { safeExecute } from "../../../../db/config.js";

import {
  BadRequestError,
  NotFoundError,
} from "../../../utils/errors/index.js";

import { generateQuestionEmbedding } from "../../question/service/vector.service.js";
import { chunkText } from "./rag.chunking.js";

// Gemini configuration
const GEMINI_EMBEDDING_MODEL =
  process.env.GEMINI_EMBEDDING_MODEL || "gemini-embedding-001";

const GEMINI_TEXT_MODEL =
  process.env.GEMINI_TEXT_MODEL || "gemini-1.5-flash-latest";

const GEMINI_API_KEY = process.env.GEMINI_API_KEY;

const TOP_K = 5;

let genAI = null;

if (GEMINI_API_KEY && GEMINI_API_KEY !== "your_gemini_api_key_here") {
  try {
    genAI = new GoogleGenAI({ apiKey: GEMINI_API_KEY });
  } catch (e) {
    console.warn("Failed to initialize GoogleGenAI for RAG:", e.message);
  }
}

// Check whether a document belongs to the logged-in user
export const assertOwnedDocument = async ({ documentId, userId }) => {
  const sql = ` 
    SELECT
      document_id,
      user_id,
      title,
      mime_type,
      storage_path,
      byte_size,
      status,
      error_message,
      created_at,
      updated_at
    FROM documents
    WHERE document_id = ? AND user_id = ?
    LIMIT 1
  `;

  const rows = await safeExecute(sql, [documentId, userId]);

  if (!rows || rows.length === 0) {
    throw new NotFoundError("Document not found.");
  }

  return rows[0];
};

// Get document metadata
export const getDocumentMetaService = async ({ documentId, userId }) => {
  const row = await assertOwnedDocument({ documentId, userId });

  return {
    document_id: row.document_id,
    title: row.title,
    mime_type: row.mime_type,
    byte_size: row.byte_size,
    status: row.status,
    error_message: row.error_message,
    created_at: row.created_at,
    updated_at: row.updated_at,
    user_id: row.user_id,
    storage_path: row.storage_path,
  };
};

// List documents belonging to a user
export const listDocumentsForUserService = async (userId) => {
  const sql = ` 
    SELECT
      document_id,
      title,
      mime_type,
      byte_size,
      status,
      error_message,
      created_at,
      updated_at
    FROM documents
    WHERE user_id = ?
    ORDER BY created_at DESC
  `;

  const rows = await safeExecute(sql, [userId]);

  return rows;
};

// Delete a document and its physical PDF file
export const deleteDocumentService = async ({ documentId, userId }) => {
  // Step 1: Verify document ownership
  const doc = await assertOwnedDocument({ documentId, userId });

  // Step 2: Construct the actual PDF location
  const fullPath = path.resolve(UPLOADS_ROOT, doc.storage_path);

  // Step 3: Delete the physical PDF
  await fs.unlink(fullPath);

  // Step 4: Delete the database record
  // Related chunks and vectors are deleted through CASCADE.
  await safeExecute(
    "DELETE FROM documents WHERE document_id = ? AND user_id = ?",
    [documentId, userId],
  );

  return { id: documentId };
};

// Calculate cosine similarity between two embedding vectors

// ---------- small database helpers (upload) ----------

async function insertProcessingDocument({
  userId,
  title,
  storagePath,
  byteSize,
  mimeType,
}) {
  const result = await safeExecute(
    `INSERT INTO documents (user_id, title, mime_type, storage_path, byte_size, status)
     VALUES (?, ?, ?, ?, ?, 'processing')`,
    [userId, title, mimeType, storagePath, byteSize],
  );
  return result.insertId;
}

async function updateDocumentStatus(documentId, status, errorMessage = null) {
  await safeExecute(
    "UPDATE documents SET status = ?, error_message = ? WHERE document_id = ?",
    [status, errorMessage, documentId],
  );
}

async function getDocumentById(documentId) {
  const rows = await safeExecute(
    "SELECT * FROM documents WHERE document_id = ?",
    [documentId],
  );
  return rows[0] || null;
}

// ---------- PDF text extraction ----------

export async function extractPdfText(absolutePath) {
  const buffer = await fs.readFile(absolutePath);
  const parser = new PDFParse({ data: buffer });
  try {
    const result = await parser.getText();
    return result.text;
  } finally {
    await parser.destroy();
  }
}

// ---------- store chunks + vectors ----------

async function storeChunksWithVectors(documentId, embeddedChunks) {
  for (let index = 0; index < embeddedChunks.length; index += 1) {
    const { content, embedding } = embeddedChunks[index];

    const chunkResult = await safeExecute(
      "INSERT INTO document_chunks (document_id, chunk_index, content) VALUES (?, ?, ?)",
      [documentId, index, content],
    );

    await safeExecute(
      `INSERT INTO document_chunk_vectors (chunk_id, source_text, embedding, status)
       VALUES (?, ?, ?, 'ready')`,
      [chunkResult.insertId, content, JSON.stringify(embedding)],
    );
  }
}

// ---------- upload service ----------

export async function createDocumentFromUploadService({ userId, file }) {
  if (!file) {
    throw new BadRequestError(
      'No PDF uploaded. Send the file in the form-data field named "file".',
    );
  }

  // multer reads file names as latin1; convert back so Amharic names stay correct
  const title = Buffer.from(file.originalname, "latin1").toString("utf8");
  const storagePath = path.posix.join(String(userId), file.filename);

  const documentId = await insertProcessingDocument({
    userId,
    title,
    storagePath,
    byteSize: file.size,
    mimeType: file.mimetype,
  });

  try {
    const text = await extractPdfText(file.path);
    const chunks = chunkText(text);

    if (chunks.length === 0) {
      throw new Error(
        "No readable text found in this PDF (it may be a scanned image).",
      );
    }

    // embed everything first, so nothing is saved if Gemini fails
    const embeddedChunks = [];
    for (const content of chunks) {
      const { embedding } = await generateQuestionEmbedding(content, {
        taskType: "RETRIEVAL_DOCUMENT",
      });
      embeddedChunks.push({ content, embedding });
    }

    await storeChunksWithVectors(documentId, embeddedChunks);
    await updateDocumentStatus(documentId, "ready");
  } catch (error) {
    console.error("RAG document processing failed:", error);
    // remove any half-saved chunks (vectors are removed by CASCADE)
    await safeExecute("DELETE FROM document_chunks WHERE document_id = ?", [
      documentId,
    ]);
    await updateDocumentStatus(
      documentId,
      "failed",
      String(error.message || "Processing failed").slice(0, 500),
    );
  }

  return getDocumentById(documentId);
}

// ---------- similarity helpers (search) ----------

export function calculateCosineSimilarity(vectorA, vectorB) {
  if (
    !Array.isArray(vectorA) ||
    !Array.isArray(vectorB) ||
    vectorA.length !== vectorB.length ||
    vectorA.length === 0
  ) {
    return 0;
  }

  let dotProduct = 0;
  let magnitudeA = 0;
  let magnitudeB = 0;

  for (let i = 0; i < vectorA.length; i += 1) {
    if (!Number.isFinite(vectorA[i]) || !Number.isFinite(vectorB[i])) {
      return 0;
    }

    dotProduct += vectorA[i] * vectorB[i];
    magnitudeA += vectorA[i] * vectorA[i];
    magnitudeB += vectorB[i] * vectorB[i];
  }

  if (magnitudeA === 0 || magnitudeB === 0) return 0;

  return (
    dotProduct / (Math.sqrt(magnitudeA) * Math.sqrt(magnitudeB))
  );
}

// Convert stored embeddings into arrays
function parseEmbedding(value) {
  if (Array.isArray(value)) return value;

  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  return [];
}
// Semantic search inside a document
export const searchInDocumentService = async ({
  documentId,
  userId,
  query,
  k = 5,
}) => {
  const document = await assertOwnedDocument({ documentId, userId });

  if (document.status !== "ready") {
    throw new BadRequestError("Document is not ready for search.");
  }

  const { embedding: queryEmbedding } = await generateQuestionEmbedding(
    query,
    {
      taskType: "RETRIEVAL_QUERY",
    },
  );

  const vectors = await safeExecute(
    `SELECT
       dc.chunk_id,
       dc.chunk_index,
       dc.content AS excerpt,
       dcv.embedding
     FROM document_chunks dc
     JOIN document_chunk_vectors dcv
       ON dcv.chunk_id = dc.chunk_id
     WHERE dc.document_id = ?
       AND dcv.status = 'ready'
     ORDER BY dc.chunk_index ASC`,
    [documentId],
  );

  const threshold =
    process.env.RAG_SEARCH_THRESHOLD !== undefined
      ? Number(process.env.RAG_SEARCH_THRESHOLD)
      : 0.45;

  const results = vectors
    .map((row) => ({
      chunkId: row.chunk_id,
      chunkIndex: row.chunk_index,
      score: calculateCosineSimilarity(
        queryEmbedding,
        parseEmbedding(row.embedding),
      ),
      excerpt: row.excerpt,
    }))
    .filter((row) => row.score >= threshold)
    .sort((a, b) => b.score - a.score)
    .slice(0, k)
    .map((row) => ({
      ...row,
      score: Number(row.score.toFixed(6)),
    }));

  return { query, results };
};

// Retrieve document chunks for RAG
// TODO: Replace this basic retrieval with semantic retrieval.
const searchDocumentChunks = async (documentId, query, k) => {
  return safeExecute(
    `SELECT chunk_id, chunk_index, content
     FROM document_chunks
     WHERE document_id = ?
     ORDER BY chunk_index
     LIMIT ${Number(k)}`,
    [documentId],
  );
};

// Generate an answer using only retrieved document chunks
export const answerFromRagChunksService = async (query, chunks) => {
  if (!chunks || chunks.length === 0) {
    return {
      answer: "I couldn't find information about that in this document.",
      citations: [],
      chunksUsed: 0,
    };
  }

  if (!genAI) {
    throw new BadRequestError("Gemini API is not configured.");
  }

  const context = chunks
    .map((chunk, i) => `[${i + 1}] ${chunk.content}`)
    .join("\n\n");

  const prompt = `You answer questions using ONLY the document excerpts below.

Rules:
- Use only the excerpts.
- Do not use outside knowledge.
- If the answer is not in the excerpts, reply exactly:
"I couldn't find information about that in this document."
- Cite the excerpts you used like [1], [2].

Excerpts:
${context}

Question: ${query}`;

  const response = await genAI.models.generateContent({
    model: GEMINI_TEXT_MODEL,
    contents: prompt,
  });

  const answer = response.text?.trim();

  if (!answer) {
    throw new BadRequestError("AI could not generate an answer.");
  }

  const citations = chunks.map((chunk, i) => ({
    ref: i + 1,
    chunkId: chunk.id ?? chunk.chunk_id,
    excerpt: chunk.content.slice(0, 200),
  }));

  return {
    answer,
    citations,
    chunksUsed: chunks.length,
  };
};

// Main RAG question-answering function
export const queryRagDocumentService = async ({
  documentId,
  userId,
  query,
}) => {
  const document = await assertOwnedDocument({ documentId, userId });

if (document.status !== "ready") {
  throw new BadRequestError("Document is not ready for querying.");
}

const chunks = await searchDocumentChunks(
  documentId,
  query,
  TOP_K,
);

return answerFromRagChunksService(query, chunks);
};