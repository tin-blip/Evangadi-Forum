import { apiClient } from "../core/api.client";

const USER_BASE_URL = "/api/users";

export const userManagementServices = {
  /**
   * POST /api/users/avatar
   * Uploads a new profile picture using multipart/form-data with field name "avatar".
   */
  uploadProfilePicture: async (file, onUploadProgress) => {
    const formData = new FormData();
    formData.append("avatar", file);

    const response = await apiClient.post(`${USER_BASE_URL}/avatar`, formData, {
      headers: {
        "Content-Type": "multipart/form-data",
      },
      timeout: 30000,
      onUploadProgress,
    });
    return response.data?.data ?? response.data;
  },

  /**
   * PUT /api/users/avatar
   * Replaces an existing profile picture using multipart/form-data with field name "avatar".
   */
  editProfilePicture: async (file, onUploadProgress) => {
    const formData = new FormData();
    formData.append("avatar", file);

    const response = await apiClient.put(`${USER_BASE_URL}/avatar`, formData, {
      headers: {
        "Content-Type": "multipart/form-data",
      },
      timeout: 30000,
      onUploadProgress,
    });
    return response.data?.data ?? response.data;
  },

  /**
   * DELETE /api/users/avatar
   * Removes the user's current profile picture.
   */
  deleteProfilePicture: async () => {
    const response = await apiClient.delete(`${USER_BASE_URL}/avatar`);
    return response.data?.data ?? response.data;
  },

  /**
   * PATCH /api/users/activate
   * Activates the user's account.
   */
  activateAccount: async () => {
    const response = await apiClient.patch(`${USER_BASE_URL}/activate`);
    return response.data?.data ?? response.data;
  },

  /**
   * PATCH /api/users/deactivate
   * Deactivates the user's account.
   */
  deactivateAccount: async () => {
    const response = await apiClient.patch(`${USER_BASE_URL}/deactivate`);
    return response.data?.data ?? response.data;
  },
};
