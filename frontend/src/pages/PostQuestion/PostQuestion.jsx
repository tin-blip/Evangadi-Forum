import QuestionForm from "../../components/QuestionForm/QuestionForm.jsx";
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { questionService } from "../../services/question/question.service.js";
import styles from "./PostQuestion.module.css";

const TITLE_MIN = 5;
const TITLE_MAX = 255;
const CONTENT_MIN = 10;

export default function PostQuestion() {
  const navigate = useNavigate();
  const redirectTimer = useRef(null);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [serverError, setServerError] = useState("");
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    return () => clearTimeout(redirectTimer.current);
  }, []);

  async function handleSubmit({ title, content }) {
    setIsSubmitting(true);
    setServerError("");

    try {
      await questionService.createQuestion({ title, content });
      setSuccess(true);
      redirectTimer.current = setTimeout(() => navigate("/dashboard"), 1200);
    } catch (err) {
      setServerError(err.message || "Failed to post your question.");
      setIsSubmitting(false);
    }
  }

  return (
    <div className={styles.page}>
      {/* ===== Header ===== */}
      <div className={styles.eyebrow}>ASK THE COHORT</div>
      <h1 className={styles.title}>Publish to the forum</h1>
      <p className={styles.lead}>
        Public threads help the whole cohort. Write as if a classmate will debug
        your issue tomorrow. They only know what you put on the page.
      </p>

      {/* ===== Guide Card ===== */}
      <section className={styles.guide}>
        <h2>Write questions people can answer in one pass</h2>
        <p>
          Mentors volunteer their time. Give them runnable context, expected vs
          actual behavior, and a tight scope so they can reproduce the issue
          without guessing your setup.
        </p>

        <h3>Checklist before you post</h3>
        <ul>
          <li>
            <strong>Title as a headline</strong> that states the symptom and
            tech stack (e.g., “React 19: state resets after navigation”).
          </li>
          <li>
            <strong>Repro steps</strong> numbered, with environment (OS,
            browser, Node version) when it matters.
          </li>
          <li>
            <strong>Minimal code</strong> in fenced markdown blocks; trim
            unrelated lines so readers scan faster.
          </li>
          <li>
            <strong>Exact errors</strong> copied verbatim, including stack trace
            snippets when debugging backend routes.
          </li>
        </ul>

        <h3>Validation rules (enforced by the form)</h3>
        <ul>
          <li>
            <strong>Title length:</strong> Must be between 5 and 255 characters.
          </li>
          <li>
            <strong>Body length:</strong> Must contain a minimum of 10
            characters detailing your problem.
          </li>
          <li>
            <strong>Single topic:</strong> Split unrelated bugs into separate
            threads so search and embeddings stay precise.
          </li>
        </ul>
      </section>

      {/* ===== Form ===== */}
      <QuestionForm
        onSubmit={handleSubmit}
        onCancel={() => navigate("/dashboard")}
        isSubmitting={isSubmitting}
        serverError={serverError}
        successMessage={
          success ? "Question posted! Taking you back to the feed…" : ""
        }
        submitLabel="Post Question"
        submittingLabel="Posting…"
      />
    </div>
  );
}
