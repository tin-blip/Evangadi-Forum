import { GoogleGenAI } from "@google/genai";
import { safeExecute } from "../../../../db/config.js";
import { BadRequestError } from "../../../utils/errors/index.js";

const GEMINI_EMBEDDING_MODEL =
  process.env.GEMINI_EMBEDDING_MODEL || "gemini-embedding-001";

const GEMINI_API_KEY = process.env.GEMINI_API_KEY;

// const RECOMMEND_THRESHOLD = Number(process.env.RECOMMEND_THRESHOLD) || 0.75;

const RECOMMEND_THRESHOLD =
  process.env.RECOMMEND_THRESHOLD !== undefined
    ? Number(process.env.RECOMMEND_THRESHOLD)
    : 0.75;

// const RECOMMEND_K = Number(process.env.RECOMMEND_K) || 5;

const RECOMMEND_K =
  process.env.RECOMMEND_K !== undefined ? Number(process.env.RECOMMEND_K) : 5;

if (!GEMINI_API_KEY) {
  throw new Error("GEMINI_API_KEY environment variable is required");
}
const ai = new GoogleGenAI({ apiKey: GEMINI_API_KEY });

/**
 * Utility to collapse consecutive whitespace characters into a single space
 * and trim leading/trailing whitespace for consistent text formatting.
 * @param {string} value - The input text to normalize.
 * @returns {string} The normalized text with collapsed whitespace and trimmed ends.
 */
function normalizeWhitespace(value) {
  return value.replace(/\s+/g, " ").trim();
}
/**
 * Normalize the question title by converting to lowercase, applying Unicode NFKC normalization,
 * and collapsing multiple whitespace characters into single spaces. This ensures consistent
 * text formatting for downstream tasks such as duplicate detection and vector generation.
 * Example: " What's NEW in    AI? " → "what's new in ai?";
 * @param {{title: string}} param - An object containing the question title.
 * @returns {string} The normalized question text.
 */
export function normalizeQuestionText({ title }) {
  return normalizeWhitespace(`${title || ""}`.normalize("NFKC").toLowerCase());
}
// /**
//  * Calculate cosine similarity between two embedding vectors.
//  * Formula: cos(θ) = (A · B) / (||A|| * ||B||)
//  *
//  * @param {number[]} vectorA - First embedding vector
//  * @param {number[]} vectorB - Second embedding vector
//  * @returns {number} Similarity score between -1 and 1 (typically 0 to 1 for embeddings)
//  * @throws {Error} If vectors have different lengths
//  */
// export function calculateCosineSimilarity(vectorA, vectorB) {
//   // Validate vectors have same length
//   if (vectorA.length !== vectorB.length) {
//     throw new Error(
//       `Vectors must have the same length. Got ${vectorA.length} and ${vectorB.length}`,
//     );
//   }

//   // Calculate dot product (sum of element-wise multiplication)
//   let dotProduct = 0;
//   for (let i = 0; i < vectorA.length; i++) {
//     dotProduct += vectorA[i] * vectorB[i];
//   }
//   // Calculate magnitude of vectorA (square root of sum of squares)
//   let magnitudeA = 0;
//   for (let i = 0; i < vectorA.length; i++) {
//     magnitudeA += vectorA[i] * vectorA[i];
//   }
//   magnitudeA = Math.sqrt(magnitudeA);

//   // Calculate magnitude of vectorB (square root of sum of squares)
//   let magnitudeB = 0;
//   for (let i = 0; i < vectorB.length; i++) {
//     magnitudeB += vectorB[i] * vectorB[i];
//   }
//   magnitudeB = Math.sqrt(magnitudeB);

//   // Handle edge case: return 0 if either magnitude is 0
//   if (magnitudeA === 0 || magnitudeB === 0) {
//     return 0;
//   }

//   // Return dot product divided by product of magnitudes
//   return dotProduct / (magnitudeA * magnitudeB);
// }

/**
 * Calculate cosine similarity between two embedding vectors.
 * Formula: cos(θ) = (A · B) / (||A|| * ||B||)
 *
 * @param {number[]} vectorA - First embedding vector
 * @param {number[]} vectorB - Second embedding vector
 * @returns {number} Similarity score between -1 and 1.
 * Returns 0 if either vector has zero magnitude.
 * @throws {TypeError} If inputs are not arrays or contain invalid numbers.
 * @throws {Error} If vectors have different lengths.
 */
export function calculateCosineSimilarity(vectorA, vectorB) {
  // Validate input types
  if (!Array.isArray(vectorA) || !Array.isArray(vectorB)) {
    throw new TypeError("Both vectors must be arrays");
  }

  // Validate vector dimensions
  if (vectorA.length !== vectorB.length) {
    throw new Error(
      `Vectors must have the same length. Got ${vectorA.length} and ${vectorB.length}`,
    );
  }

  // Validate numerical values
  if (!vectorA.every(Number.isFinite) || !vectorB.every(Number.isFinite)) {
    throw new TypeError("Vectors must contain only finite numbers");
  }

  // Calculate dot product and magnitudes
  let dotProduct = 0;
  let magnitudeA = 0;
  let magnitudeB = 0;

  for (let i = 0; i < vectorA.length; i++) {
    dotProduct += vectorA[i] * vectorB[i];
    magnitudeA += vectorA[i] * vectorA[i];
    magnitudeB += vectorB[i] * vectorB[i];
  }

  magnitudeA = Math.sqrt(magnitudeA);
  magnitudeB = Math.sqrt(magnitudeB);

  // Handle zero vectors
  if (magnitudeA === 0 || magnitudeB === 0) {
    return 0;
  }

  // Calculate cosine similarity
  const similarity = dotProduct / (magnitudeA * magnitudeB);

  // Keep result within valid mathematical range
  return Math.max(-1, Math.min(1, similarity));
}

/**
 * Generate a normalized embedding for the provided question text using the Gemini API.
 *
 * @param {string} sourceText - The text to embed.
 * @param {Object} [options] - Optional parameters to customize the embedding generation.
 * @param {string} [options.taskType='RETRIEVAL_DOCUMENT'] - The specific Gemini task type.
 *                         Use 'RETRIEVAL_QUERY' when generating embeddings for user searches.
 * @returns {Promise<{embedding: Array<number>}>} The normalized embedding vector.
 * @throws {Error} If the embedding response is invalid or missing values.
 */

export async function generateQuestionEmbedding(sourceText, options = {}) {
  const { taskType = "RETRIEVAL_DOCUMENT" } = options;

  // if (!sourceText || typeof sourceText !== "string") {
  //   throw new BadRequestError("Question text is required for embedding.");
  // }

  if (typeof sourceText !== "string" || !sourceText.trim()) {
    throw new BadRequestError("Question text is required for embedding.");
  }

  try {
    const response = await ai.models.embedContent({
      model: GEMINI_EMBEDDING_MODEL,
      contents: sourceText,
      config: {
        taskType,
        outputDimensionality: 768,
      },
    });

    const values = response.embeddings?.[0]?.values; //[0.0123213, -0.12324, .....]
    // if (!Array.isArray(values) || values.length === 0) {
    //   throw new Error(
    //     `Invalid embedding returned. Expected 768 dimensions, received ${values?.length || 0}.`,
    //   );
    // }

    if (!Array.isArray(values) || values.length !== 768) {
      throw new Error(
        `Invalid embedding returned. Expected 768 dimensions, received ${values?.length || 0}.`,
      );
    }
    if (!values.every(Number.isFinite)) {
      throw new Error("Embedding contains invalid numerical values.");
    }

    console.log("Embedding generated successfully.");
    console.log("Embedding length:", values.length);
    return {
      embedding: values,
    };
  } catch (error) {
    console.error("Gemini embedding generation failed:", error);
    throw error;
  }
}

/**
 * Validate that an embedding is a valid array of numbers.
 * @param {*} embedding - The embedding to validate.
 * @throws {Error} If embedding is invalid.
 */
function validateEmbedding(embedding) {
  if (!Array.isArray(embedding)) {
    throw new Error("Embedding must be an array");
  }
  if (embedding.length === 0) {
    throw new Error("Embedding cannot be empty");
  }
  // if (!embedding.every((v) => typeof v === "number" && !isNaN(v))) {
  //   throw new Error("Embedding must contain only valid numbers");
  // }
  if (!embedding.every(Number.isFinite)) {
    throw new Error("Embedding must contain only finite numbers");
  }
}

/**
 * Store or update embedding vector in MySQL question_vectors table.
 * Uses INSERT ... ON DUPLICATE KEY UPDATE for upsert behavior.
 *
 * @param {Object} payload - The payload containing question and embedding data.
 * @param {number|string} payload.questionId - The ID of the question.
 * @param {string} payload.sourceText - The normalized source text used for embedding.
 * @param {Array<number>} [payload.embedding=[]] - The full-dimensional embedding vector from Gemini.
 * @param {string} [payload.status='ready'] - The status of the vector (e.g., 'ready', 'failed').
 * @returns {Promise<void>}
 */
export async function storeQuestionVector({
  questionId,
  sourceText,
  embedding = [],
  status = "ready",
}) {
  // Handle empty embeddings for failed status
  if (status === "failed" || !embedding || embedding.length === 0) {
    const sql = `
      INSERT INTO question_vectors (question_id, source_text, embedding, status)
      VALUES (?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE
        source_text = VALUES(source_text),
        embedding = VALUES(embedding),
        status = VALUES(status),
        updated_at = CURRENT_TIMESTAMP
    `;
    await safeExecute(sql, [
      questionId,
      sourceText,
      JSON.stringify([]),
      "failed",
    ]);
    return;
  }
  // Validate embedding before storage
  validateEmbedding(embedding);

  // Store embedding as JSON string using JSON.stringify()
  const embeddingJson = JSON.stringify(embedding);

  // Implement MySQL INSERT ... ON DUPLICATE KEY UPDATE for upsert
  const sql = `
    INSERT INTO question_vectors (question_id, source_text, embedding, status)
    VALUES (?, ?, ?, ?)
    ON DUPLICATE KEY UPDATE
      source_text = VALUES(source_text),
      embedding = VALUES(embedding),
      status = VALUES(status),
      updated_at = CURRENT_TIMESTAMP
  `;

  try {
    await safeExecute(sql, [questionId, sourceText, embeddingJson, status]);
  } catch (error) {
    console.error("=== MYSQL UPSERT ERROR ===");
    console.error("Operation: storeQuestionVector");
    console.error(`Question ID: ${questionId}`);
    console.error(`Embedding length: ${embedding.length}`);
    console.error(`Status: ${status}`);
    console.error("SQL:", sql.trim().replace(/\s+/g, " "));
    console.error("Error:", error);
    console.error("===========================");
    throw error;
  }
}

async function retrieveReadyEmbeddings() {
  // Query question_vectors table with status='ready' filter
  const sql = `
    SELECT question_id, embedding
    FROM question_vectors
    WHERE status = ?
  `;

  try {
    const rows = await safeExecute(sql, ["ready"]);

    // Parse and validate embeddings
    const embeddings = [];
    for (const row of rows) {
      try {
        // The database driver might already parse JSON columns into objects/arrays.
        // If it's already an array, use it directly; otherwise, parse it.
        const embedding =
          typeof row.embedding === "string"
            ? JSON.parse(row.embedding)
            : row.embedding;

        // Add valid embedding to results
        embeddings.push({
          questionId: row.question_id,
          embedding: embedding,
        });
      } catch (parseError) {
        console.warn(
          `Skipping question ${row.question_id}: failed to parse embedding JSON`,
          parseError,
        );
        continue;
      }
    }

    return embeddings;
  } catch (error) {
    console.error("=== MYSQL RETRIEVE EMBEDDINGS ERROR ===");
    console.error("Operation: retrieveReadyEmbeddings");
    console.error("Error:", error);
    console.error("=======================================");
    throw error;
  }
}

/**
 * Find similar questions using text.
 *
 * @param {Object} params
 * @param {string} params.sourceText
 * @param {number} [params.threshold]
 * @param {number} [params.k]
 * @returns {Promise<Object>}
 */
export async function findSimilarQuestionsByText({ sourceText, threshold, k }) {
  if (typeof sourceText !== "string" || !sourceText.trim()) {
    throw new BadRequestError("Search text is required.");
  }

  // Normalize parameters.
  const normalizedK =
    Number.isInteger(k) && k > 0 ? Math.min(k, 20) : RECOMMEND_K;

  const normalizedThreshold =
    Number.isFinite(threshold) && threshold >= 0 && threshold <= 1
      ? threshold
      : RECOMMEND_THRESHOLD;

  // Normalize search text.
  const normalizedSourceText = normalizeQuestionText({
    title: sourceText,
  });

  // Generate query embedding.
  let embeddingResult;

  try {
    embeddingResult = await generateQuestionEmbedding(normalizedSourceText, {
      taskType: "RETRIEVAL_QUERY",
    });
  } catch (error) {
    console.error("Gemini API error during question search:", error);

    throw new ServiceUnavailableError(
      "Failed to generate embedding for search query. Please try again later.",
    );
  }

  const queryEmbedding = embeddingResult.embedding;

  validateEmbedding(queryEmbedding);

  // Retrieve stored embeddings.
  let storedEmbeddings;

  try {
    storedEmbeddings = await retrieveReadyEmbeddings();
  } catch (error) {
    console.error("Database error retrieving stored embeddings:", error);

    throw error;
  }

  // Calculate similarity scores.
  const similarities = [];

  for (const stored of storedEmbeddings) {
    try {
      const score = calculateCosineSimilarity(queryEmbedding, stored.embedding);

      if (score >= normalizedThreshold) {
        similarities.push({
          questionId: stored.questionId,
          score,
        });
      }
    } catch (error) {
      console.warn(
        `Failed to calculate similarity for question ${stored.questionId}:`,
        error.message,
      );

      continue;
    }
  }

  // Sort by descending similarity.
  similarities.sort((a, b) => b.score - a.score);

  // Limit results to top K.
  const topResults = similarities.slice(0, normalizedK);

  if (topResults.length === 0) {
    return {
      ...embeddingResult,
      similarQuestions: [],
    };
  }

  // Fetch question details.
  const questionIds = topResults.map((result) => result.questionId);

  const placeholders = questionIds.map(() => "?").join(",");

  // const sql = `
  //   SELECT
  //     q.question_id AS questionId,
  //     q.question_hash AS questionHash,
  //     q.title,
  //     q.content,
  //     q.created_at AS createdAt,
  //     q.updated_at AS updatedAt,
  //     u.user_id AS userId,
  //     u.first_name AS firstName,
  //     u.last_name AS lastName,
  //     COUNT(DISTINCT a.answer_id) AS answerCount

  //   FROM questions q

  //   JOIN users u
  //     ON u.user_id = q.user_id

  //   LEFT JOIN answers a
  //     ON a.question_id = q.question_id

  //   WHERE q.question_id IN (${placeholders})

  //   GROUP BY
  //     q.question_id,
  //     q.question_hash,
  //     q.title,
  //     q.content,
  //     q.created_at,
  //     q.updated_at,
  //     u.user_id,
  //     u.first_name,
  //     u.last_name
  // `;

  const sql = `
    SELECT
      q.question_id AS questionId,
      q.question_hash AS questionHash,
      q.title,
      q.content,
      q.created_at AS createdAt,
      q.updated_at AS updatedAt,
      u.user_id AS userId,
      u.first_name AS firstName,
      u.last_name AS lastName,
      u.avatar_url AS avatarUrl,
      COUNT(DISTINCT CASE WHEN au.is_active = 1 THEN a.answer_id END) AS answerCount

    FROM questions q

    JOIN users u
      ON u.user_id = q.user_id

    LEFT JOIN answers a
      ON a.question_id = q.question_id

    LEFT JOIN users au
      ON au.user_id = a.user_id

    WHERE q.question_id IN (${placeholders})
      AND u.is_active = 1

    GROUP BY
      q.question_id,
      q.question_hash,
      q.title,
      q.content,
      q.created_at,
      q.updated_at,
      u.user_id,
      u.first_name,
      u.last_name,
      u.avatar_url
  `;

  let rows;

  try {
    rows = await safeExecute(sql, questionIds);
  } catch (error) {
    console.error("Failed to fetch similar question details:", error);

    throw error;
  }

  // Map MySQL results to question objects
  const questionMap = {};
  rows.forEach((row) => {
    questionMap[String(row.questionId)] = {
      id: row.questionId,
      questionHash: row.questionHash,
      title: row.title,
      content: row.content,
      answerCount: row.answerCount,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      author: {
        id: row.userId,
        firstName: row.firstName,
        lastName: row.lastName,
      },
    };
  });

  // Return results with scores, preserving sort order
  const similarQuestions = topResults
    .filter((result) => questionMap[String(result.questionId)])
    .map((result) => ({
      score: Number(result.score.toFixed(6)),
      ...questionMap[String(result.questionId)],
    }));

  return {
    ...embeddingResult,
    similarQuestions,
  };
}

export async function findSimilarQuestionsByQuestionId({
  questionId,
  threshold,
  k,
}) {
  if (questionId === undefined || questionId === null || questionId === "") {
    throw new BadRequestError("Question ID is required.");
  }

  // Normalize parameters.
  const normalizedK =
    Number.isInteger(k) && k > 0 ? Math.min(k, 20) : RECOMMEND_K;

  const normalizedThreshold =
    Number.isFinite(threshold) && threshold >= 0 && threshold <= 1
      ? threshold
      : RECOMMEND_THRESHOLD;

  // Retrieve source embedding.
  const sql = `
    SELECT embedding, status
    FROM question_vectors
    WHERE question_id = ?
  `;

  let rows;

  try {
    rows = await safeExecute(sql, [questionId]);
  } catch (error) {
    console.error("Failed to retrieve source question embedding:", error);

    throw error;
  }

  // Return empty array when source embedding is missing.
  if (!rows || rows.length === 0) {
    return [];
  }

  const row = rows[0];

  // Check embedding status.
  if (row.status !== "ready") {
    return [];
  }

  // Parse source embedding.
  let sourceEmbedding;

  try {
    sourceEmbedding =
      typeof row.embedding === "string"
        ? JSON.parse(row.embedding)
        : row.embedding;

    validateEmbedding(sourceEmbedding);
  } catch (error) {
    console.warn(
      `Invalid embedding for question ${questionId}:`,
      error.message,
    );

    return [];
  }

  // Retrieve all other ready embeddings.
  let storedEmbeddings;

  try {
    storedEmbeddings = await retrieveReadyEmbeddings();
  } catch (error) {
    console.error("Failed to retrieve stored embeddings:", error);

    throw error;
  }

  // Calculate similarities.
  const similarities = [];

  for (const stored of storedEmbeddings) {
    // Exclude source question.
    if (String(stored.questionId) === String(questionId)) {
      continue;
    }

    try {
      const score = calculateCosineSimilarity(
        sourceEmbedding,
        stored.embedding,
      );

      if (score >= normalizedThreshold) {
        similarities.push({
          questionId: stored.questionId,
          score,
        });
      }
    } catch (error) {
      console.warn(
        `Similarity calculation failed for question ${stored.questionId}:`,
        error.message,
      );

      continue;
    }
  }

  // Sort by descending similarity.
  similarities.sort((a, b) => b.score - a.score);

  // Select top K results.
  const topResults = similarities.slice(0, normalizedK);

  if (topResults.length === 0) {
    return [];
  }

  // Fetch matching question details.
  const questionIds = topResults.map((result) => result.questionId);

  const placeholders = questionIds.map(() => "?").join(",");

  const detailsSql = `
    SELECT
      q.question_id AS questionId,
      q.question_hash AS questionHash,
      q.title,
      q.content,
      q.created_at AS createdAt,
      q.updated_at AS updatedAt,
      u.user_id AS userId,
      u.first_name AS firstName,
      u.last_name AS lastName,
      COUNT(DISTINCT a.answer_id) AS answerCount

    FROM questions q

    JOIN users u
      ON u.user_id = q.user_id

    LEFT JOIN answers a
      ON a.question_id = q.question_id

    WHERE q.question_id IN (${placeholders})

    GROUP BY
      q.question_id,
      q.question_hash,
      q.title,
      q.content,
      q.created_at,
      q.updated_at,
      u.user_id,
      u.first_name,
      u.last_name
  `;

  let questionRows;

  try {
    questionRows = await safeExecute(detailsSql, questionIds);
  } catch (error) {
    console.error("Failed to fetch similar question details:", error);

    throw error;
  }

  // Map questions by ID.
  const questionMap = new Map();

  for (const question of questionRows) {
    questionMap.set(String(question.questionId), {
      id: question.questionId,
      questionHash: question.questionHash,
      title: question.title,
      content: question.content,
      answerCount: question.answerCount,
      createdAt: question.createdAt,
      updatedAt: question.updatedAt,

      author: {
        id: question.userId,
        firstName: question.firstName,
        lastName: question.lastName,
      },
    });
  }

  // Return ranked questions with similarity scores.
  const similarQuestions = topResults
    .filter((result) => questionMap.has(String(result.questionId)))
    .map((result) => ({
      score: Number(result.score.toFixed(6)),
      ...questionMap.get(String(result.questionId)),
    }));

  return similarQuestions;
}

//Last function
/**
 * Get the current vector search configuration values from environment variables or defaults.
 * @returns {Object} The current vector configuration values.
 */
export function getVectorConfig() {
  return {
    recommendThreshold: RECOMMEND_THRESHOLD,
    recommendK: RECOMMEND_K,
  };
}
