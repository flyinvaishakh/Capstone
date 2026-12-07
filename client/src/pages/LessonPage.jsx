import React, { useEffect, useState, useMemo, useCallback } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useBehaviorTracker } from '../hooks/useBehaviorTracker.js';
import { useAdaptationEngine } from '../hooks/useAdaptationEngine.js';
import AttentionGauge from '../components/AttentionGauge.jsx';
import GamificationPanel from '../components/GamificationPanel.jsx';
import SessionAnalytics from '../components/SessionAnalytics.jsx';
import LessonContent from '../components/LessonContent.jsx';
import InterventionModal from '../components/InterventionModal.jsx';

export default function LessonPage({ onLiveAttentionChange }) {
  const { lessonId } = useParams();
  const { learner, isAuthenticated, updateLearnerState } = useAuth();

  const [lesson, setLesson] = useState(null);
  const [allLessons, setAllLessons] = useState([]);
  const [sessionId, setSessionId] = useState(null);
  const [abGroup, setAbGroup] = useState(learner?.abGroup || 'treatment');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Local + synced gamification state
  const [localXp, setLocalXp] = useState(learner?.xp || 0);
  const [focusStreak, setFocusStreak] = useState(learner?.focusStreak || 0);
  const [xpPopup, setXpPopup] = useState('');
  const [completedDone, setCompletedDone] = useState(false);

  useEffect(() => {
    if (learner) {
      setLocalXp(learner.xp || 0);
      setFocusStreak(learner.focusStreak || 0);
      setAbGroup(learner.abGroup || 'treatment');
      const isDone = (learner.completedLessons || []).some(
        (item) => (typeof item === 'string' ? item : item._id) === lessonId
      );
      setCompletedDone(isDone);
    }
  }, [learner, lessonId]);

  // Fetch lesson & start MongoDB study session
  useEffect(() => {
    let cancelled = false;
    async function init() {
      setLoading(true);
      setError('');
      setSessionId(null);
      try {
        const data = await api.getLesson(lessonId);
        if (cancelled) return;
        setLesson(data.lesson);
        setAllLessons(data.allLessons || []);

        const sess = await api.startSession(lessonId, learner?.abGroup);
        if (cancelled) {
          api.endSession(sess.sessionId, 0).catch(() => {});
          return;
        }
        setSessionId(sess.sessionId);
        setAbGroup(sess.abGroup || 'treatment');
      } catch (err) {
        if (!cancelled) setError(err.message || 'Lesson not found');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    init();
    return () => {
      cancelled = true;
    };
  }, [lessonId]);

  const showFloatingXp = useCallback((text) => {
    setXpPopup(text);
    setTimeout(() => setXpPopup(''), 1600);
  }, []);

  const handlePrediction = useCallback(
    async (prediction) => {
      if (onLiveAttentionChange) {
        onLiveAttentionChange(prediction);
      }

      if (prediction.state === 'engaged') {
        setFocusStreak((prevStreak) => {
          const nextStreak = prevStreak + 1;
          const xpGain = 5 + Math.floor(nextStreak / 3) * 2;
          setLocalXp((prevXp) => prevXp + xpGain);
          if (nextStreak > 1 && nextStreak % 3 === 0) {
            showFloatingXp(`+${xpGain} XP`);
          }
          if (isAuthenticated) {
            api
              .syncXp(xpGain, nextStreak)
              .then((res) => updateLearnerState(res.learner))
              .catch(() => {});
          }
          return nextStreak;
        });
      } else if (prediction.state === 'drifting' || prediction.state === 'disengaged') {
        setFocusStreak(0);
      }
    },
    [onLiveAttentionChange, isAuthenticated, showFloatingXp, updateLearnerState]
  );

  // Clear navbar indicator when leaving lesson
  useEffect(() => {
    return () => {
      if (onLiveAttentionChange) onLiveAttentionChange(null);
    };
  }, [onLiveAttentionChange]);

  const { attentionState, attentionConfidence, probabilities, stats, simulateAttention } =
    useBehaviorTracker(sessionId, { onPrediction: handlePrediction });

  // Extract concise plain-text summary points from lesson HTML
  const lessonSummaryPoints = useMemo(() => {
    if (!lesson?.content) return [];
    const doc = new DOMParser().parseFromString(lesson.content, 'text/html');
    const paragraphs = Array.from(doc.querySelectorAll('p'))
      .map((p) => p.textContent.trim())
      .filter((t) => t.length > 45);
    return paragraphs.slice(0, 3).map((t) => {
      const firstSentence = t.split(/[.!?]/)[0];
      return firstSentence.length > 130
        ? `${firstSentence.slice(0, 130)}...`
        : `${firstSentence}.`;
    });
  }, [lesson?.content]);

  const {
    activeIntervention,
    interventionCount,
    triggerIntervention,
    closeIntervention,
    submitQuizAnswer,
  } = useAdaptationEngine({
    sessionId,
    lessonId,
    quizzes: lesson?.quizzes || [],
    attentionState,
    elapsedSec: stats.elapsedSec,
    abGroup,
    lessonTextSummaryPoints: lessonSummaryPoints,
    onXpChange: (updatedLearner, awarded) => {
      updateLearnerState(updatedLearner);
      setLocalXp(updatedLearner.xp);
      showFloatingXp(`+${awarded} XP`);
    },
  });

  const handleCompleteLesson = async () => {
    if (!lesson) return;
    if (!isAuthenticated) {
      setCompletedDone(true);
      setLocalXp((x) => x + 25);
      showFloatingXp('+25 XP Lesson Complete!');
      return;
    }
    try {
      const res = await api.completeLesson(lesson._id);
      updateLearnerState(res.learner);
      setLocalXp(res.learner.xp);
      setCompletedDone(true);
      if (res.xpAwarded > 0) showFloatingXp(`+${res.xpAwarded} XP Lesson Complete!`);
    } catch (err) {
      console.error('Complete lesson failed:', err);
    }
  };

  if (loading) {
    return (
      <div className="section-container">
        <p className="empty-message">Initializing adaptive learning session...</p>
      </div>
    );
  }

  if (error || !lesson) {
    return (
      <div className="section-container" style={{ textAlign: 'center' }}>
        <h1 style={{ fontSize: '4rem', fontWeight: 800 }}>404</h1>
        <p style={{ color: 'var(--text-secondary)', marginBottom: '1.5rem' }}>
          {error || 'Lesson not found'}
        </p>
        <Link to="/courses" className="btn btn-primary">
          Browse Courses
        </Link>
      </div>
    );
  }

  const prevLesson = allLessons.find((l) => l.orderIndex === lesson.orderIndex - 1);
  const nextLesson = allLessons.find((l) => l.orderIndex === lesson.orderIndex + 1);

  return (
    <div className="lesson-layout">
      {/* Sidebar */}
      <aside className="lesson-sidebar">
        <div className="sidebar-header">
          <h3 className="sidebar-title">{lesson.courseTitle}</h3>
        </div>

        <AttentionGauge
          state={attentionState}
          confidence={attentionConfidence}
          probabilities={probabilities}
        />

        <GamificationPanel xp={localXp} streak={focusStreak} />

        <nav className="lesson-nav">
          {allLessons.map((item) => (
            <Link
              key={item._id}
              to={`/learn/${item._id}`}
              className={`lesson-nav-item ${item._id === lesson._id ? 'active' : ''}`}
            >
              <span className="lesson-nav-number">{item.orderIndex}</span>
              <span className="lesson-nav-title">{item.title}</span>
            </Link>
          ))}
        </nav>

        {/* Live Demo / Testing Simulator Controls */}
        <div className="sim-controls">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="dashboard-title" style={{ marginBottom: 0 }}>
              ML Demo Controls
            </span>
            <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>
              {abGroup === 'control' ? 'Control' : 'Treatment'} · #{interventionCount}
            </span>
          </div>
          <div className="sim-btn-row">
            <button
              type="button"
              className="sim-btn"
              onClick={() => simulateAttention('engaged')}
            >
              Engaged
            </button>
            <button
              type="button"
              className="sim-btn"
              onClick={() => simulateAttention('drifting')}
            >
              Drifting
            </button>
            <button
              type="button"
              className="sim-btn"
              onClick={() => simulateAttention('disengaged')}
            >
              Disengaged
            </button>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm btn-full"
            style={{ marginTop: '8px' }}
            onClick={() => triggerIntervention('quiz')}
          >
            Trigger Pop Quiz Now
          </button>
        </div>

        <SessionAnalytics stats={stats} />
      </aside>

      {/* Main Content */}
      <div className="lesson-main">
        <div className="reading-progress">
          <div
            className="reading-progress-bar"
            style={{ width: `${stats.readingProgress || 0}%` }}
          />
        </div>

        <div className="lesson-header">
          <div className="lesson-breadcrumb">
            <Link to="/courses">Courses</Link>
            <span>›</span>
            <Link to="/courses">{lesson.courseTitle}</Link>
            <span>›</span>
            <span>{lesson.title}</span>
          </div>
          <h1 className="lesson-title">{lesson.title}</h1>
          <div className="lesson-meta-bar">
            <span className="meta-chip">⏱️ ~{lesson.durationMinutes} min read</span>
            <span className="meta-chip">
              <span className="tracking-dot" />
              AI Tracking Active
            </span>
            {sessionId && (
              <span className="meta-chip session-chip">
                Session #{String(sessionId).slice(-6)}
              </span>
            )}
            <span className="meta-chip">
              Group: {abGroup === 'control' ? 'Control (Baseline)' : 'Treatment (Adaptive)'}
            </span>
          </div>
        </div>

        <LessonContent htmlContent={lesson.content} lessonId={lesson._id} />

        <div className="lesson-footer-nav">
          <div>
            {prevLesson && (
              <Link to={`/learn/${prevLesson._id}`} className="btn btn-secondary">
                ← Previous: {prevLesson.title}
              </Link>
            )}
          </div>

          <button
            type="button"
            className={`btn ${completedDone ? 'btn-secondary' : 'btn-primary'}`}
            onClick={handleCompleteLesson}
            disabled={completedDone}
          >
            {completedDone ? '✅ Lesson Completed' : 'Mark Complete (+25 XP)'}
          </button>

          <div>
            {nextLesson && (
              <Link to={`/learn/${nextLesson._id}`} className="btn btn-primary">
                Next: {nextLesson.title} →
              </Link>
            )}
          </div>
        </div>
      </div>

      <InterventionModal
        intervention={activeIntervention}
        onClose={closeIntervention}
        onSubmitQuiz={submitQuizAnswer}
      />

      {xpPopup && <div className="xp-popup">{xpPopup}</div>}
    </div>
  );
}
