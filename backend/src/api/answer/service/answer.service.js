import { safeExecute } from "../../../../db/config.js";
import {
  BadRequestError,
  NotFoundError,
  UnauthenticatedError,
  ServiceUnavailableError,
} from "../../../utils/errors/index.js";

import {
  fetchGeminiJsonTextResponse,
  parseJsonObjectFromGeminiText,
} from "../../question/service/geminiTextCoach.service.js";

/**
 * Maps a raw database row to a structured answer object.
 * @param {Object} row - The database row containing answer and user data.
 * @returns {Object} The formatted answer object.
 */
const mapAnswer = (row) => ({
  id: row.id,
  questionId: row.questionId,
  content: row.content,
  createdAt: row.createdAt,
  updatedAt: row.updatedAt,
  author: {
    id: row.userId,
    firstName: row.firstName,
    lastName: row.lastName,
  },
});
/**
 * Retrieves the owner of a specific question.
 * Throws a NotFoundError if the question does not exist.
 * @param {number|string} questionId - The ID of the question.
 * @returns {Promise<Object>} An object containing question_id and user_id.
 * @throws {NotFoundError} If the question is not found.
 */
const getQuestionOwner = async (questionId) => {
  const rows = await safeExecute(
    "SELECT question_id, user_id FROM questions WHERE question_id = ? LIMIT 1",
    [questionId],
  );
  if (rows.length === 0) {
    throw new NotFoundError("Question not found");
  }
  return rows[0];
};
/**
 * Retrieves the owner of a specific answer.
 * Throws a NotFoundError if the answer does not exist.
 */
const getAnswerOwner = async (answerId) => {
  const rows = await safeExecute(
    "SELECT answer_id, user_id FROM answers WHERE answer_id = ? LIMIT 1",
    [answerId],
  );

  if (rows.length === 0) {
    throw new NotFoundError("Answer not found");
  }

  return rows[0];
};
/**
 * Creates a new answer for a specific question.
 * Validates that the user is not answering their own question.
 * @param {Object} params - The answer creation parameters.
 * @param {number|string} params.questionId - The ID of the question being answered.
 * @param {number|string} params.userId - The ID of the user creating the answer.
 * @param {string} params.content - The content of the answer.
 * @returns {Promise<Object>} The newly created answer object.
 * @throws {BadRequestError} If the user attempts to answer their own question.
 */
export const createAnswerService = async ({ questionId, userId, content }) => {
  const question = await getQuestionOwner(questionId);
  if (question.user_id === userId) {
    throw new BadRequestError("You cannot answer your own question");
  }

  const insertSql =
    "INSERT INTO answers (question_id, user_id, content) VALUES (?, ?, ?)";
  const result = await safeExecute(insertSql, [questionId, userId, content]);

  return getSingleAnswerService(result.insertId);
};
/**
 * Generates the SQL ORDER BY clause for answers based on the sort criteria.
 * @param {string} sortBy - The sort criteria ('newest' or 'oldest').
 * @returns {string} The SQL ORDER BY string.
 */
const getAnswerSortSql = (sortBy) => {
  if (sortBy === "oldest") {
    return "a.created_at ASC";
  }
  return "a.created_at DESC";
};

/**
 * Validates that the requesting user is the owner of the answer.
 * @param {Object} params - The update parameters.
 * @param {number|string} params.answerId - The ID of the answer to update.
 * @param {number|string} params.userId - The ID of the user attempting the update.
 * @param {string} params.content - The new content for the answer.
 * @returns {Promise<Object>} The updated answer object.
 * @throws {UnauthenticatedError} If the user is not the owner of the answer.
 */
export const updateAnswerService = async ({ answerId, userId, content }) => {
  const answer = await getAnswerOwner(answerId);
  if (String(answer.user_id) !== String(userId)) {
    throw new UnauthenticatedError(
      "You are not authorized to update this answer",
    );
  }

  await safeExecute(
    "UPDATE answers SET content = ?, updated_at = CURRENT_TIMESTAMP WHERE answer_id = ?",
    [content, answerId],
  );
  return getSingleAnswerService(answerId);
};


/**
 * Deletes an answer.
 * Only the author of the answer can delete it.
 */
export const deleteAnswerService = async ({ answerId, userId }) => {
  const answer = await getAnswerOwner(answerId);

  if (String(answer.user_id) !== String(userId)) {
    throw new UnauthenticatedError(
      "You are not authorized to delete this answer",
    );
  }

  await safeExecute(
    "DELETE FROM answers WHERE answer_id = ?",
    [answerId],
  );

  return {
    answerId,
    message: "Answer deleted successfully",
  };
};


/**
 * AI coaching for answer relevance.
 */
export const generateAnswerDraftCoachService = async ({
  questionId,
  answer,
}) => {
  if (!questionId || typeof answer !== "string" || answer.trim().length < 20) {
    throw new BadRequestError(
      "A question ID and an answer of at least 20 characters are required.",
    );
  }

  try {
    // Retrieve the original question
    const rows = await safeExecute(
      `SELECT title, content
       FROM questions
       WHERE question_id = ?
       LIMIT 1`,
      [questionId],
    );

    if (rows.length === 0) {
      throw new NotFoundError("Question not found");
    }

    const question = rows[0];

    const userPrompt = `
You are an AI answer relevance coach for a technical
community question-and-answer platform.

QUESTION TITLE:
${question.title}

QUESTION BODY:
${question.content}

USER'S DRAFT ANSWER:
${answer.trim()}

Evaluate how relevant the draft answer is to the question.

Return ONLY valid JSON, without markdown fences, using
exactly this structure:

{
  "score": 85,
  "isRelevant": true,
  "verdict": "Good fit",
  "explanation": "The answer addresses the main question.",
  "suggestions": [
    "Add a practical example.",
    "Explain the main concept in more detail."
  ]
}

RULES:
- Score must be an integer between 0 and 100.
- Evaluate relevance, not factual correctness.
- Check whether the answer actually addresses the question.
- Identify important parts of the question that are missing.
- Identify unrelated content if present.
- Be constructive, specific and encouraging.
- Do not punish concise answers if they answer the question.
- Do not invent requirements that the question does not ask for.
- isRelevant should be true when the answer meaningfully
  addresses the question.
- suggestions must contain 1 to 4 short actionable suggestions.
- Do not rewrite the entire answer.
`;

    const raw = await fetchGeminiJsonTextResponse(userPrompt);
    const parsed = parseJsonObjectFromGeminiText(raw);

    const score = Number(parsed?.score);

    if (
      !Number.isFinite(score) ||
      score < 0 ||
      score > 100 ||
      typeof parsed?.isRelevant !== "boolean" ||
      typeof parsed?.explanation !== "string"
    ) {
      throw new Error("Invalid AI response structure");
    }

    const suggestions = Array.isArray(parsed?.suggestions)
      ? parsed.suggestions
          .filter((item) => typeof item === "string" && item.trim())
          .map((item) => item.trim())
          .slice(0, 4)
      : [];

    return {
      score: Math.round(score),
      isRelevant: parsed.isRelevant,
      verdict:
        typeof parsed.verdict === "string"
          ? parsed.verdict
          : parsed.isRelevant
            ? "Good fit"
            : "Needs improvement",
      explanation: parsed.explanation.trim(),
      suggestions,
    };
  } catch (error) {
    console.error("=== ANSWER AI COACH ERROR ===");
    console.error("Message:", error.message);
    console.error("Full error:", error);
    console.error("=============================");

    if (error instanceof BadRequestError || error instanceof NotFoundError) {
      throw error;
    }

    throw new ServiceUnavailableError(
      "AI answer coaching is temporarily unavailable. Please try again later.",
    );
  }
};

/**
 * Retrieves a single answer by its ID.
 * @param {number|string} answerId - The ID of the answer.
 * @returns {Promise<Object>} The formatted answer object.
 * @throws {NotFoundError} If the answer is not found.
 */
export const getSingleAnswerService = async (answerId) => {
  const sql = `
    SELECT
      a.answer_id AS id,
      a.question_id AS questionId,
      a.content,
      a.created_at AS createdAt,
      a.updated_at AS updatedAt,
      u.user_id AS userId,
      u.first_name AS firstName,
      u.last_name AS lastName
    FROM answers a
    JOIN users u ON u.user_id = a.user_id
    WHERE a.answer_id = ?
    LIMIT 1
  `;
  const rows = await safeExecute(sql, [answerId]);
  if (rows.length === 0) {
    throw new NotFoundError("Answer not found");
  }
  return mapAnswer(rows[0]);
};
