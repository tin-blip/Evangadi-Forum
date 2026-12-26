import React, { useEffect, useRef, useState, useCallback } from "react";
import { Trash2 } from "lucide-react";
import { ragServices } from "../../services/rag/rag.services";
import RagAnswerBody from "./RagAnswerBody";
import styles from "./RagDocuments.module.css";

const MAX_PDF_BYTES = 10 * 1024 * 1024; // 10MB (matches rag.upload.config.js)

const formatBytes = (bytes) => {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const mb = bytes / (1024 * 1024);
  if (mb >= 1) return `${mb.toFixed(2)} MB`;
  const kb = bytes / 1024;
  return `${kb.toFixed(1)} KB`;
};

const RagDocuments = () => {
  // Library list state
  const [documents, setDocuments] = useState([]);
  const [isLoadingDocs, setIsLoadingDocs] = useState(true);
  const [loadError, setLoadError] = useState("");

  // Upload state
  const fileInputRef = useRef(null);
  const [selectedFile, setSelectedFile] = useState(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");

  // Active document & delete state
  const [activeDocId, setActiveDocId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  // PDF Reader state
  const [pdfObjectUrl, setPdfObjectUrl] = useState("");
  const [isLoadingPdf, setIsLoadingPdf] = useState(false);
  const [pdfError, setPdfError] = useState("");

  // Semantic search state
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState(null);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState("");

  // Ask with AI state
  const [aiQuestion, setAiQuestion] = useState("");
  const [aiResponse, setAiResponse] = useState(null);
  const [isAskingAi, setIsAskingAi] = useState(false);
  const [aiError, setAiError] = useState("");

  const activeDocument =
    documents.find((doc) => doc.document_id === activeDocId) || null;

  // 1. Fetch user's documents on mount
  const fetchDocuments = useCallback(async () => {
    setIsLoadingDocs(true);
    setLoadError("");
    try {
      const docs = await ragServices.listDocuments();
      setDocuments(docs);
    } catch (err) {
      setLoadError(err.response?.data?.message || "Could not load documents.");
    } finally {
      setIsLoadingDocs(false);
    }
  }, []);

  useEffect(() => {
    fetchDocuments();
  }, [fetchDocuments]);

  // 2. Poll metadata only for real database documents still in "processing"
  useEffect(() => {
    if (
      !activeDocument ||
      activeDocument.isTemporary ||
      activeDocument.status !== "processing"
    ) {
      return;
    }

    const intervalId = setInterval(async () => {
      try {
        const updated = await ragServices.getDocumentMeta(
          activeDocument.document_id,
        );
        if (updated && updated.status !== "processing") {
          setDocuments((prev) =>
            prev.map((d) =>
              d.document_id === updated.document_id ? { ...d, ...updated } : d,
            ),
          );
        }
      } catch {
        // Ignore transient polling errors
      }
    }, 3000);

    return () => clearInterval(intervalId);
  }, [activeDocument]);

  // 3. Load PDF Blob URL when activeDocument is "ready" & revoke on cleanup
  useEffect(() => {
    let currentUrl = "";
    let isCancelled = false;

    const loadPreview = async () => {
      if (!activeDocument || activeDocument.status !== "ready") {
        setPdfObjectUrl("");
        setPdfError("");
        return;
      }

      setIsLoadingPdf(true);
      setPdfError("");
      setPdfObjectUrl("");

      try {
        const url = await ragServices.fetchPdfObjectUrl(
          activeDocument.document_id,
        );
        if (isCancelled) {
          URL.revokeObjectURL(url);
          return;
        }
        currentUrl = url;
        setPdfObjectUrl(url);
      } catch (err) {
        if (!isCancelled) {
          setPdfError(
            err.response?.data?.message || "Could not load document preview.",
          );
        }
      } finally {
        if (!isCancelled) {
          setIsLoadingPdf(false);
        }
      }
    };

    loadPreview();

    return () => {
      isCancelled = true;
      if (currentUrl) {
        URL.revokeObjectURL(currentUrl);
      }
    };
  }, [activeDocument?.document_id, activeDocument?.status]);

  // Select document & reset per-document search/Q&A panels
  const handleSelectDocument = (documentId) => {
    if (documentId === activeDocId) return;
    setActiveDocId(documentId);
    setSearchQuery("");
    setSearchResults(null);
    setSearchError("");
    setAiQuestion("");
    setAiResponse(null);
    setAiError("");
  };

  // File selection handler
  const handleFileChange = (e) => {
    setUploadError("");
    const file = e.target.files?.[0];
    if (!file) {
      setSelectedFile(null);
      return;
    }

    if (
      file.type !== "application/pdf" &&
      !file.name.toLowerCase().endsWith(".pdf")
    ) {
      setUploadError("Only PDF files are allowed.");
      setSelectedFile(null);
      e.target.value = "";
      return;
    }

    if (file.size > MAX_PDF_BYTES) {
      setUploadError("PDF is too large. Maximum size is 10MB.");
      setSelectedFile(null);
      e.target.value = "";
      return;
    }

    setSelectedFile(file);
  };

  // Upload PDF handler (shows a temporary "processing" card immediately)
  const handleUpload = async () => {
    if (!selectedFile || isUploading) return;

    const fileToUpload = selectedFile;
    const tempId = `temp-${Date.now()}`;

    // Add a temporary document with status "processing" right away
    const optimisticDoc = {
      document_id: tempId,
      title: fileToUpload.name,
      byte_size: fileToUpload.size,
      status: "processing",
      isTemporary: true,
    };

    setIsUploading(true);
    setUploadError("");
    setDocuments((prev) => [optimisticDoc, ...prev]);
    handleSelectDocument(tempId);

    // Clear the file picker immediately
    setSelectedFile(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
    try {
      // 2. Wait for backend upload + text extraction + embeddings to finish
      const createdDoc = await ragServices.uploadPdf(fileToUpload);

      if (createdDoc) {
        // 3. Replace the temporary "processing" item with the real database document
        setDocuments((prev) =>
          prev.map((doc) => (doc.document_id === tempId ? createdDoc : doc)),
        );
        setActiveDocId(createdDoc.document_id);
      } else {
        await fetchDocuments();
      }
    } catch (err) {
      // 4. Remove the temporary item if the upload failed
      setDocuments((prev) => prev.filter((doc) => doc.document_id !== tempId));
      setActiveDocId((prevId) => (prevId === tempId ? null : prevId));
      setUploadError(
        err.response?.data?.message ||
          "Failed to upload PDF. Please try again.",
      );
    } finally {
      setIsUploading(false);
    }
  };

  // Delete document handler
  const handleDeleteDocument = async (e, documentId) => {
    e.stopPropagation();
    if (deletingId) return;

    setDeletingId(documentId);
    try {
      await ragServices.deleteDocument(documentId);
      setDocuments((prev) =>
        prev.filter((doc) => doc.document_id !== documentId),
      );
      if (activeDocId === documentId) {
        setActiveDocId(null);
      }
    } catch (err) {
      setLoadError(err.response?.data?.message || "Could not delete document.");
    } finally {
      setDeletingId(null);
    }
  };

  // Semantic search submit
  const handleSearchSubmit = async (e) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    if (!trimmed || !activeDocument || isSearching) return;

    setIsSearching(true);
    setSearchError("");

    try {
      const data = await ragServices.searchInDocument(
        activeDocument.document_id,
        trimmed,
        5,
      );
      setSearchResults(data.results || []);
    } catch (err) {
      setSearchError(err.response?.data?.message || "Search failed.");
      setSearchResults(null);
    } finally {
      setIsSearching(false);
    }
  };

  // Ask with AI submit
  const handleAskSubmit = async (e) => {
    e.preventDefault();
    const trimmed = aiQuestion.trim();
    if (!trimmed || !activeDocument || isAskingAi) return;

    setIsAskingAi(true);
    setAiError("");

    try {
      const result = await ragServices.queryDocument(
        activeDocument.document_id,
        trimmed,
      );
      setAiResponse(result);
    } catch (err) {
      setAiError(err.response?.data?.message || "Could not get an answer.");
      setAiResponse(null);
    } finally {
      setIsAskingAi(false);
    }
  };

  const getStatusClassName = (status) => {
    switch ((status || "processing").toLowerCase()) {
      case "ready":
        return styles.ragStatusReady;
      case "failed":
        return styles.ragStatusFailed;
      default:
        return styles.ragStatusProcessing;
    }
  };

  return (
    <div className={styles.ragPage}>
      {/* Header Banner */}
      <header className={styles.ragHeroCard}>
        <span className={styles.ragEyebrow}>KNOWLEDGE BASE</span>
        <h1 className={styles.ragPageTitle}>Private PDF library</h1>
        <p className={styles.ragPageSubtitle}>
          Upload study or reference PDFs to your own workspace. Each file is
          indexed for semantic search and optional AI answers that cite passages
          from that document only. File size limits apply on the server; other
          users never see your uploads.
        </p>
      </header>

      {/* Global Load Error Banner */}
      {loadError && (
        <div
          className={`${styles.ragAlertBanner} ${styles.ragAlertError}`}
          role="alert"
        >
          {loadError}
        </div>
      )}

      {/* Two-Column Workspace */}
      <div className={styles.ragWorkspaceGrid}>
        {/* LEFT COLUMN: LIBRARY */}
        <aside className={styles.ragCard}>
          <div className={styles.ragCardHeader}>
            <h2>Library</h2>
            <p>Add PDFs here. Processing runs once per upload.</p>
          </div>

          {/* Upload Drop/Picker Box */}
          <div className={styles.ragUploadBox}>
            <p className={styles.ragUploadHint}>
              Accepted format: PDF. Maximum file size is enforced by the server.
            </p>

            <input
              ref={fileInputRef}
              type="file"
              accept="application/pdf,.pdf"
              onChange={handleFileChange}
              className={styles.ragHiddenInput}
              disabled={isUploading}
            />

            <div className={styles.ragUploadActions}>
              <button
                type="button"
                className={styles.ragBtnSecondary}
                onClick={() => fileInputRef.current?.click()}
                disabled={isUploading}
              >
                Choose file
              </button>

              <button
                type="button"
                className={styles.ragBtnPrimary}
                onClick={handleUpload}
                disabled={!selectedFile || isUploading}
              >
                {isUploading ? "Uploading..." : "Upload"}
              </button>
            </div>

            {selectedFile ? (
              <div className={styles.ragSelectedFilePill}>
                <span
                  className={styles.ragSelectedFileName}
                  title={selectedFile.name}
                >
                  {selectedFile.name}
                </span>
                <span className={styles.ragSelectedFileSize}>
                  {formatBytes(selectedFile.size)}
                </span>
              </div>
            ) : (
              <p className={styles.ragNoFileText}>No file selected.</p>
            )}

            {uploadError && (
              <div className={styles.ragInlineError} role="alert">
                {uploadError}
              </div>
            )}
          </div>

          {/* Document List States */}
          <div className={styles.ragDocListContainer}>
            {isLoadingDocs ? (
              <p className={styles.ragMutedState}>Loading your library...</p>
            ) : documents.length === 0 ? (
              <p className={styles.ragMutedState}>
                Your library is empty. Upload a PDF to index it for search and
                Q&amp;A.
              </p>
            ) : (
              <ul className={styles.ragDocList}>
                {documents.map((doc) => {
                  const isActive = doc.document_id === activeDocId;
                  const status = (doc.status || "processing").toLowerCase();

                  return (
                    <li
                      key={doc.document_id}
                      className={`${styles.ragDocItem} ${
                        isActive ? styles.isActive : ""
                      }`}
                      onClick={() => handleSelectDocument(doc.document_id)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          handleSelectDocument(doc.document_id);
                        }
                      }}
                    >
                      <div className={styles.ragDocItemInfo}>
                        <span className={styles.ragDocTitle} title={doc.title}>
                          {doc.title}
                        </span>
                        <span
                          className={`${styles.ragStatusBadge} ${getStatusClassName(
                            status,
                          )}`}
                        >
                          {status.toUpperCase()}
                        </span>
                      </div>

                      <button
                        type="button"
                        className={styles.ragDeleteBtn}
                        title="Delete document"
                        aria-label={`Delete ${doc.title}`}
                        disabled={deletingId === doc.document_id}
                        onClick={(e) =>
                          handleDeleteDocument(e, doc.document_id)
                        }
                      >
                        {deletingId === doc.document_id ? (
                          "..."
                        ) : (
                          <Trash2 size={20} strokeWidth={2} />
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </aside>

        {/* RIGHT COLUMN: ACTIVE DOCUMENT WORKSPACE */}
        <section className={styles.ragMainColumn}>
          {!activeDocument ? (
            <div className={styles.ragCard}>
              <div className={styles.ragEmptyDashedBox}>
                Choose a document from the library to open the reader, run
                semantic search over its text, and ask questions with
                AI-assisted answers grounded in that file.
              </div>
            </div>
          ) : activeDocument.status !== "ready" ? (
            <div className={styles.ragCard}>
              <div className={styles.ragEmptyDashedBox}>
                {activeDocument.status === "failed" ? (
                  <>
                    This document failed processing.{" "}
                    {activeDocument.error_message && (
                      <span>Reason: {activeDocument.error_message}</span>
                    )}
                  </>
                ) : (
                  <>
                    This document is not ready for preview or AI tools. Current
                    status: <strong>{activeDocument.status}</strong>.
                  </>
                )}
              </div>
            </div>
          ) : (
            <>
              {/* 1. PDF READER CARD */}
              <div className={styles.ragCard}>
                <div className={styles.ragCardHeader}>
                  <h2>Reader</h2>
                  <p>Inline preview of the selected PDF.</p>
                </div>

                {isLoadingPdf ? (
                  <p className={styles.ragMutedState}>
                    Loading document preview...
                  </p>
                ) : pdfError ? (
                  <div className={styles.ragInlineError} role="alert">
                    {pdfError}
                  </div>
                ) : pdfObjectUrl ? (
                  <iframe
                    src={pdfObjectUrl}
                    title={activeDocument.title}
                    className={styles.ragPdfIframe}
                  />
                ) : null}
              </div>

              {/* 2. SEMANTIC SEARCH CARD */}
              <div className={styles.ragCard}>
                <div className={styles.ragCardHeader}>
                  <h2>Semantic search</h2>
                  <p>
                    Finds passages by meaning (embeddings), not only exact
                    keywords.
                  </p>
                </div>

                <form
                  className={styles.ragToolForm}
                  onSubmit={handleSearchSubmit}
                >
                  <label
                    htmlFor="rag-search-input"
                    className={styles.ragFieldLabel}
                  >
                    Search query
                  </label>
                  <input
                    id="rag-search-input"
                    type="text"
                    className={styles.ragTextInput}
                    placeholder="Describe the topic or phrase you are looking for"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    disabled={isSearching}
                  />
                  <button
                    type="submit"
                    className={styles.ragBtnPrimary}
                    disabled={!searchQuery.trim() || isSearching}
                  >
                    {isSearching ? "Searching..." : "Search"}
                  </button>
                </form>

                {searchError && (
                  <div className={styles.ragInlineError} role="alert">
                    {searchError}
                  </div>
                )}

                {searchResults && (
                  <div className={styles.ragSearchResults}>
                    {searchResults.length === 0 ? (
                      <p className={styles.ragMutedState}>
                        No matching passages found above the similarity
                        threshold.
                      </p>
                    ) : (
                      <ul className={styles.ragExcerptList}>
                        {searchResults.map((item) => (
                          <li
                            key={item.chunkId}
                            className={styles.ragExcerptItem}
                          >
                            <div className={styles.ragExcerptMeta}>
                              <span>Passage #{item.chunkIndex + 1}</span>
                              <span className={styles.ragScorePill}>
                                Match: {(item.score * 100).toFixed(1)}%
                              </span>
                            </div>
                            <p className={styles.ragExcerptText}>
                              {item.excerpt}
                            </p>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </div>

              {/* 3. ASK WITH AI CARD */}
              <div className={styles.ragCard}>
                <div className={styles.ragCardHeader}>
                  <h2>Ask with AI</h2>
                  <p>
                    Answers use only retrieved excerpts from this PDF, with
                    citations where possible. When the document includes code,
                    the reply may show it in formatted blocks you can copy.
                  </p>
                </div>

                <form className={styles.ragToolForm} onSubmit={handleAskSubmit}>
                  <label
                    htmlFor="rag-ask-input"
                    className={styles.ragFieldLabel}
                  >
                    Question
                  </label>
                  <textarea
                    id="rag-ask-input"
                    rows={3}
                    className={styles.ragTextareaInput}
                    placeholder="Ask a clear question in plain language. If the document does not cover it, the model should say so."
                    value={aiQuestion}
                    onChange={(e) => setAiQuestion(e.target.value)}
                    disabled={isAskingAi}
                  />
                  <button
                    type="submit"
                    className={styles.ragBtnPrimary}
                    disabled={!aiQuestion.trim() || isAskingAi}
                  >
                    {isAskingAi ? "Thinking..." : "Ask"}
                  </button>
                </form>

                {aiError && (
                  <div className={styles.ragInlineError} role="alert">
                    {aiError}
                  </div>
                )}

                {aiResponse && (
                  <RagAnswerBody
                    answer={aiResponse.answer}
                    citations={aiResponse.citations}
                  />
                )}
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
};
export default RagDocuments;
