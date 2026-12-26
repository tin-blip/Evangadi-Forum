import express from "express";
import { authenticateUser } from "../../../middleware/authentication.js";

import {
  uploadPdf,
  createDocumentMulterErrorHandler,
} from "../config/rag.upload.config.js";

import {
  createDocumentController,
  listDocumentsController,
  deleteDocumentController,
  getDocumentMetaController,
  queryRagDocument,
  searchInDocumentController,
  getDocumentFileController,
} from "../controller/rag.controller.js";

import {
  documentIdParamValidation,
  queryRagDocumentValidation,
  searchInDocumentValidation,
} from "../validations/rag.validation.js";

const router = express.Router();

/**
 * @route POST /api/rag/documents
 * @desc Upload a PDF, extract text, chunk it and create embeddings
 * @access Protected (Requires Bearer token)
 */
router.post(
  "/documents",
  authenticateUser, // must come BEFORE uploadPdf (it sets req.user)
  uploadPdf,
  createDocumentMulterErrorHandler,
  createDocumentController,
);

router.get(
  "/documents/:documentId",
  authenticateUser,
  documentIdParamValidation,
  getDocumentMetaController,
);

router.get(
  "/documents/:documentId/search",
  authenticateUser,
  searchInDocumentValidation,
  searchInDocumentController,
);

/**
 * @route POST /api/rag/documents/:documentId/query
 * @desc Ask a question answered only from the user's PDF
 * @access Protected
 */
router.post(
  "/documents/:documentId/query",
  authenticateUser,
  queryRagDocumentValidation,
  queryRagDocument,
);

// List documents
router.get("/documents", authenticateUser, listDocumentsController);

router.get(
  "/documents/:documentId/file",
  authenticateUser,
  documentIdParamValidation,
  getDocumentFileController,
);

router.delete(
  "/documents/:documentId",
  authenticateUser,
  documentIdParamValidation,
  deleteDocumentController,
);

export default router;
