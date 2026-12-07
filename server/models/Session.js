import mongoose from 'mongoose';

const attentionSnapshotSchema = new mongoose.Schema(
  {
    state: {
      type: String,
      enum: ['unknown', 'engaged', 'drifting', 'disengaged'],
      required: true,
    },
    confidence: { type: Number, default: 0 },
    probabilities: {
      engaged: { type: Number, default: 0 },
      drifting: { type: Number, default: 0 },
      disengaged: { type: Number, default: 0 },
    },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: false }
);

const sessionSchema = new mongoose.Schema(
  {
    learnerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Learner',
      required: true,
      index: true,
    },
    lessonId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Lesson',
      required: true,
      index: true,
    },
    abGroup: {
      type: String,
      enum: ['control', 'treatment'],
      default: 'treatment',
    },
    startedAt: {
      type: Date,
      default: Date.now,
    },
    endedAt: {
      type: Date,
      default: null,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    maxScrollDepth: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },
    interactionCount: {
      type: Number,
      default: 0,
    },
    lastAttentionState: {
      type: String,
      enum: ['unknown', 'engaged', 'drifting', 'disengaged'],
      default: 'unknown',
    },
    attentionSnapshots: {
      type: [attentionSnapshotSchema],
      default: [],
    },
  },
  { timestamps: true }
);

export default mongoose.model('Session', sessionSchema);
