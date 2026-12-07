import React, { useState } from 'react';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';

export default function ConsentBanner() {
  const { learner, updateLearnerState } = useAuth();
  const [dismissed, setDismissed] = useState(
    () => localStorage.getItem('neurolearn-consent') === 'accepted'
  );
  const [showPolicy, setShowPolicy] = useState(false);

  if (dismissed || learner?.consentGiven) return null;

  const handleAccept = async () => {
    localStorage.setItem('neurolearn-consent', 'accepted');
    setDismissed(true);
    if (learner) {
      try {
        const res = await api.giveConsent();
        updateLearnerState(res.learner);
      } catch {
        // Consent persisted locally
      }
    }
  };

  return (
    <>
      <div className="consent-banner">
        <div className="consent-content">
          <div style={{ fontSize: '1.8rem' }}>🔒</div>
          <div className="consent-text">
            <strong>Privacy Notice:</strong> NeuroLearn monitors your interaction patterns
            (mouse movement, scrolling, clicks, idle intervals) to detect attention drift
            and personalize your learning experience. Data is anonymized and auto-purged after 30 days.
          </div>
          <div className="consent-actions">
            <button type="button" className="btn btn-primary btn-sm" onClick={handleAccept}>
              Accept &amp; Continue
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setShowPolicy(true)}
            >
              Learn More
            </button>
          </div>
        </div>
      </div>

      {showPolicy && (
        <div className="intervention-overlay" onClick={() => setShowPolicy(false)}>
          <div className="intervention-card" onClick={(e) => e.stopPropagation()}>
            <div className="intervention-header">
              <span className="intervention-icon">🔒</span>
              <h3>NeuroLearn Privacy Policy</h3>
              <p className="intervention-subtitle">Privacy-by-Design Architecture</p>
            </div>
            <div className="intervention-body">
              <ul className="summary-points">
                <li>We track mouse velocity, scroll depth, clicks, tab focus, and idle durations during lessons.</li>
                <li>Telemetry is transformed into 11 aggregate behavioral features for ML prediction.</li>
                <li>You can export your complete profile data or erase all tracking history anytime on your Profile page.</li>
                <li>Interaction records older than 30 days are purged from MongoDB.</li>
              </ul>
            </div>
            <div className="intervention-footer">
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  setShowPolicy(false);
                  handleAccept();
                }}
              >
                Accept &amp; Close
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
