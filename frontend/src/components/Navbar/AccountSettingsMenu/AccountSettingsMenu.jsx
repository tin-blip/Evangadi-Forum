import { useState, useEffect, useRef } from "react";
import {
  ChevronDown,
  Upload,
  Pencil,
  Trash2,
  UserCheck,
  UserX,
  Settings,
} from "lucide-react";
import styles from "./AccountSettingsMenu.module.css";

/**
 * User profile trigger + Account Settings dropdown menu.
 * Handles uploading/editing/deleting profile pictures and activating/deactivating accounts.
 */
export default function AccountSettingsMenu({
  user,
  onUploadAvatar,
  onEditAvatar,
  onDeleteAvatar,
  onActivateAccount,
  onDeactivateAccount,
}) {
  const menuRef = useRef(null);
  const fileInputRef = useRef(null);

  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [confirmAction, setConfirmAction] = useState(null); // 'delete-avatar' | 'deactivate-account' | null

  // Close dropdown on outside click or Escape key
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setIsMenuOpen(false);
        setConfirmAction(null);
      }
    };

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setIsMenuOpen(false);
        setConfirmAction(null);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const rawAvatar = user?.avatar || user?.avatar_url;
  const hasCustomAvatar = Boolean(rawAvatar);
  const isAccountActive = user?.isActive !== false && user?.is_active !== 0;

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (hasCustomAvatar && onEditAvatar) {
      onEditAvatar(file);
    } else if (onUploadAvatar) {
      onUploadAvatar(file);
    }

    e.target.value = "";
    setIsMenuOpen(false);
  };

  const triggerFilePicker = () => {
    fileInputRef.current?.click();
  };

  // Build valid UI Avatars API fallback URL (/api/ path is required)
  const firstName = user?.firstName || user?.first_name || "User";
  const lastName = user?.lastName || user?.last_name || "";
  const fullName = `${firstName} ${lastName}`.trim();

  const avatarQuery = new URLSearchParams({
    name: fullName,
    background: "random",
    size: "128",
  }).toString();


  const fallbackAvatarUrl = `https://ui-avatars.com/api/?${avatarQuery}`;
  // Prepend backend base URL (port 3777) if avatar is a relative path like "/uploads/..."
  const apiBaseUrl = (
    import.meta.env.VITE_API_BASE_URL ||
    import.meta.env.VITE_API_URL ||
    "http://localhost:3777"
  ).replace(/\/api\/?$/, "");

  const resolvedAvatarUrl = rawAvatar
    ? rawAvatar.startsWith("http")
      ? rawAvatar
      : `${apiBaseUrl}${rawAvatar.startsWith("/") ? "" : "/"}${rawAvatar}`
    : fallbackAvatarUrl;

  return (
    <div className={styles.menuWrapper} ref={menuRef}>
      {/* Hidden file input for Upload & Edit profile picture */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png, image/jpeg, image/webp, image/gif"
        onChange={handleFileChange}
        className={styles.hiddenInput}
      />

      {/* Clickable User Name + Avatar Trigger */}
      <button
        type="button"
        className={styles.trigger}
        onClick={() => {
          setIsMenuOpen((prev) => !prev);
          setConfirmAction(null);
        }}
        aria-expanded={isMenuOpen}
        aria-haspopup="menu"
      >
        <span className={styles.userName}>{user ? fullName : "Guest"}</span>
        <div className={styles.userAvatar}>
          <img
            src={resolvedAvatarUrl}
            alt="avatar"
            referrerPolicy="no-referrer"
            onError={(e) => {
              e.currentTarget.onerror = null;
              e.currentTarget.src = fallbackAvatarUrl;
            }}
          />
        </div>
        {user && (
          <ChevronDown
            size={15}
            className={`${styles.chevron} ${
              isMenuOpen ? styles["chevron--open"] : ""
            }`}
          />
        )}
      </button>

      {/* Account Settings Dropdown */}
      {user && isMenuOpen && (
        <div className={styles.dropdown} role="menu">
          <div className={styles.dropdownHeader}>
            <Settings size={14} />
            <span>Account Settings</span>
          </div>

          <div className={styles.divider} />

          {/* 1. Upload profile picture */}
          <button
            type="button"
            role="menuitem"
            className={styles.dropdownItem}
            onClick={triggerFilePicker}
          >
            <Upload size={16} />
            <span>Upload profile picture</span>
          </button>

          {/* 2. Edit profile picture */}
          <button
            type="button"
            role="menuitem"
            className={styles.dropdownItem}
            onClick={triggerFilePicker}
            disabled={!hasCustomAvatar}
            title={
              !hasCustomAvatar
                ? "Upload a profile picture first"
                : "Replace current profile picture"
            }
          >
            <Pencil size={16} />
            <span>Edit profile picture</span>
          </button>

          {/* 3. Delete profile picture */}
          {confirmAction === "delete-avatar" ? (
            <div className={styles.confirmRow}>
              <span>Remove picture?</span>
              <div className={styles.confirmActions}>
                <button
                  type="button"
                  className={styles.confirmYes}
                  onClick={() => {
                    onDeleteAvatar?.();
                    setConfirmAction(null);
                    setIsMenuOpen(false);
                  }}
                >
                  Yes
                </button>
                <button
                  type="button"
                  className={styles.confirmNo}
                  onClick={() => setConfirmAction(null)}
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              role="menuitem"
              className={`${styles.dropdownItem} ${styles["dropdownItem--danger"]}`}
              onClick={() => setConfirmAction("delete-avatar")}
              disabled={!hasCustomAvatar}
              title={
                !hasCustomAvatar
                  ? "No custom profile picture to delete"
                  : "Delete profile picture"
              }
            >
              <Trash2 size={16} />
              <span>Delete profile picture</span>
            </button>
          )}

          <div className={styles.divider} />

          {/* 4. Activate account */}
          <button
            type="button"
            role="menuitem"
            className={`${styles.dropdownItem} ${styles["dropdownItem--success"]}`}
            onClick={() => {
              onActivateAccount?.();
              setIsMenuOpen(false);
            }}
            disabled={isAccountActive}
            title={
              isAccountActive
                ? "Account is already active"
                : "Activate your account"
            }
          >
            <UserCheck size={16} />
            <span>Activate account</span>
          </button>

          {/* 5. Deactivate account */}
          {confirmAction === "deactivate-account" ? (
            <div className={styles.confirmRow}>
              <span>Deactivate account?</span>
              <div className={styles.confirmActions}>
                <button
                  type="button"
                  className={styles.confirmYes}
                  onClick={() => {
                    onDeactivateAccount?.();
                    setConfirmAction(null);
                    setIsMenuOpen(false);
                  }}
                >
                  Confirm
                </button>
                <button
                  type="button"
                  className={styles.confirmNo}
                  onClick={() => setConfirmAction(null)}
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              role="menuitem"
              className={`${styles.dropdownItem} ${styles["dropdownItem--danger"]}`}
              onClick={() => setConfirmAction("deactivate-account")}
              disabled={!isAccountActive}
              title={
                !isAccountActive
                  ? "Account is already deactivated"
                  : "Deactivate your account"
              }
            >
              <UserX size={16} />
              <span>Deactivate account</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
