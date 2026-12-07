import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';

const STATS = [
  { target: 42, label: 'Higher Session Duration' },
  { target: 75, label: 'Content Completion' },
  { target: 31, label: 'Better Quiz Scores' },
  { target: 99, label: 'ML Model Accuracy' },
];

export default function HomePage() {
  const statsRef = useRef(null);
  const [counts, setCounts] = useState(STATS.map(() => 0));

  useEffect(() => {
    const el = statsRef.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries[0].isIntersecting) return;
        observer.disconnect();

        let frame = 0;
        const totalFrames = 35;
        const timer = setInterval(() => {
          frame += 1;
          setCounts(
            STATS.map((s) => Math.min(s.target, Math.round((s.target * frame) / totalFrames)))
          );
          if (frame >= totalFrames) clearInterval(timer);
        }, 25);
      },
      { threshold: 0.35 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div>
      {/* Hero Section */}
      <section className="hero">
        <div className="hero-bg-effects">
          <div className="hero-orb hero-orb-1" />
          <div className="hero-orb hero-orb-2" />
          <div className="hero-orb hero-orb-3" />
        </div>
        <div className="hero-content">
          <div className="hero-badge">
            <span>✨</span>
            <span>MERN Stack · Real-Time ML Attention Intelligence</span>
          </div>
          <h1 className="hero-title">
            Learn Smarter with <span className="gradient-text">NeuroLearn</span>
          </h1>
          <p className="hero-subtitle">
            An intelligent adaptive learning platform that tracks real-time behavioral telemetry,
            detects attention drift with an ensemble ML model, and dynamically intervenes to keep
            you focused and retaining knowledge.
          </p>
          <div className="hero-actions">
            <Link to="/courses" className="btn btn-primary btn-lg">
              <span>Start Learning</span>
              <span>→</span>
            </Link>
            <Link to="/dashboard" className="btn btn-secondary btn-lg">
              View Analytics Dashboard
            </Link>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="section-container">
        <h2 className="section-title">How NeuroLearn Works</h2>
        <p className="section-subtitle">
          Four tightly integrated pillars that turn passive reading into active, personalized mastery
        </p>

        <div className="features-grid">
          <div className="feature-card">
            <div className="feature-icon">👁️</div>
            <h3>Behavior Tracking</h3>
            <p>
              Monitors mouse velocity, scroll speed &amp; depth, click patterns, tab focus, and idle
              intervals in throttled 5-second batches.
            </p>
          </div>
          <div className="feature-card">
            <div className="feature-icon">🤖</div>
            <h3>ML Attention Detection</h3>
            <p>
              Extracts 11 behavioral features and predicts Engaged, Drifting, or Disengaged states
              in sub-millisecond Node.js inference.
            </p>
          </div>
          <div className="feature-card">
            <div className="feature-icon">🔄</div>
            <h3>Dynamic Adaptation</h3>
            <p>
              Automatically chunks content and triggers active-recall pop quizzes, summaries, break
              prompts, or reflections when focus drops.
            </p>
          </div>
          <div className="feature-card">
            <div className="feature-icon">🔒</div>
            <h3>Privacy First</h3>
            <p>
              GDPR-aligned consent workflow, 30-day automatic/manual data purge, full JSON export,
              and one-click right-to-erasure.
            </p>
          </div>
        </div>
      </section>

      {/* Stats Section */}
      <section className="stats-section" ref={statsRef}>
        <div className="section-container">
          <div className="stats-grid">
            {STATS.map((item, idx) => (
              <div className="stat-card" key={item.label}>
                <div className="stat-number">{counts[idx]}%</div>
                <div className="stat-label">{item.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Pipeline */}
      <section className="section-container">
        <h2 className="section-title">The Adaptive Learning Pipeline</h2>
        <p className="section-subtitle">
          From React event listeners to Express + MongoDB persistence and real-time interventions
        </p>

        <div className="pipeline-flow">
          <div className="pipeline-step">
            <div className="pipeline-icon">🖱️</div>
            <h4>1. Capture</h4>
            <p>React hook batches mouse, scroll, click, idle &amp; focus events</p>
          </div>
          <div className="pipeline-arrow">→</div>
          <div className="pipeline-step">
            <div className="pipeline-icon">⚙️</div>
            <h4>2. Extract</h4>
            <p>Node.js computes 11 engineered behavioral features</p>
          </div>
          <div className="pipeline-arrow">→</div>
          <div className="pipeline-step">
            <div className="pipeline-icon">🧠</div>
            <h4>3. Predict</h4>
            <p>100-tree Random Forest + 80-stage Gradient Boosting ensemble</p>
          </div>
          <div className="pipeline-arrow">→</div>
          <div className="pipeline-step">
            <div className="pipeline-icon">🔄</div>
            <h4>4. Adapt</h4>
            <p>Quizzes, summaries, breaks &amp; reflections persisted in MongoDB</p>
          </div>
        </div>
      </section>
    </div>
  );
}
