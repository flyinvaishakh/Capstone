import express from 'express';
import mongoose from 'mongoose';
import Course from '../models/Course.js';
import Lesson from '../models/Lesson.js';
import { optionalAuth, requireAuth, requireEducator } from '../middleware/auth.js';

const router = express.Router();

// GET /api/courses
router.get('/courses', optionalAuth, async (req, res, next) => {
  try {
    const courses = await Course.find().sort({ createdAt: 1 }).lean();
    const lessons = await Lesson.find()
      .select('_id courseId title orderIndex durationMinutes')
      .sort({ orderIndex: 1 })
      .lean();

    const completedSet = new Set(
      (req.learner?.completedLessons || []).map((id) => id.toString())
    );

    const lessonsByCourse = new Map();
    for (const l of lessons) {
      const key = l.courseId.toString();
      if (!lessonsByCourse.has(key)) lessonsByCourse.set(key, []);
      lessonsByCourse.get(key).push(l);
    }

    const enriched = courses.map((c) => {
      const courseLessons = lessonsByCourse.get(c._id.toString()) || [];
      const totalMinutes = courseLessons.reduce(
        (sum, l) => sum + (l.durationMinutes || 10),
        0
      );
      const completedCount = courseLessons.filter((l) =>
        completedSet.has(l._id.toString())
      ).length;

      return {
        ...c,
        id: c._id,
        lesson_count: courseLessons.length,
        lessonCount: courseLessons.length,
        totalMinutes,
        completedCount,
        firstLessonId: courseLessons[0]?._id || null,
      };
    });

    res.json(enriched);
  } catch (err) {
    next(err);
  }
});

// POST /api/courses (educators can create new courses)
router.post('/courses', requireAuth, requireEducator, async (req, res, next) => {
  try {
    const { title, description, thumbnail, category, difficulty } = req.body;
    if (!title) {
      return res.status(400).json({ error: 'Course title is required' });
    }
    const slug = title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');

    const course = await Course.create({
      title: title.trim(),
      slug: `${slug}-${Date.now().toString(36)}`,
      description: description || '',
      thumbnail: thumbnail || '📚',
      category: category || 'Computer Science',
      difficulty: difficulty || 'Beginner',
      createdBy: req.learner._id,
    });
    res.status(201).json(course);
  } catch (err) {
    next(err);
  }
});

// GET /api/courses/:courseId
router.get('/courses/:courseId', async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.courseId)) {
      return res.status(404).json({ error: 'Course not found' });
    }
    const course = await Course.findById(req.params.courseId).lean();
    if (!course) {
      return res.status(404).json({ error: 'Course not found' });
    }
    const lessons = await Lesson.find({ courseId: course._id })
      .select('_id title orderIndex durationMinutes')
      .sort({ orderIndex: 1 })
      .lean();

    res.json({ ...course, lessons });
  } catch (err) {
    next(err);
  }
});

// POST /api/courses/:courseId/lessons (educators can add lessons)
router.post(
  '/courses/:courseId/lessons',
  requireAuth,
  requireEducator,
  async (req, res, next) => {
    try {
      const { courseId } = req.params;
      if (!mongoose.Types.ObjectId.isValid(courseId)) {
        return res.status(404).json({ error: 'Course not found' });
      }
      const course = await Course.findById(courseId);
      if (!course) {
        return res.status(404).json({ error: 'Course not found' });
      }

      const { title, content, durationMinutes, quizzes } = req.body;
      if (!title || !content) {
        return res.status(400).json({ error: 'Lesson title and content are required' });
      }

      const existingCount = await Lesson.countDocuments({ courseId });
      const lesson = await Lesson.create({
        courseId,
        title: title.trim(),
        content,
        orderIndex: existingCount + 1,
        durationMinutes: Number(durationMinutes) || 12,
        quizzes: Array.isArray(quizzes) ? quizzes : [],
      });

      res.status(201).json(lesson);
    } catch (err) {
      next(err);
    }
  }
);

// GET /api/lessons/:courseId (backward-compatible endpoint)
router.get('/lessons/:courseId', async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.courseId)) {
      return res.status(404).json({ error: 'Course not found' });
    }
    const lessons = await Lesson.find({ courseId: req.params.courseId })
      .select('_id title orderIndex durationMinutes')
      .sort({ orderIndex: 1 })
      .lean();
    res.json(lessons);
  } catch (err) {
    next(err);
  }
});

// GET /api/lesson/:lessonId
router.get('/lesson/:lessonId', async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.lessonId)) {
      return res.status(404).json({ error: 'Lesson not found' });
    }
    const lesson = await Lesson.findById(req.params.lessonId)
      .populate('courseId', 'title thumbnail category difficulty')
      .lean();

    if (!lesson) {
      return res.status(404).json({ error: 'Lesson not found' });
    }

    const allLessons = await Lesson.find({ courseId: lesson.courseId._id })
      .select('_id title orderIndex durationMinutes')
      .sort({ orderIndex: 1 })
      .lean();

    res.json({
      lesson: {
        ...lesson,
        courseTitle: lesson.courseId.title,
        course_id: lesson.courseId._id,
      },
      allLessons,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
