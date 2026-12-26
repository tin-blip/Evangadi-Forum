import React, { useEffect, useState } from "react";
import {
  CircleQuestionMark,
  Eye,
  MessageCircleQuestionMark,
  Plus,
  FileQuestionMark,
  PlusCircle,
  ExternalLink,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { questionService } from "../../services/question/question.service";
import styles from "./MyQuestions.module.css";

function MyQuestions() {
  const navigate = useNavigate();

  const [questions, setQuestions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchMyQuestions = async () => {
      try {
        setLoading(true);
        setError("");

        const response = await questionService.getQuestions({
          mine: true,
        });

        setQuestions(response.questions || []);
      } catch (err) {
        setError(err.message || "Failed to load your questions.");
      } finally {
        setLoading(false);
      }
    };

    fetchMyQuestions();
  }, []);

  if (loading) {
    return (
      <div className={styles.myQuestions}>
        <p>Loading your questions...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className={styles.myQuestions}>
        <p className={styles.error}>{error}</p>
      </div>
    );
  }

  return (
    <div className={styles.myQuestions}>
      <div className={styles.header}>
        <div>
          <h2>My Questions</h2>
          <p>Manage and view the questions you have posted.</p>
        </div>
      </div>
      <div className={styles.questionsCount}>
        Total Questions: {questions.length}
      </div>

      {questions.length === 0 ? (
        <div className={styles.emptyQuestions}>
          <h3>No Questions Yet</h3>
          <p>You haven't posted any questions yet.</p>

          <button onClick={() => navigate("/questions/ask")}>
            Ask Your First Question
          </button>
        </div>
      ) : (
        <div className={styles.questionsList}>
          {questions.map((question) => (
            <div
              className={styles.questionCard}
              key={question.questionHash || question._id}
            >
              <h3>{question.title}</h3>

              <p className={styles.questionContent}>{question.content}</p>

              <div className={styles.questionFooter}>
                <span>
                  {question.createdAt
                    ? new Date(question.createdAt).toLocaleDateString()
                    : ""}
                </span>

                <div className={styles.questionActions}>
                  <button
                    onClick={() =>
                      navigate(`/questions/${question.questionHash}`)
                    }
                  >
                    <ExternalLink size={18} /> View
                  </button>

                  <button
                    className={styles.newQuestionBtn}
                    onClick={() => navigate("/questions/ask")}
                  >
                    <PlusCircle size={15} /> New Question
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default MyQuestions;
