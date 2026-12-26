import path from "path";
import fs from "fs";
import { StatusCodes } from "http-status-codes";

import {
  createDocumentFromUploadService,
  listDocumentsForUserService,
  assertOwnedDocument,
  deleteDocumentService,
  getDocumentMetaService,
  queryRagDocumentService,
  searchInDocumentService,
} from "../service/rag.service.js";

import { UPLOADS_ROOT } from "../config/rag.upload.config.js";

import { NotFoundError } from "../../../utils/errors/index.js";

// Create a document from an uploaded PDF
export const createDocumentController = async (req, res, next) => {
  try {
    const document = await createDocumentFromUploadService({
      userId: req.user.id,
      file: req.file,
    });

    const message =
      document.status === "ready"
        ? "Document uploaded and processed."
        : "Document uploaded, but processing failed.";

    res.status(StatusCodes.CREATED).json({
      success: true,
      message,
      data: document,
    });
  } catch (error) {
    next(error);
  }
};

// Get all documents belonging to the logged-in user
export const listDocumentsController = async (req, res, next) => {
  try {
    const docs = await listDocumentsForUserService(req.user.id);

    res.status(StatusCodes.OK).json({
      success: true,
      message: "Documents fetched successfully.",
      data: docs,
    });
  } catch (error) {
    next(error);
  }
};

// Get a document's PDF file
export const getDocumentFileController = async (req, res, next) => {
  try {
    const doc = await assertOwnedDocument({
      documentId: req.params.documentId,
      userId: req.user.id,
    });

    const fullPath = path.isAbsolute(doc.storage_path)
      ? doc.storage_path
      : path.resolve(UPLOADS_ROOT, doc.storage_path);

    if (!fs.existsSync(fullPath)) {
      throw new NotFoundError("PDF file not found on disk");
    }

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader(
      "Content-Disposition",
      `inline; filename="${encodeURIComponent(doc.title)}"`,
    );

    res.sendFile(fullPath);
  } catch (error) {
    next(error);
  }
};

// Delete a document
export const deleteDocumentController = async (req, res, next) => {
  try {
    const result = await deleteDocumentService({
      documentId: req.params.documentId,
      userId: req.user.id,
    });

    res.status(StatusCodes.OK).json({
      success: true,
      message: "Document deleted successfully.",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

// Get document metadata
export const getDocumentMetaController = async (req, res, next) => {
  try {
    const document = await getDocumentMetaService({
      documentId: req.params.documentId,
      userId: req.user.id,
    });

    res.status(StatusCodes.OK).json({
      success: true,
      message: "Document fetched successfully.",
      data: document,
    });
  } catch (error) {
    next(error);
  }
};

// Search within a document
export const searchInDocumentController = async (req, res, next) => {
  try {
    const data = await searchInDocumentService({
      documentId: req.params.documentId,
      userId: req.user.id,
      query: req.query.query,
      k: req.query.k ? Number(req.query.k) : 5,
    });

    res.status(StatusCodes.OK).json({
      success: true,
      message: "Ranked chunk excerpts",
      data,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/rag/documents/:documentId/query
 * Answers a question using only the content of the user's PDF.
 */
export const queryRagDocument = async (req, res, next) => {
  try {
    const { documentId } = req.params;
    const { query } = req.body;
    const userId = req.user?.userId ?? req.user?.id;

    const result = await queryRagDocumentService({
      documentId,
      userId,
      query,
    });

    return res.status(200).json(result);
  } catch (error) {
    next(error);
  }
};
