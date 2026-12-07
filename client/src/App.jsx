import React, { useState, useEffect } from 'react';
import { Routes, Route, useLocation } from 'react-router-dom';
import Navbar from './components/Navbar.jsx';
import Footer from './components/Footer.jsx';
import ConsentBanner from './components/ConsentBanner.jsx';
import HomePage from './pages/HomePage.jsx';
import AuthPage from './pages/AuthPage.jsx';
import CoursesPage from './pages/CoursesPage.jsx';
import LessonPage from './pages/LessonPage.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import EvaluationPage from './pages/EvaluationPage.jsx';
import ProfilePage from './pages/ProfilePage.jsx';
import NotFoundPage from './pages/NotFoundPage.jsx';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

export default function App() {
  const [liveAttention, setLiveAttention] = useState(null);

  return (
    <>
      <ScrollToTop />
      <Navbar liveAttention={liveAttention} />
      <main className="main-content">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/auth" element={<AuthPage />} />
          <Route path="/courses" element={<CoursesPage />} />
          <Route
            path="/learn/:lessonId"
            element={<LessonPage onLiveAttentionChange={setLiveAttention} />}
          />
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/evaluation" element={<EvaluationPage />} />
          <Route path="/dashboard/evaluation" element={<EvaluationPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </main>
      <Footer />
      <ConsentBanner />
    </>
  );
}
