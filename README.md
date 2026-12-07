# NeuroLearn — AI-Powered Adaptive Learning System (MERN Stack)

NeuroLearn is a full-stack **MERN (MongoDB, Express.js, React, Node.js)** adaptive learning platform that tracks learner behavioral telemetry in real time, predicts attention states (**Engaged**, **Drifting**, **Disengaged**) with an ensemble ML model running natively in Node.js, and dynamically adapts instruction using active-recall quizzes, summaries, break prompts, and micro-activities.

## Architecture

- **`client/`** — React 18 + Vite SPA with custom tracking & adaptation hooks (`useBehaviorTracker`, `useAdaptationEngine`), live SVG attention gauge, Focus XP/Streaks, analytics dashboard, A/B evaluation view, and GDPR profile controls.
- **`server/`** — Node.js + Express REST API + Mongoose ODM connected to MongoDB (`neurolearn` database), featuring JWT authentication, telemetry ingestion (including `navigator.sendBeacon` support), native Node.js tree-ensemble ML inference (`server/ml/attention_model.json`), and Welch's t-test A/B analytics.
- **`ml/`** — Python scikit-learn training pipeline (`generate_training_data.py`, `attention_model.py`, `export_model.py`) that trains the 100-tree Random Forest + 80-stage Gradient Boosting ensemble and exports it for Node.js inference.

## Prerequisites

- **Node.js** >= 20
- **MongoDB** running locally on `mongodb://127.0.0.1:27017` (or set `MONGODB_URI` in `server/.env`)

## Quick Start

```bash
# 1. Install dependencies (root, server, client)
npm run install:all

# 2. (Optional) Seed MongoDB explicitly (the server also auto-seeds on first boot)
npm run seed

# 3. Start both Express API (port 5000) and React Vite dev server (port 5173)
npm run dev
```

Open **http://localhost:5173** in your browser.

> **PowerShell note on Windows:** If script execution policy blocks `npm`, use `npm.cmd run dev` (or run from Command Prompt / Git Bash).

## Production Build

```bash
npm run build
npm start
```

Serves both the built React frontend and `/api/*` endpoints from Express on **http://localhost:5000**.

## Demo Accounts

- **Student:** `demo@neurolearn.com` / `demo1234` (or click **Demo Student** on `/auth`)
- **Educator:** `educator@neurolearn.com` / `educator1234` (or click **Demo Educator** on `/auth`)

## Testing

```bash
npm test
```
