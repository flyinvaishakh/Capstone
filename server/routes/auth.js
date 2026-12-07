import express from 'express';
import bcrypt from 'bcryptjs';
import Learner from '../models/Learner.js';
import Session from '../models/Session.js';
import Interaction from '../models/Interaction.js';
import QuizResult from '../models/QuizResult.js';
import Intervention from '../models/Intervention.js';
import { requireAuth, signToken } from '../middleware/auth.js';
import { experimentService } from '../services/experimentService.js';

const router = express.Router();

// POST /api/auth/register
router.post('/register', async (req, res, next) => {
  try {
    const { username, email, password, role } = req.body;
    if (!username || !email || !password) {
      return res.status(400).json({ error: 'Username, email, and password are required' });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters' });
    }

    const existing = await Learner.findOne({
      $or: [{ email: email.toLowerCase().trim() }, { username: username.trim() }],
    });
    if (existing) {
      return res.status(409).json({ error: 'Username or email already registered' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const assignedRole = role === 'educator' ? 'educator' : 'student';
    const abGroup = experimentService.assignGroup(username.trim());

    const learner = await Learner.create({
      username: username.trim(),
      email: email.toLowerCase().trim(),
      passwordHash,
      role: assignedRole,
      abGroup,
      consentGiven: true,
      consentAt: new Date(),
    });

    const token = signToken(learner);
    res.status(201).json({ token, learner });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/login
router.post('/login', async (req, res, next) => {
  try {
    const { email, identifier, password } = req.body;
    const lookup = (identifier || email || '').trim();
    if (!lookup || !password) {
      return res.status(400).json({ error: 'Email/username and password are required' });
    }

    const learner = await Learner.findOne({
      $or: [{ email: lookup.toLowerCase() }, { username: lookup }],
    });
    if (!learner) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const valid = await bcrypt.compare(password, learner.passwordHash);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const token = signToken(learner);
    res.json({ token, learner });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/demo
router.post('/demo', async (req, res, next) => {
  try {
    const role = req.body?.role === 'educator' ? 'educator' : 'student';
    const username = role === 'educator' ? 'demo_educator' : 'demo_student';
    const learner = await Learner.findOne({ username });

    if (!learner) {
      return res.status(404).json({ error: 'Demo account not seeded yet' });
    }

    const token = signToken(learner);
    res.json({ token, learner });
  } catch (err) {
    next(err);
  }
});

// GET /api/auth/me
router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const learner = await Learner.findById(req.learner._id).populate(
      'completedLessons',
      'title courseId orderIndex'
    );

    const [recentQuizzes, recentInterventions, recentSessions] = await Promise.all([
      QuizResult.find({ learnerId: req.learner._id })
        .populate('lessonId', 'title')
        .sort({ timestamp: -1 })
        .limit(15),
      Intervention.find({ learnerId: req.learner._id })
        .populate('lessonId', 'title')
        .sort({ timestamp: -1 })
        .limit(15),
      Session.find({ learnerId: req.learner._id })
        .populate('lessonId', 'title')
        .sort({ startedAt: -1 })
        .limit(10),
    ]);

    res.json({
      learner,
      recentQuizzes,
      recentInterventions,
      recentSessions,
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/consent
router.post('/consent', requireAuth, async (req, res, next) => {
  try {
    req.learner.consentGiven = true;
    req.learner.consentAt = new Date();
    await req.learner.save();
    res.json({ learner: req.learner });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/auth/ab-group
router.patch('/ab-group', requireAuth, async (req, res, next) => {
  try {
    const { abGroup } = req.body;
    if (!['control', 'treatment'].includes(abGroup)) {
      return res.status(400).json({ error: 'abGroup must be control or treatment' });
    }
    req.learner.abGroup = abGroup;
    await req.learner.save();
    res.json({ learner: req.learner });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/xp
router.post('/xp', requireAuth, async (req, res, next) => {
  try {
    const delta = Math.max(0, Math.min(100, Number(req.body?.xpDelta) || 0));
    const streak = Math.max(0, Number(req.body?.streak) || 0);

    req.learner.xp += delta;
    req.learner.level = Math.floor(req.learner.xp / 100) + 1;
    req.learner.focusStreak = streak;
    if (streak > req.learner.bestStreak) {
      req.learner.bestStreak = streak;
    }
    await req.learner.save();

    res.json({ learner: req.learner });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/complete-lesson
router.post('/complete-lesson', requireAuth, async (req, res, next) => {
  try {
    const { lessonId } = req.body;
    if (!lessonId) {
      return res.status(400).json({ error: 'lessonId is required' });
    }

    const alreadyDone = req.learner.completedLessons.some(
      (id) => id.toString() === lessonId
    );
    let xpAwarded = 0;

    if (!alreadyDone) {
      req.learner.completedLessons.push(lessonId);
      xpAwarded = 25;
      req.learner.xp += xpAwarded;
      req.learner.level = Math.floor(req.learner.xp / 100) + 1;
      await req.learner.save();
    }

    res.json({ learner: req.learner, xpAwarded, alreadyCompleted: alreadyDone });
  } catch (err) {
    next(err);
  }
});

// GET /api/auth/export (GDPR right to data portability)
router.get('/export', requireAuth, async (req, res, next) => {
  try {
    const learnerId = req.learner._id;
    const [sessions, quizResults, interventions, interactionCount] = await Promise.all([
      Session.find({ learnerId }).populate('lessonId', 'title'),
      QuizResult.find({ learnerId }).populate('lessonId', 'title'),
      Intervention.find({ learnerId }).populate('lessonId', 'title'),
      Interaction.countDocuments({ learnerId }),
    ]);

    res.json({
      exportedAt: new Date().toISOString(),
      learner: req.learner,
      summary: {
        totalSessions: sessions.length,
        totalQuizAttempts: quizResults.length,
        totalInterventions: interventions.length,
        totalInteractionEvents: interactionCount,
      },
      sessions,
      quizResults,
      interventions,
    });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/auth/tracking-data (GDPR right to erasure)
router.delete('/tracking-data', requireAuth, async (req, res, next) => {
  try {
    const learnerId = req.learner._id;
    const [interactionsRes, interventionsRes, quizzesRes, sessionsRes] = await Promise.all([
      Interaction.deleteMany({ learnerId }),
      Intervention.deleteMany({ learnerId }),
      QuizResult.deleteMany({ learnerId }),
      Session.deleteMany({ learnerId }),
    ]);

    res.json({
      status: 'success',
      deleted: {
        interactions: interactionsRes.deletedCount,
        interventions: interventionsRes.deletedCount,
        quizResults: quizzesRes.deletedCount,
        sessions: sessionsRes.deletedCount,
      },
    });
  } catch (err) {
    next(err);
  }
});

export default router;
