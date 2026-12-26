import { Link } from "react-router-dom";
import { MessageSquare } from "lucide-react";
import { timeAgo } from "../../lib/utils.js";
import styles from "./QuestionCard.module.css";

const AVATAR_COLORS = [
  "#99f6e4",
  "#bef264",
  "#fde68a",
  "#fecaca",
  "#c7d2fe",
  "#fbcfe8",
];

function preview(text = "") {
  return text
    .replace(/[#*`>_]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export default function QuestionCard({ question: q, currentUserId }) {
  // Supports both nested q.author (keyword search) and flat fields (semantic search)
  const author = q.author || {
    id: q.userId,
    firstName: q.firstName || "User",
    lastName: q.lastName || "",
    avatarUrl: q.avatarUrl || null,
  };

  const isMine = author.id === currentUserId;
  const firstInitial = author.firstName?.[0] ?? "";
  const lastInitial = author.lastName?.[0] ?? "";
  const initials = `${firstInitial}${lastInitial}`.toUpperCase() || "U";
  const authorName = isMine
    ? "You"
    : `${author.firstName} ${author.lastName}`.trim();

  const apiBaseUrl = (
    import.meta.env.VITE_API_BASE_URL ||
    import.meta.env.VITE_API_URL ||
    "http://localhost:3777"
  ).replace(/\/api\/?$/, "");

  const avatarSrc = author.avatarUrl
    ? author.avatarUrl.startsWith("http")
      ? author.avatarUrl
      : `${apiBaseUrl}${author.avatarUrl.startsWith("/") ? "" : "/"}${author.avatarUrl}`
    : null;

  return (
    <Link
      to={`/questions/${q.questionHash}`}
      className={`${styles.row} ${isMine ? styles.rowMine : ""}`}
    >
      <div
        className={styles.avatar}
        style={{
          background: AVATAR_COLORS[(author.id || 0) % AVATAR_COLORS.length],
          overflow: "hidden",
        }}
      >
        {avatarSrc ? (
          <img
            src={avatarSrc}
            alt={authorName}
            style={{ width: "100%", height: "100%", objectFit: "cover" }}
            onError={(e) => {
              e.currentTarget.style.display = "none";
            }}
          />
        ) : (
          initials
        )}
      </div>

      <div className={styles.rowBody}>
        <div className={styles.rowTop}>
          <h3 className={styles.rowTitle}>{q.title}</h3>
          {isMine && <span className={styles.yoursTag}>YOURS</span>}
        </div>
        <p className={styles.rowPreview}>{preview(q.content)}</p>
        <div className={styles.rowMeta}>
          <span className={styles.metaItem}>
            <MessageSquare size={12} />
            {q.answerCount ?? 0} {q.answerCount === 1 ? "reply" : "replies"}
          </span>
          <span>
            {timeAgo(q.createdAt)} by {authorName}
          </span>
        </div>
      </div>
    </Link>
  );
}
