import { StatusCodes } from "http-status-codes";
import {
  uploadAvatarService,
  editAvatarService,
  deleteAvatarService,
  activateAccountService,
  deactivateAccountService,
} from "../service/user.service.js";

/**
 * Handles uploading a new profile picture for the authenticated user.
 *
 * @param {import('express').Request} req - The Express request object.
 * @param {import('express').Response} res - The Express response object.
 * @param {import('express').NextFunction} next - The Express next function.
 * @returns {Promise<void>}
 */
export const uploadAvatarController = async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(StatusCodes.BAD_REQUEST).json({
        success: false,
        message: "Profile picture file is required.",
      });
    }

    const result = await uploadAvatarService({
      userId: req.user.id,
      file: req.file,
    });

    res.status(StatusCodes.CREATED).json({
      success: true,
      message: "Profile picture uploaded successfully.",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Handles replacing the existing profile picture for the authenticated user.
 *
 * @param {import('express').Request} req - The Express request object.
 * @param {import('express').Response} res - The Express response object.
 * @param {import('express').NextFunction} next - The Express next function.
 * @returns {Promise<void>}
 */
export const editAvatarController = async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(StatusCodes.BAD_REQUEST).json({
        success: false,
        message: "Profile picture file is required.",
      });
    }

    const result = await editAvatarService({
      userId: req.user.id,
      file: req.file,
    });

    res.status(StatusCodes.OK).json({
      success: true,
      message: "Profile picture updated successfully.",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Handles deleting the current profile picture for the authenticated user.
 *
 * @param {import('express').Request} req - The Express request object.
 * @param {import('express').Response} res - The Express response object.
 * @param {import('express').NextFunction} next - The Express next function.
 * @returns {Promise<void>}
 */
export const deleteAvatarController = async (req, res, next) => {
  try {
    const result = await deleteAvatarService({
      userId: req.user.id,
    });

    res.status(StatusCodes.OK).json({
      success: true,
      message: "Profile picture deleted successfully.",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Handles activating the authenticated user's account.
 *
 * @param {import('express').Request} req - The Express request object.
 * @param {import('express').Response} res - The Express response object.
 * @param {import('express').NextFunction} next - The Express next function.
 * @returns {Promise<void>}
 */
export const activateAccountController = async (req, res, next) => {
  try {
    const result = await activateAccountService({
      userId: req.user.id,
    });

    res.status(StatusCodes.OK).json({
      success: true,
      message: "Account activated successfully.",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Handles deactivating the authenticated user's account.
 *
 * @param {import('express').Request} req - The Express request object.
 * @param {import('express').Response} res - The Express response object.
 * @param {import('express').NextFunction} next - The Express next function.
 * @returns {Promise<void>}
 */
export const deactivateAccountController = async (req, res, next) => {
  try {
    const result = await deactivateAccountService({
      userId: req.user.id,
    });

    res.status(StatusCodes.OK).json({
      success: true,
      message: "Account deactivated successfully.",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};
