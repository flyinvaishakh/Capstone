import express from 'express';
import mongoose from 'mongoose';
import Session from '../models/Session.js';
import { FeatureExtractor } from '../services/featureExtractor.js';
import { getAttentionModel } from '../services/attentionModel.js';

const router = express.Router();
const extractor = new FeatureExtractor(30);

// POST /api/predict
router.post('/predict', async (req, res, next) => {
  try {
    const body = req.body || {};
    const sessionId = body.session_id || body.sessionId;
    const { events, features: directFeatures, context } = body;

    if (!Array.isArray(events) && !directFeatures) {
      return res.status(400).json({ error: 'Missing events array or features object' });
    }

    const features = directFeatures
      ? directFeatures
      : extractor.extractFeatures(events, context || {});

    const model = getAttentionModel();
    const prediction = model.predict(features);

    if (sessionId && mongoose.Types.ObjectId.isValid(sessionId)) {
      await Session.findByIdAndUpdate(sessionId, {
        $set: { lastAttentionState: prediction.state },
        $push: {
          attentionSnapshots: {
            $each: [
              {
                state: prediction.state,
                confidence: prediction.confidence,
                probabilities: prediction.probabilities,
                timestamp: new Date(),
              },
            ],
            $slice: -120,
          },
        },
      });
    }

    res.json({
      ...prediction,
      features,
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/model/info
router.get('/model/info', (_req, res) => {
  const model = getAttentionModel();
  res.json(model.getInfo());
});

export default router;
