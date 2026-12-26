import { body, param, query } from "express-validator";
import { validationErrorHandler } from "../../../middleware/validation-handler.js";

// Validate document ID
export const documentIdParamValidation = [
  param("documentId")
    .notEmpty()
    .withMessage("Document ID is required")
    .isInt({ min: 1 })
    .withMessage("Invalid Document ID")
    .toInt(),
  validationErrorHandler,
];

// Validate semantic document search
export const searchInDocumentValidation = [
  param("documentId")
    .notEmpty()
    .withMessage("Document ID is required")
    .isInt({ min: 1 })
    .withMessage("Invalid Document ID")
    .toInt(),

  query("query")
    .notEmpty()
    .withMessage("Query is required")
    .isString()
    .withMessage("Query must be a string")
    .isLength({ min: 1, max: 2000 })
    .withMessage("Query must be between 1 and 2000 characters")
    .trim(),

  query("k")
    .optional()
    .isInt({ min: 1, max: 20 })
    .withMessage("k must be between 1 and 20")
    .toInt(),

  validationErrorHandler,
];

// Validate RAG question
export const queryRagDocumentValidation = [
  param("documentId")
    .notEmpty()
    .withMessage("Document ID is required")
    .isInt({ min: 1 })
    .withMessage("Document ID must be a positive integer")
    .toInt(),

  body("query")
    .notEmpty()
    .withMessage("Query is required")
    .isString()
    .withMessage("Query must be a string")
    .trim()
    .isLength({ min: 3, max: 1000 })
    .withMessage("Query must be between 3 and 1000 characters"),

  validationErrorHandler,
];
