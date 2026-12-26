import express from "express";
import { authenticateUser } from "../../../middleware/authentication.js";
import { uploadAvatar } from "../config/avatar.upload.config.js"; // Multer configured with .single("avatar")
import {
  uploadAvatarController,
  editAvatarController,
  deleteAvatarController,
  activateAccountController,
  deactivateAccountController,
} from "../controller/user.controller.js";

const router = express.Router();

router.post("/avatar", authenticateUser, uploadAvatar, uploadAvatarController);
router.put("/avatar", authenticateUser, uploadAvatar, editAvatarController);
router.delete("/avatar", authenticateUser, deleteAvatarController);
router.patch("/activate", authenticateUser, activateAccountController);
router.patch("/deactivate", authenticateUser, deactivateAccountController);

export default router;
