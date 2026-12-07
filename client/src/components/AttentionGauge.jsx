import React from 'react';

const ANGLES = {
  disengaged: -75,
  drifting: 0,
  engaged: 75,
  unknown: 0,
};

export default function AttentionGauge({ state = 'unknown', confidence = 0, probabilities }) {
  const angle = ANGLES[state] ?? 0;
  const label = state.charAt(0).toUpperCase() + state.slice(1);

  return (
    <div className="attention-gauge-container">
      <h4 className="gauge-title">Attention State</h4>
      <div className="attention-gauge">
        <svg viewBox="0 0 200 120" className="gauge-svg">
          <path
            d="M 20 100 A 80 80 0 0 1 180 100"
            fill="none"
            stroke="rgba(255,255,255,0.06)"
            strokeWidth="12"
            strokeLinecap="round"
          />
          <path
            d="M 20 100 A 80 80 0 0 1 180 100"
            fill="none"
            stroke="url(#gauge-gradient)"
            strokeWidth="12"
            strokeLinecap="round"
            strokeDasharray="251"
            strokeDashoffset="0"
          />
          <defs>
            <linearGradient id="gauge-gradient" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#ef4444" />
              <stop offset="50%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#10b981" />
            </linearGradient>
          </defs>
          <line
            x1="100"
            y1="100"
            x2="100"
            y2="30"
            stroke="white"
            strokeWidth="2.5"
            strokeLinecap="round"
            className="gauge-needle"
            transform={`rotate(${angle}, 100, 100)`}
          />
          <circle cx="100" cy="100" r="5" fill="white" />
        </svg>
        <div className={`gauge-label ${state}`}>{label}</div>
        <div className="gauge-confidence">
          {confidence > 0 ? `${Math.round(confidence * 100)}% confidence` : 'Collecting behavioral signals...'}
        </div>
        {confidence > 0 && probabilities && (
          <div style={{ display: 'flex', justifyContent: 'center', gap: '8px', marginTop: '6px', fontSize: '0.68rem', color: 'var(--text-muted)' }}>
            <span>E:{Math.round((probabilities.engaged || 0) * 100)}%</span>
            <span>Dr:{Math.round((probabilities.drifting || 0) * 100)}%</span>
            <span>Di:{Math.round((probabilities.disengaged || 0) * 100)}%</span>
          </div>
        )}
      </div>
    </div>
  );
}
