import fs from "fs";
import path from "path";
import { StatusCodes } from "http-status-codes";
import { safeExecute } from "../../../../db/config.js";

/**
 * Helper to delete an old avatar file from disk safely.
 */
const removeLocalAvatarFile = (avatarUrl) => {
  if (!avatarUrl) return;
  const relativePath = avatarUrl.replace(/^\/+/, "");
  const fullPath = path.join(process.cwd(), relativePath);

  if (fs.existsSync(fullPath)) {
    fs.unlinkSync(fullPath);
  }
};

/**
 * Helper to fetch the current user row by user_id.
 */
const findUserById = async (userId) => {
  const result = await safeExecute(
    `SELECT user_id, first_name, last_name, email, avatar_url, is_active, created_at, updated_at
     FROM users
     WHERE user_id = ?`,
    [userId],
  );

  // Supports safeExecute returning either rows directly or [rows, fields]
  const rows =
    Array.isArray(result) && Array.isArray(result[0]) ? result[0] : result;

  if (!rows || rows.length === 0) {
    const err = new Error("User not found.");
    err.statusCode = StatusCodes.NOT_FOUND;
    throw err;
  }

  return rows[0];
};

export const uploadAvatarService = async ({ userId, file }) => {
  const existingUser = await findUserById(userId);
  const avatarUrl = `/uploads/avatars/${userId}/${file.filename}`;

  removeLocalAvatarFile(existingUser.avatar_url);

  await safeExecute(`UPDATE users SET avatar_url = ? WHERE user_id = ?`, [
    avatarUrl,
    userId,
  ]);

  return findUserById(userId);
};

export const editAvatarService = async ({ userId, file }) => {
  const existingUser = await findUserById(userId);
  const avatarUrl = `/uploads/avatars/${userId}/${file.filename}`;

  removeLocalAvatarFile(existingUser.avatar_url);

  await safeExecute(`UPDATE users SET avatar_url = ? WHERE user_id = ?`, [
    avatarUrl,
    userId,
  ]);

  return findUserById(userId);
};

export const deleteAvatarService = async ({ userId }) => {
  const existingUser = await findUserById(userId);

  removeLocalAvatarFile(existingUser.avatar_url);

  await safeExecute(`UPDATE users SET avatar_url = NULL WHERE user_id = ?`, [
    userId,
  ]);

  return findUserById(userId);
};

export const activateAccountService = async ({ userId }) => {
  await findUserById(userId);

  await safeExecute(`UPDATE users SET is_active = 1 WHERE user_id = ?`, [
    userId,
  ]);

  return findUserById(userId);
};

export const deactivateAccountService = async ({ userId }) => {
  await findUserById(userId);

  await safeExecute(`UPDATE users SET is_active = 0 WHERE user_id = ?`, [
    userId,
  ]);

  return findUserById(userId);
};
