import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import mongoose from 'mongoose';

import { FeatureExtractor } from '../services/featureExtractor.js';
import { AttentionModel } from '../services/attentionModel.js';
import { experimentService } from '../services/experimentService.js';
import { connectDB } from '../config/db.js';
import { ensureSeeded } from '../scripts/seed.js';
import { createApp } from '../server.js';
import Learner from '../models/Learner.js';
import Session from '../models/Session.js';
import Interaction from '../models/Interaction.js';
import Intervention from '../models/Intervention.js';
import QuizResult from '../models/QuizResult.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '..', '.env') });
process.env.NODE_ENV = 'test';

describe('ML Services Unit Tests', () => {
  it('AttentionModel loads exported JSON and classifies engaged, drifting, disengaged profiles', () => {
    const model = new AttentionModel();
    const loaded = model.load();
    assert.equal(loaded, true);
    assert.equal(model.isTrained, true);
    assert.ok(model.accuracy > 0.95);

    const engaged = model.predict({
      mouse_speed_avg: 150,
      mouse_speed_std: 30,
      mouse_distance: 5000,
      scroll_speed_avg: 50,
      scroll_depth: 75,
      scroll_direction_changes: 2,
      click_count: 5,
      idle_time_ratio: 0.1,
      focus_changes: 0,
      time_on_page: 300,
      reading_speed: 200,
    });
    assert.equal(engaged.state, 'engaged');
    assert.ok(engaged.confidence > 0.8);

    const drifting = model.predict({
      mouse_speed_avg: 60,
      mouse_speed_std: 80,
      mouse_distance: 1500,
      scroll_speed_avg: 150,
      scroll_depth: 40,
      scroll_direction_changes: 6,
      click_count: 1,
      idle_time_ratio: 0.3,
      focus_changes: 3,
      time_on_page: 120,
      reading_speed: 90,
    });
    assert.equal(drifting.state, 'drifting');

    const disengaged = model.predict({
      mouse_speed_avg: 10,
      mouse_speed_std: 120,
      mouse_distance: 200,
      scroll_speed_avg: 250,
      scroll_depth: 10,
      scroll_direction_changes: 12,
      click_count: 0,
      idle_time_ratio: 0.7,
      focus_changes: 8,
      time_on_page: 30,
      reading_speed: 20,
    });
    assert.equal(disengaged.state, 'disengaged');
  });

  it('FeatureExtractor handles both frontend {type, data} and DB {eventType, eventData} shapes', () => {
    const extractor = new FeatureExtractor(30);
    const now = Date.now();
    const events = [
      {
        type: 'mouse_move',
        data: { velocity: 0.12, totalDistance: 1200 },
        timestamp: new Date(now).toISOString(),
      },
      {
        eventType: 'scroll',
        eventData: { speed: 0.04, maxDepth: 65, directionChanges: 1 },
        timestamp: new Date(now + 2000).toISOString(),
      },
      {
        type: 'click',
        data: { target: 'button' },
        timestamp: new Date(now + 4000).toISOString(),
      },
    ];

    const feats = extractor.extractFeatures(events);
    assert.equal(feats.mouse_speed_avg, 120);
    assert.equal(feats.mouse_distance, 1200);
    assert.equal(feats.scroll_depth, 65);
    assert.equal(feats.click_count, 1);
    assert.ok(feats.time_on_page >= 4);
  });

  it("ExperimentService computes Welch's t-test with significant improvements", () => {
    const results = experimentService.generateSimulatedResults(50);
    const stats = experimentService.calculateStatistics(results);
    assert.ok(stats.session_duration.treatment_mean > stats.session_duration.control_mean);
    assert.equal(stats.session_duration.significant, true);
    assert.ok(stats.quiz_score.p_value < 0.05);
  });
});

describe('Express API + MongoDB Integration Tests', () => {
  let server;
  let baseUrl;
  let mongoAvailable = false;
  let testLearnerId = null;

  before(async () => {
    await connectDB();
    await ensureSeeded();
    mongoAvailable = true;
    const app = createApp();
    await new Promise((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const { port } = server.address();
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });
  });

  after(async () => {
    if (testLearnerId && mongoose.connection.readyState === 1) {
      await Promise.all([
        Interaction.deleteMany({ learnerId: testLearnerId }),
        Intervention.deleteMany({ learnerId: testLearnerId }),
        QuizResult.deleteMany({ learnerId: testLearnerId }),
        Session.deleteMany({ learnerId: testLearnerId }),
        Learner.findByIdAndDelete(testLearnerId),
      ]);
    }
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    if (mongoose.connection.readyState === 1) {
      await mongoose.disconnect();
    }
  });

  it('Full MERN flow: register -> login -> courses -> lesson -> session -> interactions -> predict -> intervention -> quiz -> complete -> export -> dashboard', async () => {
    assert.ok(mongoAvailable);

    // 1. Health + Model info
    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthRes.status, 200);

    const modelRes = await fetch(`${baseUrl}/api/model/info`);
    assert.equal(modelRes.status, 200);
    const modelJson = await modelRes.json();
    assert.equal(modelJson.trained, true);

    // 2. Register temporary test user & login
    const suffix = Date.now();
    const regRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: `test_user_${suffix}`,
        email: `test_${suffix}@neurolearn.com`,
        password: 'password123',
      }),
    });
    assert.equal(regRes.status, 201);
    const regData = await regRes.json();
    testLearnerId = regData.learner._id;

    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        identifier: `test_${suffix}@neurolearn.com`,
        password: 'password123',
      }),
    });
    assert.equal(loginRes.status, 200);
    const { token } = await loginRes.json();
    assert.ok(token);

    // 3. Courses & Lesson
    const coursesRes = await fetch(`${baseUrl}/api/courses`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(coursesRes.status, 200);
    const courses = await coursesRes.json();
    assert.ok(courses.length >= 3);
    const firstLessonId = courses[0].firstLessonId;

    const lessonRes = await fetch(`${baseUrl}/api/lesson/${firstLessonId}`);
    assert.equal(lessonRes.status, 200);
    const lessonData = await lessonRes.json();
    assert.ok(lessonData.lesson.quizzes.length >= 1);

    // 4. Start session
    const sessRes = await fetch(`${baseUrl}/api/sessions/start`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ lessonId: firstLessonId }),
    });
    assert.equal(sessRes.status, 201);
    const { sessionId } = await sessRes.json();

    // 5. Post interactions via text/plain (sendBeacon simulation)
    const intRes = await fetch(`${baseUrl}/api/interactions`, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain' },
      body: JSON.stringify({
        session_id: sessionId,
        events: [
          { type: 'mouse_move', data: { velocity: 0.14, totalDistance: 800 } },
          { type: 'scroll', data: { percent: 35, maxDepth: 35, speed: 0.05 } },
        ],
      }),
    });
    assert.equal(intRes.status, 200);
    assert.equal((await intRes.json()).saved, 2);

    // 6. Predict attention
    const predRes = await fetch(`${baseUrl}/api/predict`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        session_id: sessionId,
        events: [
          { type: 'mouse_move', data: { velocity: 0.15, totalDistance: 4800 } },
          { type: 'scroll', data: { percent: 70, maxDepth: 70, speed: 0.04 } },
          { type: 'click', data: { target: 'button' } },
        ],
        context: { elapsedSeconds: 200, idleSeconds: 0, isFocused: true, maxScrollDepth: 70 },
      }),
    });
    assert.equal(predRes.status, 200);
    const predJson = await predRes.json();
    assert.ok(['engaged', 'drifting', 'disengaged'].includes(predJson.state));

    // 7. Create & complete intervention + submit quiz + complete lesson
    const invRes = await fetch(`${baseUrl}/api/interventions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        sessionId,
        lessonId: firstLessonId,
        type: 'quiz',
        details: 'Sample quick check',
        attentionStateBefore: 'drifting',
      }),
    });
    assert.equal(invRes.status, 201);
    const { intervention } = await invRes.json();

    const patchInvRes = await fetch(`${baseUrl}/api/interventions/${intervention._id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ outcome: 'completed', attentionStateAfter: 'engaged' }),
    });
    assert.equal(patchInvRes.status, 200);

    const quizRes = await fetch(`${baseUrl}/api/quizzes/submit`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        sessionId,
        lessonId: firstLessonId,
        question: 'Test question?',
        answer: 'Option A',
        correctAnswer: 'Option A',
        isCorrect: true,
        timeTaken: 4.5,
      }),
    });
    assert.equal(quizRes.status, 201);
    const quizJson = await quizRes.json();
    assert.equal(quizJson.xpAwarded, 15);

    const compRes = await fetch(`${baseUrl}/api/auth/complete-lesson`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ lessonId: firstLessonId }),
    });
    assert.equal(compRes.status, 200);
    assert.equal((await compRes.json()).xpAwarded, 25);

    // 8. End session & verify session stats
    const endRes = await fetch(`${baseUrl}/api/session/${sessionId}/end`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ maxScrollDepth: 75 }),
    });
    assert.equal(endRes.status, 200);

    const statsRes = await fetch(`${baseUrl}/api/session/${sessionId}/stats`);
    assert.equal(statsRes.status, 200);
    const statsJson = await statsRes.json();
    assert.equal(statsJson.is_active, false);
    assert.equal(statsJson.total_interactions, 2);

    // 9. GDPR export + Dashboard + Evaluation
    const exportRes = await fetch(`${baseUrl}/api/auth/export`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(exportRes.status, 200);
    const exportJson = await exportRes.json();
    assert.equal(exportJson.summary.totalQuizAttempts, 1);

    const dashRes = await fetch(`${baseUrl}/api/dashboard/overview`);
    assert.equal(dashRes.status, 200);
    const dashJson = await dashRes.json();
    assert.ok(dashJson.stats.totalCourses >= 3);

    const evalRes = await fetch(`${baseUrl}/api/dashboard/evaluation`);
    assert.equal(evalRes.status, 200);
    const evalJson = await evalRes.json();
    assert.ok(evalJson.stats.session_duration.significant);
  });
});
