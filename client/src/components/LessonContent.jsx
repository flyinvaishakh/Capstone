import React, { useMemo, useState, useEffect } from 'react';

/**
 * Splits lesson HTML into expandable chunks by <h2> headings so learners
 * aren't overwhelmed by a wall of text (Cognitive Load Chunking).
 */
export default function LessonContent({ htmlContent, lessonId }) {
  const [expandedChunks, setExpandedChunks] = useState({ 0: true });

  useEffect(() => {
    setExpandedChunks({ 0: true });
  }, [lessonId]);

  const sections = useMemo(() => {
    if (!htmlContent) return [];
    const parts = htmlContent.split(/(?=<h2[\s>])/i).map((s) => s.trim()).filter(Boolean);
    return parts.length > 0 ? parts : [htmlContent];
  }, [htmlContent]);

  const toggleChunk = (idx) => {
    setExpandedChunks((prev) => ({ ...prev, [idx]: true }));
  };

  if (sections.length <= 1) {
    return (
      <article
        className="lesson-content"
        id="lesson-content"
        dangerouslySetInnerHTML={{ __html: htmlContent }}
      />
    );
  }

  return (
    <article className="lesson-content" id="lesson-content">
      {sections.map((sectionHtml, idx) => {
        const isExpanded = Boolean(expandedChunks[idx]);
        if (idx === 0) {
          return (
            <div
              key={idx}
              style={{ marginBottom: 'var(--space-lg)' }}
              dangerouslySetInnerHTML={{ __html: sectionHtml }}
            />
          );
        }
        return (
          <div key={idx}>
            <div className={`content-chunk ${isExpanded ? '' : 'collapsed'}`}>
              <div dangerouslySetInnerHTML={{ __html: sectionHtml }} />
            </div>
            {!isExpanded && (
              <button
                type="button"
                className="chunk-expand-btn"
                onClick={() => toggleChunk(idx)}
              >
                Continue Reading ▼
              </button>
            )}
          </div>
        );
      })}
    </article>
  );
}
