import React from 'react';

export default function SessionAnalytics({ stats }) {
  const mins = Math.floor((stats.elapsedSec || 0) / 60);
  const secs = String((stats.elapsedSec || 0) % 60).padStart(2, '0');

  return (
    <div className="tracking-dashboard">
      <h4 className="dashboard-title">Session Analytics</h4>
      <div>
        <div className="dash-stat">
          <span className="dash-stat-label">Time on Page</span>
          <span className="dash-stat-value">{mins}:{secs}</span>
        </div>
        <div className="dash-stat">
          <span className="dash-stat-label">Scroll Depth</span>
          <span className="dash-stat-value">{stats.scrollDepth || 0}%</span>
        </div>
        <div className="dash-stat">
          <span className="dash-stat-label">Mouse Activity</span>
          <span
            className="dash-stat-value"
            style={{ color: stats.isIdle ? 'var(--warning)' : 'var(--success)' }}
          >
            {stats.isIdle ? `Idle (${stats.idleSec}s)` : 'Active'}
          </span>
        </div>
        <div className="dash-stat">
          <span className="dash-stat-label">Tab Focus</span>
          <span
            className="dash-stat-value"
            style={{ color: stats.isFocused ? 'var(--success)' : 'var(--warning)' }}
          >
            {stats.isFocused ? 'Focused' : 'Away'}
          </span>
        </div>
        <div className="dash-stat">
          <span className="dash-stat-label">Events Sent</span>
          <span className="dash-stat-value">{stats.eventsSent || 0}</span>
        </div>
      </div>
    </div>
  );
}
