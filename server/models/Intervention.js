import mongoose from 'mongoose';

const interventionSchema = new mongoose.Schema({
  sessionId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Session',
    required: true,
    index: true,
  },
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
  },
  type: {
    type: String,
    enum: ['quiz', 'summary', 'break_prompt', 'micro_activity'],
    required: true,
    index: true,
  },
  details: {
    type: String,
    default: '',
  },
  attentionStateBefore: {
    type: String,
    default: 'unknown',
  },
  attentionStateAfter: {
    type: String,
    default: null,
  },
  outcome: {
    type: String,
    enum: ['shown', 'completed', 'skipped'],
    default: 'shown',
  },
  userResponse: {
    type: String,
    default: '',
  },
  timestamp: {
    type: Date,
    default: Date.now,
  },
});

export default mongoose.model('Intervention', interventionSchema);
