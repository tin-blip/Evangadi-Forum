import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { FilePlus, Library, BookOpen, X, Sparkles } from "lucide-react";
import { useAuth } from "../../contexts/AuthContext";
import { questionService } from "../../services/question/question.service.js";
import QuestionCard from "../../components/QuestionCard/QuestionCard";
import styles from "./Dashboard.module.css";

export default function Dashboard() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  // Read ?q= (from Navbar), ?search=, and ?semantic= (from Navbar AI Search)
  const keywordSearch =
    searchParams.get("q") || searchParams.get("search") || "";
  const semanticSearch = searchParams.get("semantic") || "";
  const activeSearchTerm = semanticSearch || keywordSearch;

  const [questions, setQuestions] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  // ገጹ ሲከፈት ወይም ፍለጋው ሲቀየር ጥያቄዎችን አምጣ
  useEffect(() => {
    let cancelled = false;

    async function load() {
      setIsLoading(true);
      setError("");
      try {
        if (semanticSearch.trim().length >= 5) {
          const result = await questionService.semanticSearch({
            query: semanticSearch.trim(),
          });
          const list = Array.isArray(result)
            ? result
            : result?.questions || result?.data || [];
          if (!cancelled) setQuestions(list);
        } else {
          const result = await questionService.getQuestions({
            search: keywordSearch,
          });
          const list = Array.isArray(result)
            ? result
            : result?.questions || result?.data || [];
          if (!cancelled) setQuestions(list);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err.response?.data?.message ||
              err.message ||
              "Failed to load questions.",
          );
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [keywordSearch, semanticSearch, reloadKey]);

  // አኃዞች
  const totalReplies = questions.reduce(
    (sum, q) => sum + Number(q.answerCount || 0),
    0,
  );
  const unanswered = questions.filter(
    (q) => Number(q.answerCount || 0) === 0,
  ).length;
  const yours = questions.filter((q) => q.author?.id === user?.id).length;

  return (
    <div className={styles.page}>
      {/* ===== Hero ===== */}
      <section className={styles.hero}>
        <div className={styles.eyebrow}>FORUM HOME</div>
        <h1 className={styles.heroTitle}>
          Good to see you, {user?.firstName}.
        </h1>
        <p className={styles.heroText}>
          Start a topic, revisit your own threads, or skim the live feed. Search
          above works from any page once you are back on Home.
        </p>

        <div className={styles.quickGrid}>
          <Link to="/questions/new" className={styles.quickCard}>
            <span className={styles.quickIcon}>
              <FilePlus size={18} />
            </span>
            <span>
              <span className={styles.quickTitle}>New question</span>
              <span className={styles.quickText}>
                Share context, errors, and what you already tried
              </span>
            </span>
          </Link>
          <Link to="/my-questions" className={styles.quickCard}>
            <span className={styles.quickIcon}>
              <Library size={18} />
            </span>
            <span>
              <span className={styles.quickTitle}>Your topics</span>
              <span className={styles.quickText}>
                Filtered list of threads you authored
              </span>
            </span>
          </Link>
          <Link to="/knowledge-base" className={styles.quickCard}>
            <span className={styles.quickIcon}>
              <BookOpen size={18} />
            </span>
            <span>
              <span className={styles.quickTitle}>Knowledge base</span>
              <span className={styles.quickText}>
                Course library, uploads, and retrieval-backed context for
                threads
              </span>
            </span>
          </Link>
        </div>

        <div className={styles.statsNote}>
          Figures below describe the newest threads in this feed (up to 100 from
          the API).
        </div>
        <div className={styles.statsGrid}>
          <div className={styles.stat}>
            <div className={styles.statLabel}>Questions</div>
            <div className={styles.statValue}>
              {isLoading ? "–" : questions.length}
            </div>
          </div>
          <div className={styles.stat}>
            <div className={styles.statLabel}>Replies</div>
            <div className={styles.statValue}>
              {isLoading ? "–" : totalReplies}
            </div>
          </div>
          <div className={styles.stat}>
            <div className={styles.statLabel}>Unanswered</div>
            <div className={styles.statValue}>
              {isLoading ? "–" : unanswered}
            </div>
          </div>
          <div className={styles.stat}>
            <div className={styles.statLabel}>Yours</div>
            <div className={styles.statValue}>{isLoading ? "–" : yours}</div>
          </div>
        </div>
      </section>

      {/* ===== Discussion feed ===== */}
      <section className={styles.feed}>
        <div className={styles.feedHeader}>
          <div>
            <h2 className={styles.feedTitle}>Discussion feed</h2>
            <p className={styles.feedSub}>
              Your threads use a slim left accent in this list.
            </p>
          </div>

          {activeSearchTerm ? (
            <button
              type="button"
              className={styles.searchChip}
              onClick={() => setSearchParams({})}
            >
              {semanticSearch ? (
                <>
                  <Sparkles size={12} /> AI Search: “{semanticSearch}”{" "}
                </>
              ) : (
                <>Search: “{keywordSearch}” </>
              )}
              <X size={12} />
            </button>
          ) : (
            <span className={styles.badge}>NEWEST THREADS</span>
          )}
        </div>

        {isLoading && (
          <div>
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className={styles.skeletonRow}>
                <div className={styles.skeletonAvatar} />
                <div className={styles.skeletonLines}>
                  <div
                    className={styles.skeletonLine}
                    style={{ width: "45%" }}
                  />
                  <div
                    className={styles.skeletonLine}
                    style={{ width: "85%" }}
                  />
                  <div
                    className={styles.skeletonLine}
                    style={{ width: "25%" }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}

        {!isLoading && error && (
          <div className={styles.errorBox}>
            <p>{error}</p>
            <button
              type="button"
              className={styles.retryBtn}
              onClick={() => setReloadKey((k) => k + 1)}
            >
              Try again
            </button>
          </div>
        )}

        {!isLoading && !error && questions.length === 0 && (
          <div className={styles.emptyBox}>
            <h3>No questions found</h3>
            <p>
              {activeSearchTerm
                ? "Nothing matches your search. Try different words."
                : "Be the first to start a conversation."}
            </p>
            <Link to="/questions/new" className={styles.primaryBtn}>
              Ask a question
            </Link>
          </div>
        )}

        {!isLoading && !error && questions.length > 0 && (
          <ul className={styles.list}>
            {questions.map((q) => (
              <li key={q.id || q.questionId || q.questionHash}>
                <QuestionCard question={q} currentUserId={user?.id} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
