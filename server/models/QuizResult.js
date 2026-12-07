import mongoose from 'mongoose';

const quizResultSchema = new mongoose.Schema({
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
  question: {
    type: String,
    required: true,
  },
  answer: {
    type: String,
    default: '',
  },
  correctAnswer: {
    type: String,
    default: '',
  },
  isCorrect: {
    type: Boolean,
    default: false,
  },
  timeTaken: {
    type: Number,
    default: 0,
  },
  triggeredBy: {
    type: String,
    enum: ['adaptation', 'manual'],
    default: 'adaptation',
  },
  timestamp: {
    type: Date,
    default: Date.now,
  },
});

export default mongoose.model('QuizResult', quizResultSchema);
