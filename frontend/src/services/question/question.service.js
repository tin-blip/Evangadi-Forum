import { apiClient } from "../core/api.client.js";

// ከ backend የሚመጣ ስህተትን ወደ ግልጽ መልእክት ይቀይራል
function handleError(error) {
  if (!error.response) {
    if (error.code === "ECONNABORTED") {
      return new Error("Request timed out. Please try again.");
    }
    return new Error(
      "Unable to connect to server. Please check your connection.",
    );
  }

  if (error.response.status === 500) {
    return new Error(
      "Something went wrong on our end. Please try again later.",
    );
  }
  return new Error(
    error.response.data?.msg ||
      error.response.data?.message ||
      "An unexpected error occurred.",
  );
}

// GET /api/questions  (?search=...&mine=true)
async function getQuestions({ search = "", mine = false } = {}) {
  try {
    const params = {};
    if (search) params.search = search;
    if (mine) params.mine = true;

    const response = await apiClient.get("/api/questions", { params });
    return { questions: response.data.data, meta: response.data.meta };
  } catch (error) {
    throw handleError(error);
  }
}

// GET /api/questions/search  (?query=...&k=5)
async function semanticSearch({ query, k = 5 } = {}) {
  try {
    const response = await apiClient.get("/api/questions/search", {
      params: { query, k },
    });
    return {
      questions: response.data.data ?? [],
      meta: response.data.meta,
    };
  } catch (error) {
    throw handleError(error);
  }
}

// GET /api/questions/:questionHash
async function getQuestion(questionHash) {
  try {
    const response = await apiClient.get(`/api/questions/${questionHash}`);
    return {
      question: response.data.question,
      answers: response.data.answers,
    };
  } catch (error) {
    throw handleError(error);
  }
}

// POST /api/questions
async function createQuestion({ title, content }) {
  try {
    const response = await apiClient.post("/api/questions", { title, content });
    return response.data.data;
  } catch (error) {
    throw handleError(error);
  }
}

export const updateQuestion = async ({ questionHash, title, content }) => {
  try {
    const response = await apiClient.patch(`/api/questions/${questionHash}`, {
      title,
      content,
    });

    return response.data.data;
  } catch (error) {
    throw handleError(error);
  }
};

export const deleteQuestion = async ({ questionHash }) => {
  try {
    const response = await apiClient.delete(`/api/questions/${questionHash}`);

    return response.data;
  } catch (error) {
    throw handleError(error);
  }
};

// POST AI question suggestions
async function generateQuestionSuggestions({ title, content }) {
  try {
    const response = await apiClient.post("/api/questions/draft-coach", {
      title,
      content,
    });

    return response.data?.data ?? response.data;
  } catch (error) {
    throw handleError(error);
  }
}

// POST /api/answers
async function createAnswer({ questionId, content }) {
  try {
    const response = await apiClient.post("/api/answers", {
      questionId,
      content,
    });
    return response.data.data;
  } catch (error) {
    throw handleError(error);
  }
}
// PATCH /api/answers/:answerId
async function updateAnswer({ answerId, content }) {
  try {
    const response = await apiClient.patch(`/api/answers/${answerId}`, {
      content,
    });

    return response.data.data;
  } catch (error) {
    throw handleError(error);
  }
}

// DELETE /api/answers/:answerId
async function deleteAnswer({ answerId }) {
  try {
    const response = await apiClient.delete(`/api/answers/${answerId}`);
    return response.data.data;
  } catch (error) {
    throw handleError(error);
  }
}

// POST /api/answers/draft-coach
async function checkAnswerDraftFit({ questionId, answer }) {
  try {
    const response = await apiClient.post("/api/answers/draft-coach", {
      questionId,
      answer,
    });

    return response.data?.data ?? response.data;
  } catch (error) {
    throw handleError(error);
  }
}

export const questionService = {
  getQuestions,
  semanticSearch,
  getQuestion,
  createQuestion,
  updateQuestion,
  deleteQuestion,
  createAnswer,
  updateAnswer,
  deleteAnswer,
  generateQuestionSuggestions,
  checkAnswerDraftFit,
};
