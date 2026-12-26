import multer from "multer";
import fs from "fs";
import path from "path";
import crypto from "crypto";
import { fileURLToPath } from "url";
import { BadRequestError } from "../../../utils/errors/index.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// PDFs are saved in backend/uploads/<userId>/
export const UPLOADS_ROOT = path.resolve(__dirname, "../../../../uploads");
export const MAX_PDF_SIZE = 10 * 1024 * 1024; // 10MB

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    // req.user is set by authenticateUser, which runs before this
    const userDir = path.join(UPLOADS_ROOT, String(req.user.id));
    fs.mkdirSync(userDir, { recursive: true });
    cb(null, userDir);
  },
  filename: (req, file, cb) => {
    const uniqueName = `${Date.now()}-${crypto.randomBytes(6).toString("hex")}.pdf`;
    cb(null, uniqueName);
  },
});

const fileFilter = (req, file, cb) => {
  const isPdf =
    file.mimetype === "application/pdf" &&
    path.extname(file.originalname).toLowerCase() === ".pdf";

  if (!isPdf) {
    return cb(new BadRequestError("Only PDF files are allowed."));
  }
  cb(null, true);
};

// Use as middleware: expects ONE file in the form-data field named "file"
export const uploadPdf = multer({
  storage,
  fileFilter,
  limits: { fileSize: MAX_PDF_SIZE, files: 1 },
}).single("file");

// Error-handling middleware: turns multer errors into clean 400 responses
export const createDocumentMulterErrorHandler = (err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    if (err.code === "LIMIT_FILE_SIZE") {
      return next(
        new BadRequestError("PDF is too large. Maximum size is 10MB."),
      );
    }
    if (err.code === "LIMIT_UNEXPECTED_FILE") {
      return next(
        new BadRequestError(
          'Upload exactly one PDF in the form-data field named "file".',
        ),
      );
    }
    return next(new BadRequestError(err.message));
  }
  return next(err);
};
