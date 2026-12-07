import React from 'react';

export default function GamificationPanel({ xp = 0, streak = 0 }) {
  const level = Math.floor(xp / 100) + 1;
  const progressPct = Math.min(xp % 100, 100);
  const toNext = 100 - (xp % 100);
  const streakIcon = streak >= 10 ? '🔥' : streak >= 5 ? '⭐' : '💡';

  return (
    <div className="gamification-panel">
      <div>
        <div className="xp-header">
          <span>⚡</span>
          <span className="xp-label">Focus XP</span>
          <span className="xp-value">{xp}</span>
        </div>
        <div className="xp-bar-track">
          <div className="xp-bar-fill" style={{ width: `${progressPct}%` }} />
        </div>
        <div className="xp-sublabel">
          Level {level} — {toNext} XP to next level
        </div>
      </div>

      <div className="streak-display">
        <span>{streakIcon}</span>
        <span className="streak-value">{streak}</span>
        <span className="streak-label">Focus Streak</span>
      </div>
    </div>
  );
}
