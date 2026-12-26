import { apiClient } from "../core/api.client";

const RAG_BASE_URL = "/api/rag/documents";

export const ragServices = {
  /**
   * GET /api/rag/documents
   * Returns an array of document objects.
   */
  listDocuments: async () => {
    const response = await apiClient.get(RAG_BASE_URL);
    return response.data?.data ?? [];
  },
  /**
   * POST /api/rag/documents
   * Sends multipart/form-data with field name "file".
   */
  uploadPdf: async (file, onUploadProgress) => {
    const formData = new FormData();
    formData.append("file", file);

    const response = await apiClient.post(RAG_BASE_URL, formData, {
      headers: {
        "Content-Type": "multipart/form-data",
      },
      timeout: 60000, // PDF parsing + +chunking + embedding + storing
      onUploadProgress,
    });
    return response.data?.data;
  },

  /**
   * GET /api/rag/documents/:documentId
   * Fetches document metadata (used when polling processing documents).
   */
  getDocumentMeta: async (documentId) => {
    const response = await apiClient.get(`${RAG_BASE_URL}/${documentId}`);
    return response.data?.data;
  },

  /**
   * DELETE /api/rag/documents/:documentId
   */
  deleteDocument: async (documentId) => {
    const response = await apiClient.delete(`${RAG_BASE_URL}/${documentId}`);
    return response.data?.data;
  },

  /**
   * GET /api/rag/documents/:documentId/search?query=...&k=5
   * Returns { query, results: [{ chunkId, chunkIndex, score, excerpt }] }
   */
  searchInDocument: async (documentId, query, k = 5) => {
    const response = await apiClient.get(
      `${RAG_BASE_URL}/${documentId}/search`,
      {
        params: { query, k },
        timeout: 30000,
      },
    );
    return response.data?.data ?? { query, results: [] };
  },

  /**
   * POST /api/rag/documents/:documentId/query
   * Body: { query }
   * Returns top-level { answer, citations: [{ ref, chunkId, excerpt }], chunksUsed }
   */
  queryDocument: async (documentId, query) => {
    const response = await apiClient.post(
      `${RAG_BASE_URL}/${documentId}/query`,
      { query },
      { timeout: 60000 },
    );
    return response.data;
  },
  /**
   * GET /api/rag/documents/:documentId/file
   * Fetches PDF binary as a Blob and creates a local Object URL.
   * Caller MUST call URL.revokeObjectURL(url) on cleanup.
   */
  fetchPdfObjectUrl: async (documentId) => {
    const response = await apiClient.get(`${RAG_BASE_URL}/${documentId}/file`, {
      responseType: "blob",
      timeout: 30000,
    });
    const pdfBlob = new Blob([response.data], { type: "application/pdf" });
    return URL.createObjectURL(pdfBlob);
  },
};
