import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

import { connectDB } from './config/db.js';
import { getAttentionModel } from './services/attentionModel.js';
import { ensureSeeded } from './scripts/seed.js';

import authRoutes from './routes/auth.js';
import coursesRoutes from './routes/courses.js';
import sessionsRoutes from './routes/sessions.js';
import interactionsRoutes from './routes/interactions.js';
import mlRoutes from './routes/ml.js';
import interventionsRoutes from './routes/interventions.js';
import dashboardRoutes from './routes/dashboard.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '.env') });

export function createApp() {
  const app = express();

  app.use(
    helmet({
      contentSecurityPolicy: false,
    })
  );
  app.use(cors());
  if (process.env.NODE_ENV !== 'test') {
    app.use(morgan('dev'));
  }

  // Parse standard JSON bodies
  app.use(express.json({ limit: '2mb' }));

  // Parse navigator.sendBeacon text/plain JSON payloads seamlessly
  app.use(express.text({ type: 'text/plain', limit: '2mb' }));
  app.use((req, _res, next) => {
    if (typeof req.body === 'string' && req.body.trim().startsWith('{')) {
      try {
        req.body = JSON.parse(req.body);
      } catch {
        // Leave body as-is if not JSON
      }
    }
    next();
  });

  // Healthcheck
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'neurolearn-node-api', timestamp: new Date().toISOString() });
  });

  // API Routes
  app.use('/api/auth', authRoutes);
  app.use('/api', coursesRoutes);
  app.use('/api', sessionsRoutes);
  app.use('/api', interactionsRoutes);
  app.use('/api', mlRoutes);
  app.use('/api', interventionsRoutes);
  app.use('/api/dashboard', dashboardRoutes);

  // Serve React build in production (or whenever dist exists & non-API route requested)
  const clientDist = path.resolve(__dirname, '..', 'client', 'dist');
  if (fs.existsSync(clientDist)) {
    app.use(express.static(clientDist));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api')) return next();
      res.sendFile(path.join(clientDist, 'index.html'));
    });
  }

  // 404 for unmatched API routes
  app.use('/api/*', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found' });
  });

  // Global error handler
  app.use((err, _req, res, _next) => {
    console.error('[API Error]', err);
    res.status(err.status || 500).json({
      error: err.message || 'Internal server error',
    });
  });

  return app;
}

// Start server when run directly
if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const PORT = Number(process.env.PORT) || 5000;
  connectDB()
    .then(async () => {
      await ensureSeeded();
      getAttentionModel(); // Warm ML model at startup
      const app = createApp();
      app.listen(PORT, () => {
        console.log('\n' + '='.repeat(52));
        console.log(`  NeuroLearn MERN API running on http://localhost:${PORT}`);
        console.log('='.repeat(52) + '\n');
      });
    })
    .catch((err) => {
      console.error('[FATAL] Failed to start server:', err);
      process.exit(1);
    });
}
