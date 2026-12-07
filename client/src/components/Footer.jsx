import React from 'react';

export default function Footer() {
  return (
    <footer className="footer">
      <div>
        <p>&copy; {new Date().getFullYear()} NeuroLearn — AI-Powered Adaptive Learning System (MERN Edition)</p>
        <p style={{ marginTop: '4px', opacity: 0.7, fontSize: '0.75rem' }}>
          Personalized learning powered by real-time behavioral telemetry &amp; machine learning.
        </p>
      </div>
    </footer>
  );
}
