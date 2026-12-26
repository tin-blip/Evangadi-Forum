import { StatusCodes } from "http-status-codes";
import {
  createAnswerService,
  generateAnswerDraftCoachService,
  updateAnswerService,
  deleteAnswerService,
  // deleteAnswerService,
  // getAnswersService,
  // getSingleAnswerService,
  // updateAnswerService,
} from "../service/answer.service.js";
/**
 * Handles creating a new answer.
 *
 * @param {import('express').Request} req - The Express request object.
 * @param {import('express').Response} res - The Express response object.
 * @param {import('express').NextFunction} next - The Express next function.
 * @returns {Promise<void>}
 */
export const createAnswerController = async (req, res, next) => {
  try {
    const { questionId, content } = req.body;
    const answer = await createAnswerService({
      questionId,
      content,
      userId: req.user.id,//FROM AUTHENTICATION MIDDLEWARE
    });
    res.status(StatusCodes.CREATED).json({
      success: true,
      message: "Answer posted successfully.",
      data: answer,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Handles AI coaching for an answer draft.
 */
export const generateAnswerDraftCoachController = async (
  req,
  res,
  next
) => {
  try {
    const { questionId, answer } = req.body;

    const data = await generateAnswerDraftCoachService({
      questionId,
      answer,
    });

    res.status(StatusCodes.OK).json({
      success: true,
      message: "Answer relevance checked successfully.",
      data,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Handles updating an existing answer.
 */
export const updateAnswerController = async (req, res, next) => {
  try {
    const { answerId } = req.params;
    const { content } = req.body;

    const answer = await updateAnswerService({
      answerId,
      content,
      userId: req.user.id,
    });

    res.status(StatusCodes.OK).json({
      success: true,
      message: "Answer updated successfully.",
      data: answer,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Handles deleting an existing answer.
 */
export const deleteAnswerController = async (req, res, next) => {
  try {
    const { answerId } = req.params;

    const result = await deleteAnswerService({
      answerId,
      userId: req.user.id,
    });

    res.status(StatusCodes.OK).json({
      success: true,
      message: "Answer deleted successfully.",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};


