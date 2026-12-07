import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';

export default function ProfilePage() {
  const { learner, isAuthenticated, updateLearnerState } = useAuth();
  const [profileData, setProfileData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [statusMsg, setStatusMsg] = useState('');

  const load = async () => {
    if (!isAuthenticated) {
      setLoading(false);
      return;
    }
    try {
      const res = await api.getMe();
      setProfileData(res);
      updateLearnerState(res.learner);
    } catch (err) {
      console.error('Failed to load profile:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [isAuthenticated]);

  const handleToggleAbGroup = async () => {
    const nextGroup = learner.abGroup === 'treatment' ? 'control' : 'treatment';
    try {
      const res = await api.setAbGroup(nextGroup);
      updateLearnerState(res.learner);
      setStatusMsg(`Switched A/B cohort to ${nextGroup}.`);
    } catch (err) {
      setStatusMsg(err.message);
    }
  };

  const handleExport = async () => {
    try {
      const data = await api.exportData();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `neurolearn-${learner.username}-data.json`;
      a.click();
      URL.revokeObjectURL(url);
      setStatusMsg('Personal learning & telemetry archive downloaded.');
    } catch (err) {
      setStatusMsg(err.message);
    }
  };

  const handleErase = async () => {
    if (!window.confirm('Erase all of your session, quiz, intervention, and interaction logs?')) {
      return;
    }
    try {
      const res = await api.deleteTrackingData();
      setStatusMsg(
        `Erased ${res.deleted.interactions} interactions, ${res.deleted.sessions} sessions, ${res.deleted.quizResults} quizzes.`
      );
      await load();
    } catch (err) {
      setStatusMsg(err.message);
    }
  };

  if (!isAuthenticated) {
    return (
      <section className="section-container" style={{ textAlign: 'center' }}>
        <h2 className="page-title">Learner Profile</h2>
        <p className="page-subtitle" style={{ marginBottom: '1.5rem' }}>
          Sign in to view your Focus XP, quiz history, and GDPR privacy controls.
        </p>
        <Link to="/auth" className="btn btn-primary">
          Sign In / Demo Login
        </Link>
      </section>
    );
  }

  if (loading) {
    return (
      <section className="section-container">
        <p className="empty-message">Loading profile...</p>
      </section>
    );
  }

  const quizzes = profileData?.recentQuizzes || [];
  const interventions = profileData?.recentInterventions || [];
  const completed = profileData?.learner?.completedLessons || [];

  return (
    <section className="section-container">
      <div className="page-header">
        <h1 className="page-title">@{learner.username}</h1>
        <p className="page-subtitle">
          {learner.email} · Role: <strong>{learner.role}</strong> · A/B Group:{' '}
          <strong>{learner.abGroup}</strong>
        </p>
      </div>

      {statusMsg && <div className="alert-success">{statusMsg}</div>}

      <div className="dashboard-stats-row">
        <div className="dash-card">
          <div className="dash-card-icon">⚡</div>
          <div className="dash-card-value">{learner.xp}</div>
          <div className="dash-card-label">Total Focus XP</div>
        </div>
        <div className="dash-card">
          <div className="dash-card-icon">🏆</div>
          <div className="dash-card-value">Level {learner.level}</div>
          <div className="dash-card-label">Mastery Tier</div>
        </div>
        <div className="dash-card">
          <div className="dash-card-icon">🔥</div>
          <div className="dash-card-value">{learner.bestStreak || 0}</div>
          <div className="dash-card-label">Best Focus Streak</div>
        </div>
        <div className="dash-card">
          <div className="dash-card-icon">✅</div>
          <div className="dash-card-value">{completed.length}</div>
          <div className="dash-card-label">Lessons Completed</div>
        </div>
      </div>

      <div className="dashboard-grid">
        <div className="dashboard-panel">
          <h3 className="panel-title">Recent Quiz Attempts</h3>
          {quizzes.length === 0 ? (
            <p className="empty-message">No quiz attempts recorded yet.</p>
          ) : (
            quizzes.map((q) => (
              <div className="session-row" key={q._id}>
                <div>
                  <span className="session-lesson">{q.question}</span>
                  <span className="session-user">
                    Answer: {q.answer} · {q.timeTaken}s
                  </span>
                </div>
                <span className={`status-badge ${q.isCorrect ? 'active' : 'danger'}`}>
                  {q.isCorrect ? 'Correct' : 'Missed'}
                </span>
              </div>
            ))
          )}
        </div>

        <div className="dashboard-panel">
          <h3 className="panel-title">Interventions &amp; Reflections</h3>
          {interventions.length === 0 ? (
            <p className="empty-message">No interventions recorded yet.</p>
          ) : (
            interventions.map((item) => (
              <div className="session-row" key={item._id}>
                <div>
                  <span className="session-lesson">
                    {item.type.replace('_', ' ')} — {item.lessonId?.title || 'Lesson'}
                  </span>
                  <span className="session-user">
                    {item.userResponse ? `Note: "${item.userResponse}"` : item.details}
                  </span>
                </div>
                <span className={`status-badge ${item.outcome === 'completed' ? 'active' : 'ended'}`}>
                  {item.outcome}
                </span>
              </div>
            ))
          )}
        </div>
      </div>

      <div className="dashboard-panel">
        <h3 className="panel-title">Privacy &amp; Experiment Controls</h3>
        <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-secondary" onClick={handleToggleAbGroup}>
            Switch A/B Group (Current: {learner.abGroup})
          </button>
          <button type="button" className="btn btn-primary" onClick={handleExport}>
            Export My Data (JSON)
          </button>
          <button type="button" className="btn btn-danger" onClick={handleErase}>
            Erase My Tracking Data
          </button>
        </div>
      </div>
    </section>
  );
}
