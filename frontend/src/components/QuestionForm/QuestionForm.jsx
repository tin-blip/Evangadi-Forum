import { useEffect, useRef, useState } from "react";
import {
  Bold,
  Italic,
  Code,
  Link as LinkIcon,
  Sparkles,
  Send,
  CheckCircle2,
} from "lucide-react";
import { questionService } from "../../services/question/question.service.js";
import styles from "./QuestionForm.module.css";

const TITLE_MIN = 5;
const TITLE_MAX = 255;
const CONTENT_MIN = 10;

export default function QuestionForm({
  mode = "question",
  initialTitle = "",
  initialContent = "",
  onSubmit,
  onCancel,
  isSubmitting = false,
  serverError = "",
  successMessage = "",
  submitLabel = "Post Question",
  submittingLabel = "Posting…",
  cancelLabel = "Cancel",
  showAiSuggestions = true,
}) {
  const contentRef = useRef(null);

  const [title, setTitle] = useState(initialTitle);
  const [content, setContent] = useState(initialContent);
  const [touched, setTouched] = useState({
    title: false,
    content: false,
  });
  const [submitted, setSubmitted] = useState(false);

  // AI suggestions
  const [isGeneratingAi, setIsGeneratingAi] = useState(false);
  const [aiError, setAiError] = useState("");
  const [aiSuggestions, setAiSuggestions] = useState(null);

  // Sync values when the initial question changes
  useEffect(() => {
    setTitle(initialTitle);
    setContent(initialContent);
    setTouched({ title: false, content: false });
    setSubmitted(false);
    setAiSuggestions(null);
    setAiError("");
  }, [initialTitle, initialContent]);

  // Validation
  // Validation
  const trimmedTitle = title.trim();
  const trimmedContent = content.trim();

  let titleError = "";

  if (mode === "question") {
    if (trimmedTitle.length < TITLE_MIN) {
      titleError = `Question title must be at least ${TITLE_MIN} characters`;
    } else if (trimmedTitle.length > TITLE_MAX) {
      titleError = `Question title must be at most ${TITLE_MAX} characters`;
    }
  }

  const contentError =
    trimmedContent.length < CONTENT_MIN
      ? `Content must be at least ${CONTENT_MIN} characters`
      : "";

  const showTitleError = (touched.title || submitted) && titleError;
  const showContentError = (touched.content || submitted) && contentError;

  // Markdown toolbar
  function applyFormat(before, after, placeholder) {
    const el = contentRef.current;
    if (!el) return;

    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = content.slice(start, end) || placeholder;

    const next =
      content.slice(0, start) + before + selected + after + content.slice(end);

    setContent(next);

    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(
        start + before.length,
        start + before.length + selected.length,
      );
    });
  }

  // AI suggestions
  async function handleGenerateSuggestions() {
    setTouched({ title: true, content: true });
    setAiError("");

    if (titleError || contentError) {
      setAiError(
        "Please enter a valid title (5+ chars) and details (10+ chars) first.",
      );
      return;
    }

    setIsGeneratingAi(true);

    try {
      const data = await questionService.generateQuestionSuggestions({
        title: trimmedTitle,
        content: trimmedContent,
      });

      setAiSuggestions(data);
    } catch (err) {
      setAiError(err.message || "Failed to generate AI suggestions.");
    } finally {
      setIsGeneratingAi(false);
    }
  }
  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitted(true);

    if ((mode === "question" && titleError) || contentError) return;

    if (typeof onSubmit !== "function") return;

    if (mode === "answer") {
      await onSubmit({ content: trimmedContent });
      return;
    }

    await onSubmit({
      title: trimmedTitle,
      content: trimmedContent,
    });
  }

  return (
    <form className={styles.formCard} onSubmit={handleSubmit} noValidate>
      {serverError && <div className={styles.errorBanner}>{serverError}</div>}

      {successMessage && (
        <div className={styles.successBanner}>
          <CheckCircle2 size={16} />
          {successMessage}
        </div>
      )}

      {mode === "question" && (
        <>
          {/* Title */}
          <label className={styles.label} htmlFor="question-form-title">
            Title
          </label>

          <p className={styles.hint}>
            Be specific and imagine you're asking a question to another person.
          </p>

          <input
            id="question-form-title"
            type="text"
            className={`${styles.input} ${showTitleError ? styles.invalid : ""}`}
            placeholder="e.g. How do I handle state management using Context API in React?"
            value={title}
            maxLength={TITLE_MAX}
            disabled={isSubmitting}
            onChange={(e) => setTitle(e.target.value)}
            onBlur={() => setTouched((t) => ({ ...t, title: true }))}
          />

          {showTitleError && <p className={styles.fieldError}>{titleError}</p>}
        </>
      )}

      {/* Content */}
      <label
        className={`${styles.label} ${styles.labelSpaced}`}
        htmlFor="question-form-content"
      >
        {mode === "answer"
          ? "Your answer"
          : "What are the details of your problem?"}
      </label>

      <p className={styles.hint}>
        {mode === "answer"
          ? "Explain your answer clearly. You can use Markdown to format code."
          : "Introduce the problem and expand on what you put in the title. Minimum 10 characters."}
      </p>

      <div
        className={`${styles.editor} ${showContentError ? styles.invalid : ""}`}
      >
        <div className={styles.toolbar}>
          <div className={styles.toolbarButtons}>
            <button
              type="button"
              title="Bold"
              disabled={isSubmitting}
              onClick={() => applyFormat("**", "**", "bold text")}
            >
              <Bold size={15} />
            </button>

            <button
              type="button"
              title="Italic"
              disabled={isSubmitting}
              onClick={() => applyFormat("*", "*", "italic text")}
            >
              <Italic size={15} />
            </button>

            <span className={styles.divider} />

            <button
              type="button"
              title="Code"
              disabled={isSubmitting}
              onClick={() => applyFormat("`", "`", "code")}
            >
              <Code size={15} />
            </button>

            <button
              type="button"
              title="Link"
              disabled={isSubmitting}
              onClick={() => applyFormat("[", "](https://)", "link text")}
            >
              <LinkIcon size={15} />
            </button>
          </div>

          <span className={styles.count}>{content.length} characters</span>
        </div>

        <textarea
          id="question-form-content"
          ref={contentRef}
          className={styles.textarea}
          placeholder={
            mode === "answer"
              ? "Write your answer..."
              : "Include all the information someone would need to answer your question... You can use Markdown to format your code!"
          }
          value={content}
          disabled={isSubmitting}
          onChange={(e) => setContent(e.target.value)}
          onBlur={() => setTouched((t) => ({ ...t, content: true }))}
        />
      </div>

      {showContentError && <p className={styles.fieldError}>{contentError}</p>}

      {/* AI Suggestions */}
      {showAiSuggestions && mode === "question" && (
        <>
          <div className={styles.aiRow}>
            <button
              type="button"
              className={styles.aiBtn}
              disabled={isGeneratingAi || isSubmitting}
              onClick={handleGenerateSuggestions}
              title="Get AI feedback and draft improvements"
            >
              <Sparkles size={14} />
              {isGeneratingAi ? "Generating suggestions…" : "AI suggestions"}
            </button>

            <span className={styles.aiNote}>
              Suggestions only. You still choose what to post.
            </span>
          </div>

          {aiError && <div className={styles.errorBanner}>{aiError}</div>}

          {aiSuggestions && (
            <div className={styles.guide}>
              <h3>
                <Sparkles size={16} /> AI Draft Suggestions
              </h3>

              {(() => {
                const nextTitle =
                  aiSuggestions.improvedTitle ||
                  aiSuggestions.suggestedTitle ||
                  aiSuggestions.title ||
                  aiSuggestions.rewrittenTitle;

                const nextBody =
                  aiSuggestions.improvedContent ||
                  aiSuggestions.suggestedContent ||
                  aiSuggestions.improvedBody ||
                  aiSuggestions.content ||
                  aiSuggestions.body ||
                  aiSuggestions.rewrittenContent;

                const tipList =
                  aiSuggestions.suggestions ||
                  aiSuggestions.tips ||
                  aiSuggestions.improvements ||
                  aiSuggestions.recommendations ||
                  aiSuggestions.feedback;

                const hasKnownFields = Boolean(
                  nextTitle || nextBody || tipList,
                );

                return (
                  <>
                    {nextTitle && (
                      <div>
                        <strong>Suggested Title:</strong>
                        <p>{nextTitle}</p>
                        <button
                          type="button"
                          className={styles.aiBtn}
                          disabled={isSubmitting}
                          onClick={() => setTitle(nextTitle)}
                        >
                          Apply suggested title
                        </button>
                      </div>
                    )}

                    {nextBody && (
                      <div>
                        <strong>Suggested Body:</strong>
                        <pre>{nextBody}</pre>
                        <button
                          type="button"
                          className={styles.aiBtn}
                          disabled={isSubmitting}
                          onClick={() => setContent(nextBody)}
                        >
                          Apply suggested body
                        </button>
                      </div>
                    )}

                    {Array.isArray(tipList) && tipList.length > 0 && (
                      <ul>
                        {tipList.map((tip, index) => (
                          <li key={index}>
                            {typeof tip === "string"
                              ? tip
                              : JSON.stringify(tip)}
                          </li>
                        ))}
                      </ul>
                    )}

                    {typeof tipList === "string" && <p>{tipList}</p>}

                    {typeof aiSuggestions === "string" && (
                      <p>{aiSuggestions}</p>
                    )}

                    {!hasKnownFields && typeof aiSuggestions === "object" && (
                      <pre>{JSON.stringify(aiSuggestions, null, 2)}</pre>
                    )}
                  </>
                );
              })()}
            </div>
          )}
        </>
      )}

      {/* Actions */}
      <div className={styles.actions}>
        {onCancel && (
          <button
            type="button"
            className={styles.cancelBtn}
            disabled={isSubmitting}
            onClick={onCancel}
          >
            {cancelLabel}
          </button>
        )}

        <button
          type="submit"
          className={styles.postBtn}
          disabled={isSubmitting}
        >
          {isSubmitting ? submittingLabel : submitLabel}
          {!isSubmitting && <Send size={14} />}
        </button>
      </div>
    </form>
  );
}
