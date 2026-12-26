import { useState } from "react";
import { userManagementServices } from "../../services/userManagement/userManagement.service";

function syncStoredUser(updatedFields) {
  const rawUser = localStorage.getItem("user");
  if (!rawUser) return null;

  try {
    const parsedUser = JSON.parse(rawUser);
    const updatedUser = { ...parsedUser, ...updatedFields };
    localStorage.setItem("user", JSON.stringify(updatedUser));
    return updatedUser;
  } catch {
    return null;
  }
}

export function useAccountSettings(setUser, refreshUser) {
  const [isUpdating, setIsUpdating] = useState(false);
  const [accountError, setAccountError] = useState(null);

  const handleAction = async (apiCall, getUpdatedFields) => {
    setIsUpdating(true);
    setAccountError(null);
    try {
      const data = await apiCall();
      const updatedFields = getUpdatedFields(data);
      const updatedUser = syncStoredUser(updatedFields);

      if (setUser) {
        if (updatedUser) {
          setUser(updatedUser);
        } else {
          setUser((prev) => (prev ? { ...prev, ...updatedFields } : prev));
        }
      }

      if (refreshUser) {
        await refreshUser();
      }

      return data;
    } catch (err) {
      const message =
        err.response?.data?.msg ||
        err.response?.data?.message ||
        err.message ||
        "Action failed. Please try again.";
      setAccountError(message);
      throw err;
    } finally {
      setIsUpdating(false);
    }
  };

  const extractAvatarFields = (data) => {
    const avatarPath =
      data?.avatar_url ??
      data?.avatar ??
      data?.user?.avatar_url ??
      data?.user?.avatar ??
      null;

    return {
      avatar: avatarPath,
      avatar_url: avatarPath,
    };
  };

  return {
    isUpdating,
    accountError,
    onUploadAvatar: (file) =>
      handleAction(
        () => userManagementServices.uploadProfilePicture(file),
        extractAvatarFields,
      ),
    onEditAvatar: (file) =>
      handleAction(
        () => userManagementServices.editProfilePicture(file),
        extractAvatarFields,
      ),
    onDeleteAvatar: () =>
      handleAction(
        () => userManagementServices.deleteProfilePicture(),
        () => ({ avatar: null, avatar_url: null }),
      ),
    onActivateAccount: () =>
      handleAction(
        () => userManagementServices.activateAccount(),
        () => ({ isActive: true, is_active: 1 }),
      ),
    onDeactivateAccount: () =>
      handleAction(
        () => userManagementServices.deactivateAccount(),
        () => ({ isActive: false, is_active: 0 }),
      ),
  };
}
