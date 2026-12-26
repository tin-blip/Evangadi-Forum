import { apiClient } from "../core/api.client.js";

function toRagError(error, fallbackMessage) {
  if (!error.response) {
    return new Error(
      error.code === "ECONNABORTED"
        ? "The upload took too long. Please try again."
        : "Unable to connect to the server. Check your connection and try again.",
    );
  }

  const backendMessage =
    error.response.data?.msg || error.response.data?.message;
  return new Error(backendMessage || fallbackMessage);
}

/**
 * Uploads one PDF to the authenticated user's knowledge base.
 * The browser sets the multipart boundary automatically for FormData.
 *
 * @param {File} file
 * @returns {Promise<object>} the newly created document
 */
export async function uploadPdf(file) {
  const formData = new FormData();
  formData.append("file", file);

  let response;
  try {
    response = await apiClient.post("/api/rag/documents", formData, {
      timeout: 120000,
    });
  } catch (error) {
    throw toRagError(error, "PDF upload failed. Please try again.");
  }

  const document = response.data?.data ?? response.data?.document;
  if (!document) {
    throw new Error("The server did not return the uploaded document.");
  }

  return document;
}

export const ragService = {
  uploadPdf,
};
