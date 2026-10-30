# NeuroLearn — Iteration 1 Complete ✅

## Demo Recording
![NeuroLearn Demo — Landing page, courses, and lesson interface with live behavior tracking](C:/Users/flyin/.gemini/antigravity-ide/brain/71f24c41-5fe6-441d-93cc-6b834a1c3370/neurolearn_demo.webp)

---

## What Was Built

In this iteration, we created the **entire foundation** of NeuroLearn:

| Component | File(s) | Purpose |
|-----------|---------|---------|
| Backend Server | [`app.py`](file:///c:/capstone/app.py) | Flask web server entry point |
| Configuration | [`config.py`](file:///c:/capstone/config.py) | Centralized settings |
| Database | [`database.py`](file:///c:/capstone/database.py) | SQLite schema + seed data |
| Page Routes | [`routes/pages.py`](file:///c:/capstone/routes/pages.py) | URL → HTML page mapping |
| API Routes | [`routes/api.py`](file:///c:/capstone/routes/api.py) | Data endpoints for JS |
| Landing Page | [`templates/index.html`](file:///c:/capstone/templates/index.html) | Hero + features |
| Courses Page | [`templates/courses.html`](file:///c:/capstone/templates/courses.html) | Course cards |
| Lesson Page | [`templates/lesson.html`](file:///c:/capstone/templates/lesson.html) | Main learning interface |
| Base Template | [`templates/base.html`](file:///c:/capstone/templates/base.html) | Shared layout |
| Design System | [`static/css/style.css`](file:///c:/capstone/static/css/style.css) | Premium dark theme |
| **Behavior Tracker** | [`static/js/behavior-tracker.js`](file:///c:/capstone/static/js/behavior-tracker.js) | **Core tracking engine** |
| App Init | [`static/js/app.js`](file:///c:/capstone/static/js/app.js) | Page-level startup |

---

## How to Run It

```bash
cd c:\capstone
pip install -r requirements.txt
python app.py
# Open http://localhost:5000 in your browser
```

---

## Architecture Explained (What to Tell the Teacher)

### 1. The Big Picture

```mermaid
graph LR
    subgraph Browser
        UI[Learning Interface<br>HTML/CSS]
        BT[Behavior Tracker<br>JavaScript]
    end
    subgraph Server
        Flask[Flask App<br>Python]
        DB[(SQLite<br>Database)]
    end

    UI -->|User reads content| BT
    BT -->|Events every 5s| Flask
    Flask -->|Store| DB
    Flask -->|HTML pages| UI
```

**In plain English:** The student opens a lesson in their browser. As they read, JavaScript silently tracks their mouse movements, scrolling, clicks, and idle time. Every 5 seconds, this data is sent to the Flask server, which stores it in the SQLite database. Later (Iteration 2), an ML model will analyze this data to detect attention drift.

---

### 2. The Database Schema (6 Tables)

```mermaid
erDiagram
    LEARNERS ||--o{ SESSIONS : "has"
    COURSES ||--o{ LESSONS : "contains"
    LESSONS ||--o{ SESSIONS : "studied in"
    SESSIONS ||--o{ INTERACTIONS : "generates"
    SESSIONS ||--o{ QUIZ_RESULTS : "produces"

    LEARNERS {
        int id PK
        string username
        string email
        timestamp created_at
    }
    COURSES {
        int id PK
        string title
        string description
        string thumbnail
    }
    LESSONS {
        int id PK
        int course_id FK
        string title
        text content
        int order_index
        int duration_minutes
    }
    SESSIONS {
        int id PK
        int learner_id FK
        int lesson_id FK
        timestamp started_at
        timestamp ended_at
        bool is_active
    }
    INTERACTIONS {
        int id PK
        int session_id FK
        string event_type
        json event_data
        timestamp timestamp
    }
    QUIZ_RESULTS {
        int id PK
        int session_id FK
        string question
        string answer
        bool is_correct
        float time_taken
    }
```

> [!IMPORTANT]
> **Why this schema design?** Each table has a single responsibility. Foreign keys (FK) enforce relationships — you can't create an interaction without a valid session, and you can't create a session without a valid learner. This prevents data corruption.

---

### 3. The Behavior Tracker — How It Works

This is the **most important component** to explain. Here's the data flow:

```mermaid
sequenceDiagram
    participant User
    participant Browser
    participant Tracker as BehaviorTracker.js
    participant Buffer as Event Buffer
    participant API as Flask API
    participant DB as SQLite

    User->>Browser: Moves mouse, scrolls, clicks
    Browser->>Tracker: Event listeners fire
    Tracker->>Tracker: Throttle (250ms for mouse)
    Tracker->>Buffer: Add event to buffer
    Note over Buffer: Collects events for 5 seconds
    Buffer->>API: POST /api/interactions (batch)
    API->>DB: INSERT INTO interactions
    API->>Tracker: Response: {saved: 15}
```

#### What Events We Track

| Event Type | What It Measures | Why It Matters for Attention |
|------------|-----------------|---------------------------|
| `mouse_move` | Cursor position, velocity, total distance | Mouse following text = reading. Erratic mouse = distracted |
| `scroll` | Position, speed, direction, direction changes | Slow steady scroll = engaged. Fast scroll = skimming |
| `click` | Position, target element, is it a link/button | Clicking content = interacting. Random clicks = bored |
| `focus_change` | Tab visible or hidden, away duration | Tab switching = strong distraction signal |
| `idle_change` | Idle/active state, idle duration | No activity >10s = possibly disengaged |

#### Throttling Explained

Mouse moves fire **60+ times per second**. Recording all of them would:
- Flood the server with data
- Slow down the browser
- Create millions of database rows

**Solution: Throttling** — we only record one mouse position every 250ms (4 per second). This gives us enough data for ML analysis without overwhelming the system.

#### Batch Sending Explained

Instead of sending each event individually (which would create hundreds of HTTP requests), we:
1. Collect events in a JavaScript array (`eventBuffer`)
2. Every 5 seconds, send ALL collected events in ONE HTTP request
3. Clear the buffer and start collecting again

This reduces network overhead by ~99%.

---

### 4. Flask Application Architecture

```
c:\capstone\
├── app.py                  ← Entry point. Creates Flask app.
├── config.py               ← Settings (database path, debug mode)
├── database.py             ← Database schema and seed data
├── requirements.txt        ← Python dependencies
├── data/
│   └── neurolearn.db       ← SQLite database file (auto-created)
├── routes/
│   ├── __init__.py         ← Makes this a Python package
│   ├── pages.py            ← Routes that return HTML pages
│   └── api.py              ← Routes that return JSON data
├── templates/
│   ├── base.html           ← Shared layout (navbar, footer)
│   ├── index.html          ← Landing page
│   ├── courses.html        ← Course listing
│   ├── lesson.html         ← Learning interface
│   └── 404.html            ← Error page
└── static/
    ├── css/
    │   └── style.css       ← Design system (dark theme)
    └── js/
        ├── behavior-tracker.js  ← Core tracking engine
        └── app.js               ← Page initialization
```

#### Key Concepts

- **Flask** is a Python web framework that handles HTTP requests
- **Blueprints** organize routes into separate files (pages.py vs api.py)
- **Jinja2** is the template engine — it lets us insert Python data into HTML
- **Template inheritance** — `base.html` defines the shared layout, other pages extend it
- **SQLite** is a file-based database — the entire DB is one file (`neurolearn.db`)
- **CORS** (Cross-Origin Resource Sharing) allows JavaScript to make API requests

---

### 5. API Endpoints

| Method | Endpoint | Purpose |
|--------|----------|---------|
| `POST` | `/api/interactions` | Receive behavior events from tracker |
| `POST` | `/api/session/<id>/end` | Mark a session as finished |
| `GET` | `/api/session/<id>/stats` | Get session analytics |
| `GET` | `/api/courses` | List all courses (JSON) |
| `GET` | `/api/lessons/<course_id>` | List lessons for a course (JSON) |

---

## What's Coming Next

> [!TIP]
> **Iteration 2** will add the ML model. We'll:
> 1. Generate synthetic training data from the interaction patterns we're now collecting
> 2. Extract features (average scroll speed, mouse velocity variance, idle frequency, etc.)
> 3. Train a Random Forest classifier to predict attention state: **Engaged**, **Drifting**, or **Disengaged**
> 4. Add a real-time prediction endpoint that the frontend calls
> 5. Display the attention state on the dashboard

---

## Key Terms Glossary

| Term | Definition |
|------|-----------|
| **Flask** | Python web framework for building web applications |
| **SQLite** | Lightweight file-based database (no server needed) |
| **Blueprint** | Flask's way of organizing routes into separate files |
| **Jinja2** | Template engine that lets you embed Python in HTML |
| **API** | Application Programming Interface — endpoints for JavaScript to talk to the server |
| **Event Listener** | JavaScript function that watches for user actions (clicks, scrolls, etc.) |
| **Throttling** | Limiting how often an event handler runs to prevent overload |
| **Batch Sending** | Collecting events over time and sending them all at once |
| **Foreign Key** | Database constraint linking a column to another table's primary key |
| **Session** | One continuous period of a learner studying a lesson |
