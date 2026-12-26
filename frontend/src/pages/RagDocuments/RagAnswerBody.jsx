import React, { useState } from "react";
import styles from "./RagDocuments.module.css";

const RagAnswerBody = ({ answer, citations = [] }) => {
  const [copiedIndex, setCopiedIndex] = useState(null);
  const [showSources, setShowSources] = useState(false);

  if (!answer) return null;

  const handleCopyCode = async (codeText, index) => {
    try {
      await navigator.clipboard.writeText(codeText);
      setCopiedIndex(index);
      setTimeout(() => setCopiedIndex(null), 2000);
    } catch {
      // Ignore clipboard errors
    }
  };
  // Split markdown fenced code blocks lang ...from regular text
  const segments = answer.split(/(```[\s\(\S\)]*?```)/g);

  // Highlight inline, [2] citation markers
  const renderTextWithCitations = (text, keyPrefix) => {
    const parts = text.split(/(\[\d+\])/g);
    return parts.map((part, idx) => {
      if (/^\[\d+\]$/.test(part)) {
        return (
          <span
            key={`${keyPrefix}-cit-${idx}`}
            className={styles.ragInlineCitation}
          >
            {part}
          </span>
        );
      }
      return (
        <React.Fragment key={`${keyPrefix}-txt-${idx}`}>{part}</React.Fragment>
      );
    });
  };

  return (
    <div className={styles.ragAnswerBody}>
      <div>
        {segments.map((segment, index) => {
          if (segment.startsWith("```") && segment.endsWith("```")) {
            const lines = segment.slice(3, -3).split("\n");
            const firstLine = lines[0]?.trim();
            const hasLang = /^[a-zA-Z0-9_-]+$/.test(firstLine);
            const language = hasLang ? firstLine : "code";
            const code = (hasLang ? lines.slice(1) : lines).join("\n").trim();

            return (
              <div key={`code-${index}`} className={styles.ragCodeBlock}>
                <div className={styles.ragCodeHeader}>
                  <span>{language}</span>
                  <button
                    type="button"
                    className={styles.ragCopyBtn}
                    onClick={() => handleCopyCode(code, index)}
                  >
                    {copiedIndex === index ? "Copied" : "Copy"}
                  </button>
                </div>
                <pre>
                  <code>{code}</code>
                </pre>
              </div>
            );
          }

          return segment
            .split("\n\n")
            .filter((p) => p.trim().length > 0)
            .map((paragraph, pIdx) => (
              <p
                key={`p-${index}-${pIdx}`}
                className={styles.ragAnswerParagraph}
              >
                {renderTextWithCitations(paragraph, `p-${index}-${pIdx}`)}
              </p>
            ));
        })}
      </div>

      {citations.length > 0 && (
        <div className={styles.ragCitationsSection}>
          <button
            type="button"
            className={styles.ragCitationsToggle}
            onClick={() => setShowSources((prev) => !prev)}
          >
            {showSources
              ? `Hide retrieved passages (${citations.length})`
              : `View retrieved passages (${citations.length})`}
          </button>

          {showSources && (
            <ul className={styles.ragCitationsList}>
              {citations.map((cit) => (
                <li key={cit.ref} className={styles.ragCitationItem}>
                  <span className={styles.ragCitationRef}>[{cit.ref}]</span>
                  <p className={styles.ragCitationExcerpt}>{cit.excerpt}...</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
};

export default RagAnswerBody;
