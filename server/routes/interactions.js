import express from 'express';
import mongoose from 'mongoose';
import Interaction from '../models/Interaction.js';
import Session from '../models/Session.js';

const router = express.Router();

// POST /api/interactions
router.post('/interactions', async (req, res, next) => {
  try {
    const body = req.body || {};
    const sessionId = body.session_id || body.sessionId;
    const events = body.events;

    if (!sessionId || !Array.isArray(events)) {
      return res.status(400).json({
        error: 'Missing required fields: session_id and events (array)',
      });
    }

    if (!mongoose.Types.ObjectId.isValid(sessionId)) {
      return res.status(400).json({ error: 'Invalid session_id' });
    }

    const session = await Session.findById(sessionId).select('learnerId maxScrollDepth');
    if (!session) {
      return res.status(404).json({ error: 'Session not found' });
    }

    if (events.length === 0) {
      return res.json({ status: 'success', saved: 0, total: 0 });
    }

    let maxScroll = session.maxScrollDepth || 0;
    const docs = events.map((ev) => {
      const eventType = ev?.type || ev?.eventType || 'unknown';
      const eventData = ev?.data || ev?.eventData || {};
      if (eventType === 'scroll') {
        const depth = Number(eventData.maxDepth ?? eventData.percent) || 0;
        if (depth > maxScroll) maxScroll = Math.min(100, depth);
      }
      return {
        sessionId: session._id,
        learnerId: session.learnerId,
        eventType,
        eventData,
        timestamp: ev?.timestamp ? new Date(ev.timestamp) : new Date(),
      };
    });

    await Interaction.insertMany(docs, { ordered: false });
    await Session.findByIdAndUpdate(session._id, {
      $inc: { interactionCount: docs.length },
      $set: { maxScrollDepth: maxScroll },
    });

    res.json({
      status: 'success',
      saved: docs.length,
      total: events.length,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
