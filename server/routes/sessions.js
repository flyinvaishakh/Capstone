import express from 'express';
import mongoose from 'mongoose';
import Session from '../models/Session.js';
import Interaction from '../models/Interaction.js';
import Learner from '../models/Learner.js';
import Lesson from '../models/Lesson.js';
import { optionalAuth } from '../middleware/auth.js';

const router = express.Router();

// POST /api/sessions/start
router.post('/sessions/start', optionalAuth, async (req, res, next) => {
  try {
    const { lessonId, abGroup } = req.body;
    if (!lessonId || !mongoose.Types.ObjectId.isValid(lessonId)) {
      return res.status(400).json({ error: 'Valid lessonId is required' });
    }

    const lesson = await Lesson.findById(lessonId);
    if (!lesson) {
      return res.status(404).json({ error: 'Lesson not found' });
    }

    let learner = req.learner;
    if (!learner) {
      learner = await Learner.findOne({ username: 'demo_student' });
      if (!learner) {
        return res.status(400).json({ error: 'No learner available; please log in or run seed' });
      }
    }

    const chosenGroup = ['control', 'treatment'].includes(abGroup)
      ? abGroup
      : learner.abGroup || 'treatment';

    const session = await Session.create({
      learnerId: learner._id,
      lessonId: lesson._id,
      abGroup: chosenGroup,
      startedAt: new Date(),
      isActive: true,
    });

    res.status(201).json({
      sessionId: session._id,
      abGroup: session.abGroup,
      learnerId: learner._id,
      session,
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/session/:id/end
router.post('/session/:id/end', async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ error: 'Invalid session ID' });
    }

    const update = {
      endedAt: new Date(),
      isActive: false,
    };

    if (typeof req.body?.maxScrollDepth === 'number') {
      update.maxScrollDepth = Math.min(100, Math.max(0, req.body.maxScrollDepth));
    }

    await Session.findByIdAndUpdate(id, { $set: update });
    res.json({ status: 'success', message: 'Session ended' });
  } catch (err) {
    next(err);
  }
});

// GET /api/session/:id/stats
router.get('/session/:id/stats', async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({ error: 'Session not found' });
    }

    const session = await Session.findById(id)
      .populate('lessonId', 'title')
      .populate('learnerId', 'username')
      .lean();
    if (!session) {
      return res.status(404).json({ error: 'Session not found' });
    }

    const breakdownAgg = await Interaction.aggregate([
      { $match: { sessionId: new mongoose.Types.ObjectId(id) } },
      { $group: { _id: '$eventType', count: { $sum: 1 } } },
    ]);

    const eventBreakdown = {};
    let totalInteractions = 0;
    for (const row of breakdownAgg) {
      eventBreakdown[row._id] = row.count;
      totalInteractions += row.count;
    }

    res.json({
      session_id: session._id,
      is_active: session.isActive,
      ab_group: session.abGroup,
      started_at: session.startedAt,
      ended_at: session.endedAt,
      max_scroll_depth: session.maxScrollDepth,
      last_attention_state: session.lastAttentionState,
      attention_snapshots: session.attentionSnapshots || [],
      total_interactions: totalInteractions,
      event_breakdown: eventBreakdown,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
