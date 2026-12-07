import React, { useEffect, useState, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';

export default function CoursesPage() {
  const { learner } = useAuth();
  const navigate = useNavigate();

  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [difficulty, setDifficulty] = useState('All');

  // Educator Create Course modal state
  const [showCreate, setShowCreate] = useState(false);
  const [newCourse, setNewCourse] = useState({
    title: '',
    description: '',
    thumbnail: '📘',
    category: 'Computer Science',
    difficulty: 'Beginner',
    firstLessonTitle: '',
    firstLessonContent: '',
  });
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState('');

  const loadCourses = async () => {
    try {
      const data = await api.getCourses();
      setCourses(data);
    } catch (err) {
      console.error('Failed to load courses:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCourses();
  }, [learner?._id]);

  const filteredCourses = useMemo(() => {
    const q = search.trim().toLowerCase();
    return courses.filter((c) => {
      const matchesQuery =
        !q ||
        c.title.toLowerCase().includes(q) ||
        (c.description || '').toLowerCase().includes(q) ||
        (c.category || '').toLowerCase().includes(q);
      const matchesDiff = difficulty === 'All' || c.difficulty === difficulty;
      return matchesQuery && matchesDiff;
    });
  }, [courses, search, difficulty]);

  const handleCreateCourse = async (e) => {
    e.preventDefault();
    setCreateError('');
    setCreating(true);
    try {
      const created = await api.createCourse({
        title: newCourse.title,
        description: newCourse.description,
        thumbnail: newCourse.thumbnail,
        category: newCourse.category,
        difficulty: newCourse.difficulty,
      });

      const lessonHtml =
        newCourse.firstLessonContent.trim() ||
        `<h2>${newCourse.firstLessonTitle || 'Lesson 1: Introduction'}</h2><p>${newCourse.description}</p>`;

      const lesson = await api.createLesson(created._id, {
        title: newCourse.firstLessonTitle || `Introduction to ${newCourse.title}`,
        content: lessonHtml,
        durationMinutes: 12,
        quizzes: [
          {
            question: `What is the main focus of ${newCourse.title}?`,
            options: [
              newCourse.description.slice(0, 60) || 'Core domain concepts',
              'Unrelated system noise',
              'None of the above',
            ],
            correct: 0,
            hint: 'Review the opening overview paragraph.',
          },
        ],
      });

      setShowCreate(false);
      setNewCourse({
        title: '',
        description: '',
        thumbnail: '📘',
        category: 'Computer Science',
        difficulty: 'Beginner',
        firstLessonTitle: '',
        firstLessonContent: '',
      });
      await loadCourses();
      navigate(`/learn/${lesson._id}`);
    } catch (err) {
      setCreateError(err.message || 'Failed to create course');
    } finally {
      setCreating(false);
    }
  };

  return (
    <section className="section-container">
      <div className="page-header">
        <h1 className="page-title">Available Courses</h1>
        <p className="page-subtitle">
          Choose a course to launch your AI-monitored adaptive learning session
        </p>
      </div>

      <div className="courses-toolbar">
        <input
          type="text"
          className="search-input"
          placeholder="Search courses by title, topic, or category..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
          {['All', 'Beginner', 'Intermediate', 'Advanced'].map((lvl) => (
            <button
              key={lvl}
              type="button"
              className={`btn btn-sm ${difficulty === lvl ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setDifficulty(lvl)}
            >
              {lvl}
            </button>
          ))}

          {learner?.role === 'educator' && (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => setShowCreate(true)}
            >
              + New Course
            </button>
          )}
        </div>
      </div>

      {loading ? (
        <p className="empty-message">Loading courses from MongoDB...</p>
      ) : filteredCourses.length === 0 ? (
        <p className="empty-message">No courses match your search.</p>
      ) : (
        <div className="courses-grid">
          {filteredCourses.map((course) => {
            const pct =
              course.lessonCount > 0
                ? Math.round(((course.completedCount || 0) / course.lessonCount) * 100)
                : 0;
            return (
              <div className="course-card" key={course._id}>
                <div className="course-card-header">
                  <span className="course-thumbnail">{course.thumbnail || '📚'}</span>
                  <div className="course-badges">
                    <span className="course-badge">{course.category}</span>
                    <span className="course-badge">{course.difficulty}</span>
                  </div>
                </div>

                <div className="course-card-body">
                  <h3 className="course-title">{course.title}</h3>
                  <p className="course-description">{course.description}</p>
                  <div className="course-meta">
                    <span className="meta-item">📖 {course.lessonCount} lessons</span>
                    <span className="meta-item">⏱️ ~{course.totalMinutes} min</span>
                  </div>

                  {learner && (
                    <div className="course-progress-wrap">
                      <div className="course-progress-label">
                        <span>Progress</span>
                        <span>
                          {course.completedCount || 0}/{course.lessonCount} ({pct}%)
                        </span>
                      </div>
                      <div className="xp-bar-track">
                        <div className="xp-bar-fill" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  )}
                </div>

                <div className="course-card-footer">
                  {course.firstLessonId ? (
                    <Link
                      to={`/learn/${course.firstLessonId}`}
                      className="btn btn-primary btn-full"
                    >
                      {pct > 0 ? 'Continue Learning' : 'Start Learning'}
                    </Link>
                  ) : (
                    <button type="button" className="btn btn-secondary btn-full" disabled>
                      No Lessons Yet
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {showCreate && (
        <div className="intervention-overlay" onClick={() => setShowCreate(false)}>
          <div className="intervention-card" onClick={(e) => e.stopPropagation()}>
            <div className="intervention-header">
              <span className="intervention-icon">🎓</span>
              <h3>Create New Course</h3>
              <p className="intervention-subtitle">Educator Course Builder</p>
            </div>
            <form onSubmit={handleCreateCourse}>
              <div className="intervention-body">
                {createError && <div className="alert-error">{createError}</div>}
                <div className="form-group">
                  <label className="form-label">Course Title</label>
                  <input
                    className="form-input"
                    required
                    value={newCourse.title}
                    onChange={(e) => setNewCourse({ ...newCourse, title: e.target.value })}
                    placeholder="e.g. Deep Learning Systems"
                  />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '8px' }}>
                  <div className="form-group">
                    <label className="form-label">Icon</label>
                    <input
                      className="form-input"
                      value={newCourse.thumbnail}
                      onChange={(e) => setNewCourse({ ...newCourse, thumbnail: e.target.value })}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Category</label>
                    <input
                      className="form-input"
                      value={newCourse.category}
                      onChange={(e) => setNewCourse({ ...newCourse, category: e.target.value })}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Difficulty</label>
                    <select
                      className="form-select"
                      value={newCourse.difficulty}
                      onChange={(e) => setNewCourse({ ...newCourse, difficulty: e.target.value })}
                    >
                      <option value="Beginner">Beginner</option>
                      <option value="Intermediate">Intermediate</option>
                      <option value="Advanced">Advanced</option>
                    </select>
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label">Description</label>
                  <textarea
                    className="form-textarea"
                    rows={2}
                    required
                    value={newCourse.description}
                    onChange={(e) => setNewCourse({ ...newCourse, description: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">First Lesson Title</label>
                  <input
                    className="form-input"
                    value={newCourse.firstLessonTitle}
                    onChange={(e) => setNewCourse({ ...newCourse, firstLessonTitle: e.target.value })}
                    placeholder="e.g. Lesson 1: Foundations"
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">First Lesson Content (HTML or Text)</label>
                  <textarea
                    className="form-textarea"
                    rows={3}
                    value={newCourse.firstLessonContent}
                    onChange={(e) =>
                      setNewCourse({ ...newCourse, firstLessonContent: e.target.value })
                    }
                    placeholder="<h2>Overview</h2><p>Write lesson content here...</p>"
                  />
                </div>
              </div>
              <div className="intervention-footer">
                <button type="submit" className="btn btn-primary" disabled={creating}>
                  {creating ? 'Creating...' : 'Create & Launch'}
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setShowCreate(false)}
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
