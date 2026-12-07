import React from 'react';
import { NavLink, Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

const STATE_CONFIG = {
  engaged: { label: 'Engaged', color: 'var(--success)', dotColor: '#10b981' },
  drifting: { label: 'Drifting', color: 'var(--warning)', dotColor: '#f59e0b' },
  disengaged: { label: 'Disengaged', color: 'var(--danger)', dotColor: '#ef4444' },
  unknown: { label: 'Analyzing', color: 'var(--info)', dotColor: '#3b82f6' },
};

export default function Navbar({ liveAttention }) {
  const { learner, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();

  const attCfg = liveAttention
    ? STATE_CONFIG[liveAttention.state] || STATE_CONFIG.unknown
    : null;

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <nav className="navbar">
      <div className="nav-container">
        <Link to="/" className="nav-logo">
          <span className="logo-icon">🧠</span>
          <span className="logo-text">NeuroLearn</span>
        </Link>

        <div className="nav-links">
          <NavLink to="/" end className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            Home
          </NavLink>
          <NavLink to="/courses" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            Courses
          </NavLink>
          <NavLink to="/dashboard" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            Dashboard
          </NavLink>
          <NavLink to="/evaluation" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            A/B Eval
          </NavLink>
        </div>

        <div className="nav-right">
          {liveAttention && (
            <div className="attention-indicator" title="Live ML Attention State">
              <div className="attention-dot" style={{ background: attCfg.dotColor }} />
              <span style={{ color: attCfg.color }}>
                {attCfg.label}
                {liveAttention.confidence > 0
                  ? ` (${Math.round(liveAttention.confidence * 100)}%)`
                  : ''}
              </span>
            </div>
          )}

          {isAuthenticated ? (
            <>
              <Link to="/profile" className="nav-user-pill">
                <span>{learner.role === 'educator' ? '🎓' : '👤'}</span>
                <span>{learner.username}</span>
                <span className="nav-xp-tag">Lv.{learner.level} · {learner.xp} XP</span>
              </Link>
              <button type="button" className="btn btn-secondary btn-sm" onClick={handleLogout}>
                Sign Out
              </button>
            </>
          ) : (
            <Link to="/auth" className="btn btn-primary btn-sm">
              Sign In
            </Link>
          )}
        </div>
      </div>
    </nav>
  );
}
