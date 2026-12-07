import express from 'express';
import mongoose from 'mongoose';
import Intervention from '../models/Intervention.js';
import QuizResult from '../models/QuizResult.js';
import Learner from '../models/Learner.js';
import Session from '../models/Session.js';
import { optionalAuth } from '../middleware/auth.js';

const router = express.Router();

// POST /api/interventions
router.post('/interventions', optionalAuth, async (req, res, next) => {
  try {
    const { sessionId, lessonId, type, details, attentionStateBefore } = req.body;
    if (!sessionId || !lessonId || !type) {
      return res.status(400).json({ error: 'sessionId, lessonId, and type are required' });
    }

    let learnerId = req.learner?._id;
    if (!learnerId && mongoose.Types.ObjectId.isValid(sessionId)) {
      const session = await Session.findById(sessionId).select('learnerId');
      learnerId = session?.learnerId;
    }
    if (!learnerId) {
      const demo = await Learner.findOne({ username: 'demo_student' }).select('_id');
      learnerId = demo?._id;
    }

    const intervention = await Intervention.create({
      sessionId,
      learnerId,
      lessonId,
      type,
      details: details || '',
      attentionStateBefore: attentionStateBefore || 'unknown',
      outcome: 'shown',
    });

    res.status(201).json({ intervention });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/interventions/:id
router.patch('/interventions/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({ error: 'Intervention not found' });
    }

    const { outcome, userResponse, attentionStateAfter } = req.body;
    const updates = {};
    if (['shown', 'completed', 'skipped'].includes(outcome)) {
      updates.outcome = outcome;
    }
    if (typeof userResponse === 'string') {
      updates.userResponse = userResponse;
    }
    if (typeof attentionStateAfter === 'string') {
      updates.attentionStateAfter = attentionStateAfter;
    }

    const intervention = await Intervention.findByIdAndUpdate(
      id,
      { $set: updates },
      { new: true }
    );
    if (!intervention) {
      return res.status(404).json({ error: 'Intervention not found' });
    }

    res.json({ intervention });
  } catch (err) {
    next(err);
  }
});

// POST /api/quizzes/submit
router.post('/quizzes/submit', optionalAuth, async (req, res, next) => {
  try {
    const {
      sessionId,
      lessonId,
      question,
      answer,
      correctAnswer,
      isCorrect,
      timeTaken,
      triggeredBy,
    } = req.body;

    if (!sessionId || !lessonId || !question) {
      return res.status(400).json({ error: 'sessionId, lessonId, and question are required' });
    }

    let learner = req.learner;
    if (!learner && mongoose.Types.ObjectId.isValid(sessionId)) {
      const session = await Session.findById(sessionId).select('learnerId');
      if (session?.learnerId) {
        learner = await Learner.findById(session.learnerId);
      }
    }
    if (!learner) {
      learner = await Learner.findOne({ username: 'demo_student' });
    }

    const quizResult = await QuizResult.create({
      sessionId,
      learnerId: learner._id,
      lessonId,
      question,
      answer: answer || '',
      correctAnswer: correctAnswer || '',
      isCorrect: Boolean(isCorrect),
      timeTaken: Number(timeTaken) || 0,
      triggeredBy: triggeredBy === 'manual' ? 'manual' : 'adaptation',
    });

    const xpAwarded = isCorrect ? 15 : 5;
    learner.xp += xpAwarded;
    learner.level = Math.floor(learner.xp / 100) + 1;
    await learner.save();

    res.status(201).json({ quizResult, xpAwarded, learner });
  } catch (err) {
    next(err);
  }
});

export default router;
