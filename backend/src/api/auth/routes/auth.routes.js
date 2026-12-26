import "dotenv/config";
import express from "express";
import {
  loginController,
  registerController,
} from "../controller/auth.controller.js";
import {
  loginValidation,
  registerValidation,
} from "../validations/auth.validation.js";

const router = express.Router();
const ADMIN_SETUP_SECRET = process.env.ADMIN_SETUP_SECRET || "";

/**
 * @route POST /api/auth/register
 * @desc Register a new user
 * @access Public
 */
router.post("/register", registerValidation, registerController);

/**
 * @route POST /api/auth/login
 * @desc Log in an existing user
 * @access Public
 */
router.post("/login", loginValidation, loginController);

export default router;
