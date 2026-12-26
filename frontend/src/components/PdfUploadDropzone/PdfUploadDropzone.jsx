import { useRef, useState } from "react";
import { AlertCircle, CheckCircle2, FileText, Loader2, Upload } from "lucide-react";
import { uploadPdf } from "../../services/rag/rag.service.js";
import styles from "./PdfUploadDropzone.module.css";

function formatFileSize(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 KB";
  const megabytes = bytes / (1024 * 1024);
  if (megabytes >= 1) return `${megabytes.toFixed(2)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function isPdf(file) {
  if (!file) return false;
  const hasPdfName = file.name.toLowerCase().endsWith(".pdf");
  const hasPdfType = !file.type || file.type === "application/pdf";
  return hasPdfName && hasPdfType;
}

/**
 * Reusable T-25b upload control. The parent owns the document list and can add
 * the returned document through `onUploaded` without coupling this component to
 * the rest of the RAG page.
 */
export default function PdfUploadDropzone({
  onUploaded = () => {},
  uploadAction = uploadPdf,
}) {
  const inputRef = useRef(null);
  const [selectedFile, setSelectedFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const processFile = async (file) => {
    setError("");
    setSuccessMessage("");

    if (!isPdf(file)) {
      setSelectedFile(null);
      setError("Only PDF files can be uploaded.");
      return;
    }

    setSelectedFile(file);
    setUploading(true);

    try {
      const document = await uploadAction(file);
      onUploaded(document);
      setSuccessMessage(`${file.name} was uploaded successfully.`);
      setSelectedFile(null);
    } catch (uploadError) {
      setError(uploadError.message || "PDF upload failed. Please try again.");
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const handleInputChange = (event) => {
    const file = event.target.files?.[0];
    if (file) processFile(file);
  };

  const handleDrop = (event) => {
    event.preventDefault();
    setDragActive(false);
    if (uploading) return;

    const file = event.dataTransfer.files?.[0];
    if (file) processFile(file);
  };

  return (
    <section
      className={`${styles.dropzone} ${
        dragActive ? styles["dropzone--active"] : ""
      }`}
      aria-labelledby="pdf-upload-heading"
      onDragEnter={(event) => {
        event.preventDefault();
        if (!uploading) setDragActive(true);
      }}
      onDragOver={(event) => event.preventDefault()}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          setDragActive(false);
        }
      }}
      onDrop={handleDrop}
    >
      <div className={styles.header}>
        <span className={styles.icon} aria-hidden>
          <Upload size={18} />
        </span>
        <div>
          <h2 id="pdf-upload-heading">Upload a PDF</h2>
          <p>Drag and drop a document here, or choose one from your device.</p>
        </div>
      </div>

      <p className={styles.hint}>PDF only · Maximum file size 10 MB</p>

      <input
        ref={inputRef}
        id="rag-pdf-file"
        className={styles.fileInput}
        type="file"
        accept="application/pdf,.pdf"
        disabled={uploading}
        onChange={handleInputChange}
      />

      <label
        htmlFor="rag-pdf-file"
        className={`${styles.chooseButton} ${
          uploading ? styles["chooseButton--disabled"] : ""
        }`}
        aria-disabled={uploading}
      >
        <Upload size={16} />
        Choose PDF
      </label>

      {uploading && (
        <div className={styles.uploading} role="status" aria-live="polite">
          <Loader2 size={16} className={styles.spinner} />
          Uploading…
        </div>
      )}

      {selectedFile && (
        <div className={styles.fileRow}>
          <FileText size={17} aria-hidden />
          <span className={styles.fileName}>{selectedFile.name}</span>
          <span className={styles.fileSize}>
            {formatFileSize(selectedFile.size)}
          </span>
        </div>
      )}

      {error && (
        <p className={styles.error} role="alert">
          <AlertCircle size={16} aria-hidden />
          {error}
        </p>
      )}

      {successMessage && (
        <p className={styles.success} role="status">
          <CheckCircle2 size={16} aria-hidden />
          {successMessage}
        </p>
      )}
    </section>
  );
}
