import mongoose from 'mongoose';

const courseSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
    },
    slug: {
      type: String,
      unique: true,
      sparse: true,
      trim: true,
    },
    description: {
      type: String,
      default: '',
    },
    thumbnail: {
      type: String,
      default: '📚',
    },
    category: {
      type: String,
      default: 'Computer Science',
    },
    difficulty: {
      type: String,
      enum: ['Beginner', 'Intermediate', 'Advanced'],
      default: 'Beginner',
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Learner',
      default: null,
    },
  },
  { timestamps: true }
);

export default mongoose.model('Course', courseSchema);
