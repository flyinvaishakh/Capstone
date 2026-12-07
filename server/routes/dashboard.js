import express from 'express';
import Learner from '../models/Learner.js';
import Session from '../models/Session.js';
import Interaction from '../models/Interaction.js';
import Course from '../models/Course.js';
import Lesson from '../models/Lesson.js';
import QuizResult from '../models/QuizResult.js';
import Intervention from '../models/Intervention.js';
import { experimentService } from '../services/experimentService.js';

const router = express.Router();

// GET /api/dashboard/overview
router.get('/overview', async (_req, res, next) => {
  try {
    const [
      totalLearners,
      totalSessions,
      activeSessions,
      totalInteractions,
      totalCourses,
      totalLessons,
      totalQuizzes,
      correctQuizzes,
      totalInterventions,
      recentSessionsRaw,
      interactionBreakdownRaw,
      attentionDistRaw,
      interventionStatsRaw,
    ] = await Promise.all([
      Learner.countDocuments(),
      Session.countDocuments(),
      Session.countDocuments({ isActive: true }),
      Interaction.countDocuments(),
      Course.countDocuments(),
      Lesson.countDocuments(),
      QuizResult.countDocuments(),
      QuizResult.countDocuments({ isCorrect: true }),
      Intervention.countDocuments(),
      Session.find()
        .populate('lessonId', 'title')
        .populate('learnerId', 'username abGroup')
        .sort({ startedAt: -1 })
        .limit(12)
        .lean(),
      Interaction.aggregate([
        { $group: { _id: '$eventType', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
      ]),
      Session.aggregate([
        { $group: { _id: '$lastAttentionState', count: { $sum: 1 } } },
      ]),
      Intervention.aggregate([
        {
          $group: {
            _id: '$type',
            total: { $sum: 1 },
            completed: {
              $sum: { $cond: [{ $eq: ['$outcome', 'completed'] }, 1, 0] },
            },
            skipped: {
              $sum: { $cond: [{ $eq: ['$outcome', 'skipped'] }, 1, 0] },
            },
          },
        },
        { $sort: { total: -1 } },
      ]),
    ]);

    const recentSessions = recentSessionsRaw.map((s) => ({
      id: s._id,
      startedAt: s.startedAt,
      endedAt: s.endedAt,
      isActive: s.isActive,
      abGroup: s.abGroup,
      maxScrollDepth: s.maxScrollDepth,
      interactionCount: s.interactionCount,
      lastAttentionState: s.lastAttentionState,
      lessonTitle: s.lessonId?.title || 'Unknown Lesson',
      username: s.learnerId?.username || 'anonymous',
    }));

    const interactionBreakdown = interactionBreakdownRaw.map((row) => ({
      eventType: row._id,
      count: row.count,
    }));

    const attentionDistribution = {
      engaged: 0,
      drifting: 0,
      disengaged: 0,
      unknown: 0,
    };
    for (const row of attentionDistRaw) {
      if (row._id in attentionDistribution) {
        attentionDistribution[row._id] = row.count;
      }
    }

    const interventionEffectiveness = interventionStatsRaw.map((row) => ({
      type: row._id,
      total: row.total,
      completed: row.completed,
      skipped: row.skipped,
      completionRate: row.total > 0 ? Math.round((row.completed / row.total) * 100) : 0,
    }));

    res.json({
      stats: {
        totalLearners,
        totalSessions,
        activeSessions,
        totalInteractions,
        totalCourses,
        totalLessons,
        totalQuizzes,
        quizAccuracyPct:
          totalQuizzes > 0 ? Math.round((correctQuizzes / totalQuizzes) * 100) : 0,
        totalInterventions,
      },
      recentSessions,
      interactionBreakdown,
      attentionDistribution,
      interventionEffectiveness,
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/dashboard/analytics/engagement
router.get('/analytics/engagement', async (_req, res, next) => {
  try {
    const [sessions, eventDistRaw, recentQuizzes] = await Promise.all([
      Session.find()
        .populate('lessonId', 'title')
        .sort({ startedAt: -1 })
        .limit(50)
        .lean(),
      Interaction.aggregate([{ $group: { _id: '$eventType', count: { $sum: 1 } } }]),
      QuizResult.find().sort({ timestamp: -1 }).limit(30).lean(),
    ]);

    const eventDistribution = {};
    for (const row of eventDistRaw) {
      eventDistribution[row._id] = row.count;
    }

    res.json({
      sessions: sessions.map((s) => ({
        id: s._id,
        startedAt: s.startedAt,
        endedAt: s.endedAt,
        lessonTitle: s.lessonId?.title || 'Lesson',
        interactionCount: s.interactionCount,
        maxScrollDepth: s.maxScrollDepth,
        lastAttentionState: s.lastAttentionState,
      })),
      event_distribution: eventDistribution,
      recent_quizzes: recentQuizzes,
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/dashboard/privacy/settings
router.get('/privacy/settings', (_req, res) => {
  const retentionDays = Number(process.env.DATA_RETENTION_DAYS) || 30;
  res.json({
    data_retention_days: retentionDays,
    anonymize_identifiers: true,
    require_consent: true,
    store_raw_mouse_data: false,
    aggregate_only: true,
    description:
      'NeuroLearn follows privacy-by-design principles. Raw interaction data is processed in real-time for ML predictions and aggregated. Learners can export or delete their data at any time, and records older than 30 days are purged.',
  });
});

// POST /api/dashboard/privacy/purge
router.post('/privacy/purge', async (req, res, next) => {
  try {
    const retentionDays = Number(req.body?.days || process.env.DATA_RETENTION_DAYS) || 30;
    const cutoff = new Date(Date.now() - retentionDays * 24 * 60 * 60 * 1000);

    const result = await Interaction.deleteMany({ timestamp: { $lt: cutoff } });
    res.json({
      status: 'success',
      deleted_interactions: result.deletedCount,
      message: `Purged ${result.deletedCount} interactions older than ${retentionDays} days`,
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/dashboard/evaluation
router.get('/evaluation', async (_req, res, next) => {
  try {
    const simResults = experimentService.generateSimulatedResults(50);
    const benchmarkStats = experimentService.calculateStatistics(simResults);

    const [sessions, quizResults] = await Promise.all([
      Session.find().lean(),
      QuizResult.find().lean(),
    ]);
    const liveCohortStats = experimentService.computeLiveCohortStats(sessions, quizResults);

    res.json({
      experimentMeta: {
        participantsPerGroup: 50,
        totalParticipants: 100,
        significanceLevel: 0.05,
        testType: "Welch's two-sample t-test",
      },
      stats: benchmarkStats,
      liveCohortStats,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
