import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client.js';

export default function DashboardPage() {
  const [overview, setOverview] = useState(null);
  const [modelInfo, setModelInfo] = useState(null);
  const [privacy, setPrivacy] = useState(null);
  const [purgeStatus, setPurgeStatus] = useState('Run Purge');
  const [purging, setPurging] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadAll = async () => {
    try {
      const [ov, mod, priv] = await Promise.all([
        api.getDashboardOverview(),
        api.getModelInfo(),
        api.getPrivacySettings(),
      ]);
      setOverview(ov);
      setModelInfo(mod);
      setPrivacy(priv);
    } catch (err) {
      console.error('Failed to load dashboard:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handlePurge = async () => {
    setPurging(true);
    setPurgeStatus('Purging...');
    try {
      const res = await api.purgeOldData(30);
      setPurgeStatus(`Done! (${res.deleted_interactions} removed)`);
      await loadAll();
    } catch {
      setPurgeStatus('Error');
    } finally {
      setTimeout(() => {
        setPurgeStatus('Run Purge');
        setPurging(false);
      }, 3000);
    }
  };

  if (loading) {
    return (
      <section className="section-container">
        <p className="empty-message">Loading analytics dashboard from MongoDB...</p>
      </section>
    );
  }

  const stats = overview?.stats || {};
  const recentSessions = overview?.recentSessions || [];
  const interactionBreakdown = overview?.interactionBreakdown || [];
  const attentionDist = overview?.attentionDistribution || {};
  const interventionStats = overview?.interventionEffectiveness || [];
  const maxAttention = Math.max(1, ...Object.values(attentionDist));

  return (
    <section className="section-container">
      <div className="page-header">
        <h1 className="page-title">Analytics Dashboard</h1>
        <p className="page-subtitle">
          Monitor learner engagement, adaptive intervention effectiveness, ML telemetry &amp; privacy
        </p>
      </div>

      {/* KPI Cards */}
      <div className="dashboard-stats-row">
        <div className="dash-card">
          <div className="dash-card-icon">🎓</div>
          <div className="dash-card-value">{stats.totalLearners ?? 0}</div>
          <div className="dash-card-label">Learners</div>
        </div>
        <div className="dash-card">
          <div className="dash-card-icon">📚</div>
          <div className="dash-card-value">{stats.totalSessions ?? 0}</div>
          <div className="dash-card-label">Sessions ({stats.activeSessions ?? 0} active)</div>
        </div>
        <div className="dash-card">
          <div className="dash-card-icon">📊</div>
          <div className="dash-card-value">{stats.totalInteractions ?? 0}</div>
          <div className="dash-card-label">Interactions</div>
        </div>
        <div className="dash-card">
          <div className="dash-card-icon">🔄</div>
          <div className="dash-card-value">{stats.totalInterventions ?? 0}</div>
          <div className="dash-card-label">Interventions</div>
        </div>
        <div className="dash-card">
          <div className="dash-card-icon">✅</div>
          <div className="dash-card-value">{stats.quizAccuracyPct ?? 0}%</div>
          <div className="dash-card-label">Quiz Accuracy ({stats.totalQuizzes ?? 0})</div>
        </div>
      </div>

      {/* Row 1: Recent Sessions + Interaction Breakdown */}
      <div className="dashboard-grid">
        <div className="dashboard-panel">
          <h3 className="panel-title">Recent Study Sessions</h3>
          {recentSessions.length === 0 ? (
            <p className="empty-message">No sessions recorded yet. Open a lesson to start!</p>
          ) : (
            recentSessions.map((s) => (
              <div className="session-row" key={s.id}>
                <div>
                  <span className="session-lesson">{s.lessonTitle}</span>
                  <span className="session-user">
                    @{s.username} · {s.abGroup} · {s.interactionCount} events · {s.maxScrollDepth}% scroll
                  </span>
                </div>
                <div style={{ display: 'flex', gap: '6px', alignItems: 'center', flexShrink: 0 }}>
                  <span
                    className={`status-badge ${
                      s.lastAttentionState === 'engaged'
                        ? 'active'
                        : s.lastAttentionState === 'drifting'
                        ? 'warning'
                        : s.lastAttentionState === 'disengaged'
                        ? 'danger'
                        : 'ended'
                    }`}
                  >
                    {s.lastAttentionState}
                  </span>
                  <span className={`status-badge ${s.isActive ? 'active' : 'ended'}`}>
                    {s.isActive ? 'Active' : 'Ended'}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="dashboard-panel">
          <h3 className="panel-title">Interaction Breakdown</h3>
          {interactionBreakdown.length === 0 ? (
            <p className="empty-message">No interaction telemetry recorded yet.</p>
          ) : (
            interactionBreakdown.map((item) => {
              const pct = Math.round((item.count / Math.max(1, stats.totalInteractions)) * 100);
              return (
                <div className="interaction-bar-row" key={item.eventType}>
                  <span className="bar-label">{item.eventType}</span>
                  <div className="bar-track">
                    <div className="bar-fill" style={{ width: `${pct}%` }} />
                  </div>
                  <span className="bar-count">{item.count}</span>
                </div>
              );
            })
          )}

          <h4 style={{ marginTop: '1.5rem', marginBottom: '0.75rem', fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
            Session Attention State Distribution
          </h4>
          {['engaged', 'drifting', 'disengaged', 'unknown'].map((st) => {
            const count = attentionDist[st] || 0;
            const width = Math.round((count / maxAttention) * 100);
            return (
              <div className="interaction-bar-row" key={st}>
                <span className="bar-label">{st}</span>
                <div className="bar-track">
                  <div className="bar-fill" style={{ width: `${width}%` }} />
                </div>
                <span className="bar-count">{count}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Intervention Effectiveness */}
      <div className="dashboard-panel">
        <h3 className="panel-title">Adaptive Intervention Effectiveness</h3>
        {interventionStats.length === 0 ? (
          <p className="empty-message">No interventions triggered yet.</p>
        ) : (
          <table className="content-table" style={{ marginBottom: 0 }}>
            <thead>
              <tr>
                <th>Intervention Type</th>
                <th>Triggered</th>
                <th>Completed</th>
                <th>Skipped</th>
                <th>Completion Rate</th>
              </tr>
            </thead>
            <tbody>
              {interventionStats.map((row) => (
                <tr key={row.type}>
                  <td><strong>{row.type.replace('_', ' ')}</strong></td>
                  <td>{row.total}</td>
                  <td style={{ color: 'var(--success)' }}>{row.completed}</td>
                  <td>{row.skipped}</td>
                  <td>
                    <span className="status-badge active">{row.completionRate}%</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* ML Model Info */}
      <div className="dashboard-panel">
        <h3 className="panel-title">ML Model Performance (Node.js Ensemble Inference)</h3>
        {modelInfo?.trained ? (
          <>
            <div className="dashboard-stats-row">
              <div className="dash-card">
                <div className="dash-card-value">{(modelInfo.accuracy * 100).toFixed(1)}%</div>
                <div className="dash-card-label">Ensemble Test Accuracy</div>
              </div>
              <div className="dash-card">
                <div className="dash-card-value">
                  {modelInfo.cv_scores?.length
                    ? `${(
                        (modelInfo.cv_scores.reduce((a, b) => a + b, 0) /
                          modelInfo.cv_scores.length) *
                        100
                      ).toFixed(1)}%`
                    : '—'}
                </div>
                <div className="dash-card-label">5-Fold CV Mean</div>
              </div>
              <div className="dash-card">
                <div className="dash-card-value">
                  {modelInfo.n_trees} + {modelInfo.gb_estimators}
                </div>
                <div className="dash-card-label">RF Trees + GB Stages</div>
              </div>
              <div className="dash-card">
                <div className="dash-card-value">{modelInfo.max_depth}</div>
                <div className="dash-card-label">RF Max Depth</div>
              </div>
            </div>

            <div className="dashboard-grid" style={{ marginBottom: 0 }}>
              <div>
                <h4 style={{ marginBottom: '0.75rem', color: 'var(--text-secondary)' }}>
                  Feature Importances (11 Signals)
                </h4>
                {Object.entries(modelInfo.feature_importances || {})
                  .sort((a, b) => b[1] - a[1])
                  .map(([name, val]) => (
                    <div className="interaction-bar-row" key={name}>
                      <span className="bar-label">{name}</span>
                      <div className="bar-track">
                        <div className="bar-fill" style={{ width: `${Math.max(val * 300, 3)}%` }} />
                      </div>
                      <span className="bar-count">{(val * 100).toFixed(1)}%</span>
                    </div>
                  ))}
              </div>

              <div>
                <h4 style={{ marginBottom: '0.75rem', color: 'var(--text-secondary)' }}>
                  Test Set Confusion Matrix
                </h4>
                {modelInfo.confusion_matrix?.length === 3 && (
                  <div className="confusion-grid">
                    <div className="cm-cell cm-header">Actual \ Pred</div>
                    {modelInfo.classes.map((cls) => (
                      <div className="cm-cell cm-header" key={cls}>
                        {cls.charAt(0).toUpperCase() + cls.slice(1)}
                      </div>
                    ))}
                    {modelInfo.confusion_matrix.map((row, rIdx) => (
                      <React.Fragment key={rIdx}>
                        <div className="cm-cell cm-header">{modelInfo.classes[rIdx]}</div>
                        {row.map((val, cIdx) => (
                          <div
                            key={cIdx}
                            className={`cm-cell ${rIdx === cIdx ? 'cm-diag' : 'cm-off'}`}
                          >
                            {val}
                          </div>
                        ))}
                      </React.Fragment>
                    ))}
                  </div>
                )}

                {modelInfo.class_report && (
                  <table className="content-table" style={{ marginTop: '1rem', marginBottom: 0 }}>
                    <thead>
                      <tr>
                        <th>Class</th>
                        <th>Precision</th>
                        <th>Recall</th>
                        <th>F1</th>
                      </tr>
                    </thead>
                    <tbody>
                      {Object.entries(modelInfo.class_report).map(([cls, m]) => (
                        <tr key={cls}>
                          <td><strong>{cls}</strong></td>
                          <td>{(m.precision * 100).toFixed(1)}%</td>
                          <td>{(m.recall * 100).toFixed(1)}%</td>
                          <td>{(m.f1 * 100).toFixed(1)}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          </>
        ) : (
          <p className="empty-message">
            Model JSON not loaded. Run <code>python ml/export_model.py</code>.
          </p>
        )}
      </div>

      {/* Privacy Panel */}
      <div className="dashboard-panel">
        <h3 className="panel-title">🔒 Privacy Controls &amp; Data Governance</h3>
        <div className="privacy-grid">
          <div className="privacy-item">
            <div className="privacy-item-header">
              <span>🗓️</span>
              <span className="privacy-label">Data Retention</span>
            </div>
            <span className="privacy-value">{privacy?.data_retention_days ?? 30} days</span>
            <p className="privacy-desc">
              Interaction logs older than retention window are scheduled for deletion.
            </p>
          </div>

          <div className="privacy-item">
            <div className="privacy-item-header">
              <span>🔐</span>
              <span className="privacy-label">Anonymization</span>
            </div>
            <span className="privacy-value status-active">
              {privacy?.anonymize_identifiers ? 'Active' : 'Off'}
            </span>
            <p className="privacy-desc">
              Raw mouse positions are aggregated into 11 features without storing PII.
            </p>
          </div>

          <div className="privacy-item">
            <div className="privacy-item-header">
              <span>✅</span>
              <span className="privacy-label">Consent Required</span>
            </div>
            <span className="privacy-value status-active">
              {privacy?.require_consent ? 'Yes' : 'No'}
            </span>
            <p className="privacy-desc">Explicit learner opt-in banner &amp; self-service erasure.</p>
          </div>

          <div className="privacy-item">
            <div className="privacy-item-header">
              <span>🧹</span>
              <span className="privacy-label">Purge Old Data</span>
            </div>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              style={{ marginBottom: '0.5rem' }}
              disabled={purging}
              onClick={handlePurge}
            >
              {purgeStatus}
            </button>
            <p className="privacy-desc">Manually purge interaction telemetry older than 30 days.</p>
          </div>
        </div>
      </div>

      <div style={{ textAlign: 'center', marginTop: '1rem' }}>
        <Link to="/evaluation" className="btn btn-primary">
          View A/B Experiment Statistical Evaluation →
        </Link>
      </div>
    </section>
  );
}
