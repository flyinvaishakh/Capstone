import mongoose from 'mongoose';

const quizItemSchema = new mongoose.Schema(
  {
    question: { type: String, required: true },
    options: { type: [String], required: true },
    correct: { type: Number, required: true, min: 0 },
    hint: { type: String, default: '' },
  },
  { _id: false }
);

const lessonSchema = new mongoose.Schema(
  {
    courseId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Course',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    content: {
      type: String,
      required: true,
    },
    orderIndex: {
      type: Number,
      required: true,
    },
    durationMinutes: {
      type: Number,
      default: 10,
    },
    quizzes: {
      type: [quizItemSchema],
      default: [],
    },
  },
  { timestamps: true }
);

lessonSchema.index({ courseId: 1, orderIndex: 1 });

export default mongoose.model('Lesson', lessonSchema);
