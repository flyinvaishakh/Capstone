import React, { useState, useEffect } from 'react';

export default function InterventionModal({ intervention, onClose, onSubmitQuiz }) {
  const [selectedIdx, setSelectedIdx] = useState(null);
  const [showHint, setShowHint] = useState(false);
  const [quizFeedback, setQuizFeedback] = useState(null);
  const [reflection, setReflection] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setSelectedIdx(null);
    setShowHint(false);
    setQuizFeedback(null);
    setReflection('');
    setSubmitting(false);
  }, [intervention]);

  if (!intervention) return null;

  const handleOptionClick = async (idx) => {
    if (selectedIdx !== null || submitting) return;
    setSelectedIdx(idx);
    setSubmitting(true);
    const quiz = intervention.quiz;
    const isCorrect = idx === quiz.correct;

    await onSubmitQuiz(quiz, idx, intervention.openedAt);
    setQuizFeedback(
      isCorrect
        ? { ok: true, text: 'Correct! Great job staying focused! +15 XP 🎉' }
        : { ok: false, text: "Not quite, but great effort! +5 XP — The correct answer is highlighted. 💪" }
    );
    setSubmitting(false);
    setTimeout(() => {
      onClose('completed', isCorrect ? 'correct' : 'incorrect');
    }, 2400);
  };

  return (
    <div className="intervention-overlay">
      <div className="intervention-card">
        {intervention.type === 'quiz' && (
          <>
            <div className="intervention-header">
              <span className="intervention-icon">❓</span>
              <h3>Quick Check</h3>
              <p className="intervention-subtitle">Adaptive recall prompt to re-engage your focus</p>
            </div>
            <div className="intervention-body">
              <p className="quiz-question">{intervention.quiz.question}</p>
              <div className="quiz-options">
                {intervention.quiz.options.map((opt, idx) => {
                  let cls = 'quiz-option';
                  if (selectedIdx !== null) {
                    if (idx === intervention.quiz.correct) cls += ' quiz-correct';
                    else if (idx === selectedIdx) cls += ' quiz-wrong';
                  }
                  return (
                    <button
                      key={idx}
                      type="button"
                      className={cls}
                      disabled={selectedIdx !== null}
                      onClick={() => handleOptionClick(idx)}
                    >
                      <span className="option-letter">{String.fromCharCode(65 + idx)}</span>
                      <span>{opt}</span>
                    </button>
                  );
                })}
              </div>

              {showHint && intervention.quiz.hint && (
                <div className="quiz-hint">
                  <strong>Hint:</strong> {intervention.quiz.hint}
                </div>
              )}

              {quizFeedback && (
                <div className="quiz-result">
                  <p className={quizFeedback.ok ? 'result-correct' : 'result-wrong'}>
                    {quizFeedback.text}
                  </p>
                </div>
              )}
            </div>
            <div className="intervention-footer">
              {!showHint && selectedIdx === null && intervention.quiz.hint && (
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setShowHint(true)}
                >
                  Show Hint
                </button>
              )}
              <button
                type="button"
                className={`btn ${selectedIdx !== null ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() =>
                  onClose(
                    selectedIdx !== null ? 'completed' : 'skipped',
                    selectedIdx !== null
                      ? selectedIdx === intervention.quiz.correct
                        ? 'correct'
                        : 'incorrect'
                      : ''
                  )
                }
              >
                {selectedIdx !== null ? 'Continue' : 'Skip'}
              </button>
            </div>
          </>
        )}

        {intervention.type === 'summary' && (
          <>
            <div className="intervention-header">
              <span className="intervention-icon">📝</span>
              <h3>Quick Summary</h3>
              <p className="intervention-subtitle">Here is a concise recap of the key points so far:</p>
            </div>
            <div className="intervention-body">
              <ul className="summary-points">
                {intervention.points.map((pt, i) => (
                  <li key={i}>{pt}</li>
                ))}
              </ul>
            </div>
            <div className="intervention-footer">
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => onClose('completed')}
              >
                Got it, continue!
              </button>
            </div>
          </>
        )}

        {intervention.type === 'break_prompt' && (
          <>
            <div className="intervention-header">
              <span className="intervention-icon">☕</span>
              <h3>Time for a Quick Break?</h3>
              <p className="intervention-subtitle">
                We noticed your focus dipped after {intervention.elapsedMin} minute(s).
              </p>
            </div>
            <div className="intervention-body">
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem' }}>
                Short micro-breaks restore cognitive bandwidth and improve retention. Try one of these:
              </p>
              <div className="break-suggestions">
                <div className="break-option">
                  <span style={{ fontSize: '1.4rem' }}>🚶</span>
                  <span>Stand up and stretch for 30 seconds</span>
                </div>
                <div className="break-option">
                  <span style={{ fontSize: '1.4rem' }}>💧</span>
                  <span>Take a sip of water</span>
                </div>
                <div className="break-option">
                  <span style={{ fontSize: '1.4rem' }}>👁️</span>
                  <span>Look 20 feet away for 20 seconds (20-20-20 rule)</span>
                </div>
              </div>
            </div>
            <div className="intervention-footer">
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => onClose('completed')}
              >
                I&apos;m refreshed, continue!
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => onClose('skipped')}
              >
                Skip
              </button>
            </div>
          </>
        )}

        {intervention.type === 'micro_activity' && (
          <>
            <div className="intervention-header">
              <span className="intervention-icon">🎯</span>
              <h3>{intervention.activity.title}</h3>
              <p className="intervention-subtitle">
                Take ~{intervention.activity.duration} seconds for this active recall exercise
              </p>
            </div>
            <div className="intervention-body">
              <p style={{ fontStyle: 'italic', marginBottom: '12px', color: 'var(--text-primary)' }}>
                {intervention.activity.prompt}
              </p>
              <textarea
                className="form-textarea"
                rows={4}
                placeholder="Type your reflection here (saved to your learning profile)..."
                value={reflection}
                onChange={(e) => setReflection(e.target.value)}
              />
            </div>
            <div className="intervention-footer">
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => onClose('completed', reflection)}
              >
                Save &amp; Continue
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => onClose('skipped')}
              >
                Skip
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
