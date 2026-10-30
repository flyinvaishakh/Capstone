"""
database.py — Database setup and helper functions for NeuroLearn.

=== WHAT IS A DATABASE? ===
A database is like a structured filing cabinet for your application's data.
Instead of saving everything to text files, we use a database because:
  1. It's FAST at finding specific data (like finding one student's records)
  2. It prevents data corruption (two users can write at the same time safely)
  3. It has a structured format (every record follows the same template)

=== WHY SQLite? ===
SQLite is a "serverless" database — it stores everything in a single file
(neurolearn.db). No need to install MySQL or PostgreSQL separately.
Perfect for a capstone project because:
  - Zero configuration needed
  - The entire database is one file you can copy/share
  - Python has built-in support for it (no extra libraries needed)

=== WHAT ARE TABLES? ===
Tables are like spreadsheets within the database. Each table stores one
type of data. Our tables are:

  1. learners     — Who is using the system (students)
  2. courses      — What courses are available
  3. lessons      — Individual lessons within each course
  4. sessions     — Each time a learner opens a lesson (a "study session")
  5. interactions — Every mouse move, scroll, click during a session
  6. quiz_results — How learners performed on quizzes

=== WHAT IS A SCHEMA? ===
A schema defines the STRUCTURE of a table — what columns it has, what
type of data each column holds, and what rules apply (e.g., "this field
cannot be empty"). Think of it as a blueprint.
"""

import sqlite3
import os
import json
from datetime import datetime


def get_db_connection(db_path):
    """
    Create a connection to the SQLite database.

    HOW THIS WORKS:
    - sqlite3.connect() opens (or creates) the database file
    - row_factory = sqlite3.Row makes query results behave like dictionaries
      so we can access columns by name (row['username']) instead of index (row[0])

    Args:
        db_path: Path to the SQLite database file

    Returns:
        A database connection object
    """
    # Ensure the directory exists (creates 'data/' folder if it doesn't exist)
    os.makedirs(os.path.dirname(db_path), exist_ok=True)

    conn = sqlite3.connect(db_path)

    # This line is crucial: it lets us access columns by name
    # Without it: row[0], row[1], row[2] (confusing!)
    # With it:    row['id'], row['username'], row['email'] (clear!)
    conn.row_factory = sqlite3.Row

    # Enable foreign keys (SQLite has them disabled by default)
    # Foreign keys enforce relationships between tables
    # e.g., a session MUST belong to a real learner
    conn.execute("PRAGMA foreign_keys = ON")

    return conn


def init_db(db_path):
    """
    Initialize the database by creating all tables.

    THIS FUNCTION RUNS ONCE when you first start the app.
    It creates the database file and all the tables.

    'IF NOT EXISTS' means: "only create this table if it doesn't already exist"
    This prevents errors if you restart the app.
    """
    conn = get_db_connection(db_path)
    cursor = conn.cursor()

    # ========================================
    # TABLE 1: learners
    # ========================================
    # Stores information about each student using the platform.
    #
    # Columns:
    #   id         — Unique number for each learner (auto-generated)
    #   username   — The learner's chosen display name (must be unique)
    #   email      — The learner's email address (must be unique)
    #   created_at — When this account was created (auto-set to current time)
    #
    # UNIQUE means no two learners can have the same username or email.
    # NOT NULL means these fields CANNOT be left empty.
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS learners (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT NOT NULL UNIQUE,
            email TEXT NOT NULL UNIQUE,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    ''')

    # ========================================
    # TABLE 2: courses
    # ========================================
    # Stores the available courses on the platform.
    #
    # Columns:
    #   id          — Unique course ID
    #   title       — Course name (e.g., "Introduction to Machine Learning")
    #   description — A brief summary of what the course covers
    #   thumbnail   — Emoji or icon to display (we use emojis for simplicity)
    #   created_at  — When the course was added
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS courses (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            title TEXT NOT NULL,
            description TEXT,
            thumbnail TEXT DEFAULT '📚',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    ''')

    # ========================================
    # TABLE 3: lessons
    # ========================================
    # Stores individual lessons within each course.
    #
    # KEY CONCEPT - FOREIGN KEY:
    #   course_id REFERENCES courses(id) means:
    #   "This lesson belongs to a course. The course_id MUST match
    #    an actual id in the courses table."
    #   This prevents orphan lessons (lessons with no course).
    #
    # Columns:
    #   id          — Unique lesson ID
    #   course_id   — Which course this lesson belongs to (FOREIGN KEY)
    #   title       — Lesson title
    #   content     — The actual lesson text (stored as HTML)
    #   order_index — Position of this lesson within the course (1, 2, 3...)
    #   duration_minutes — Estimated reading time
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS lessons (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            course_id INTEGER NOT NULL,
            title TEXT NOT NULL,
            content TEXT NOT NULL,
            order_index INTEGER NOT NULL,
            duration_minutes INTEGER DEFAULT 10,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (course_id) REFERENCES courses(id)
        )
    ''')

    # ========================================
    # TABLE 4: sessions
    # ========================================
    # Each time a learner opens a lesson, a new "session" is created.
    # This tracks WHEN they studied and FOR HOW LONG.
    #
    # WHY TRACK SESSIONS?
    # Sessions let us group all interactions together. If a student
    # reads Lesson 3 twice, we have two separate sessions with their
    # own interaction data. This is crucial for the ML model later.
    #
    # Columns:
    #   id         — Unique session ID
    #   learner_id — Who is studying (FOREIGN KEY → learners)
    #   lesson_id  — What lesson they're studying (FOREIGN KEY → lessons)
    #   started_at — When they opened the lesson
    #   ended_at   — When they left (NULL if still active)
    #   is_active  — 1 if currently studying, 0 if session ended
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS sessions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            learner_id INTEGER NOT NULL,
            lesson_id INTEGER NOT NULL,
            started_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            ended_at TIMESTAMP,
            is_active INTEGER DEFAULT 1,
            FOREIGN KEY (learner_id) REFERENCES learners(id),
            FOREIGN KEY (lesson_id) REFERENCES lessons(id)
        )
    ''')

    # ========================================
    # TABLE 5: interactions
    # ========================================
    # THE MOST IMPORTANT TABLE FOR OUR ML MODEL.
    #
    # This stores EVERY user interaction during a session:
    #   - Mouse movements (where the cursor is)
    #   - Scrolling (how far they've scrolled)
    #   - Clicks (what they clicked on)
    #   - Idle periods (when they stop interacting)
    #   - Focus/blur (did they switch tabs?)
    #
    # WHY JSON for event_data?
    # Different event types have different data. A mouse event has x,y
    # coordinates, but a scroll event has scroll position. JSON lets us
    # store any structure flexibly without needing separate columns.
    #
    # Columns:
    #   id         — Unique interaction ID
    #   session_id — Which session this belongs to (FOREIGN KEY → sessions)
    #   event_type — Type of event: 'mouse_move', 'scroll', 'click', 'idle', etc.
    #   event_data — JSON string with event-specific details
    #   timestamp  — Exact time of the interaction
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS interactions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            session_id INTEGER NOT NULL,
            event_type TEXT NOT NULL,
            event_data TEXT,
            timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (session_id) REFERENCES sessions(id)
        )
    ''')

    # ========================================
    # TABLE 6: quiz_results
    # ========================================
    # Tracks how learners perform on quizzes.
    # Quiz performance is a strong signal for attention:
    #   - Getting questions right → probably paying attention
    #   - Getting questions wrong → might be distracted
    #
    # Columns:
    #   id          — Unique result ID
    #   session_id  — Which session this quiz was taken in
    #   question    — The quiz question text
    #   answer      — What the learner answered
    #   is_correct  — 1 if correct, 0 if wrong
    #   time_taken  — How many seconds they spent on the question
    #   timestamp   — When they answered
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS quiz_results (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            session_id INTEGER NOT NULL,
            question TEXT NOT NULL,
            answer TEXT,
            is_correct INTEGER DEFAULT 0,
            time_taken REAL,
            timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (session_id) REFERENCES sessions(id)
        )
    ''')

    conn.commit()
    conn.close()
    print("[OK] Database initialized successfully!")


def seed_sample_data(db_path):
    """
    Populate the database with sample course content.

    WHY SEED DATA?
    When you first run the app, the database is empty — no courses, no lessons.
    This function adds sample educational content so you can immediately see
    the learning interface in action.

    We're adding a course about "Introduction to Machine Learning" which is
    relevant to our capstone project (meta, right?).
    """
    conn = get_db_connection(db_path)
    cursor = conn.cursor()

    # Check if data already exists (don't duplicate on restart)
    existing = cursor.execute("SELECT COUNT(*) FROM courses").fetchone()[0]
    if existing > 0:
        conn.close()
        return

    # --- CREATE A SAMPLE LEARNER ---
    cursor.execute(
        "INSERT INTO learners (username, email) VALUES (?, ?)",
        ('demo_student', 'demo@neurolearn.com')
    )

    # --- CREATE SAMPLE COURSES ---
    courses = [
        (
            'Introduction to Machine Learning',
            'Learn the fundamentals of machine learning, from basic concepts to building your first model. Covers supervised learning, neural networks, and practical applications.',
            '🤖'
        ),
        (
            'Web Development Fundamentals',
            'Master HTML, CSS, and JavaScript from scratch. Build responsive websites and understand how the modern web works.',
            '🌐'
        ),
        (
            'Data Structures & Algorithms',
            'Understand arrays, linked lists, trees, graphs, sorting, and searching algorithms. Essential for coding interviews and efficient programming.',
            '🧮'
        ),
    ]

    for title, desc, thumb in courses:
        cursor.execute(
            "INSERT INTO courses (title, description, thumbnail) VALUES (?, ?, ?)",
            (title, desc, thumb)
        )

    # --- CREATE LESSONS FOR COURSE 1 (Machine Learning) ---
    ml_lessons = [
        (
            1,  # course_id
            'What is Machine Learning?',
            '''
            <h2>What is Machine Learning?</h2>

            <p>Machine Learning (ML) is a branch of artificial intelligence that enables computers to
            <strong>learn from data</strong> without being explicitly programmed for every task. Instead of
            writing specific rules for every situation, we feed the computer examples and let it discover
            patterns on its own.</p>

            <h3>A Simple Analogy</h3>
            <p>Imagine teaching a child to recognize cats. You don't give them a rulebook saying "cats have
            pointed ears, whiskers, and fur." Instead, you show them hundreds of pictures of cats and say
            "this is a cat." Eventually, the child learns to recognize cats they've never seen before.
            That's exactly how machine learning works!</p>

            <h3>Why is Machine Learning Important?</h3>
            <p>ML powers many technologies we use daily:</p>
            <ul>
                <li><strong>Email spam filters</strong> — Gmail learns which emails are spam by studying millions of examples</li>
                <li><strong>Voice assistants</strong> — Siri and Alexa understand speech using ML models</li>
                <li><strong>Netflix recommendations</strong> — ML predicts what shows you'll enjoy based on viewing history</li>
                <li><strong>Self-driving cars</strong> — Cars use ML to recognize pedestrians, traffic signs, and road boundaries</li>
                <li><strong>Medical diagnosis</strong> — ML models can detect diseases in X-rays and MRI scans</li>
            </ul>

            <h3>The Three Types of Machine Learning</h3>

            <div class="info-box">
                <h4>1. Supervised Learning</h4>
                <p>The computer learns from <strong>labeled examples</strong>. You provide input-output pairs,
                and the model learns the relationship between them.</p>
                <p><em>Example:</em> Given thousands of emails labeled "spam" or "not spam," the model learns
                to classify new emails.</p>
            </div>

            <div class="info-box">
                <h4>2. Unsupervised Learning</h4>
                <p>The computer finds <strong>hidden patterns</strong> in data without any labels. It groups
                similar things together on its own.</p>
                <p><em>Example:</em> Grouping customers into segments based on shopping behavior, without
                being told what the groups should be.</p>
            </div>

            <div class="info-box">
                <h4>3. Reinforcement Learning</h4>
                <p>The computer learns by <strong>trial and error</strong>, receiving rewards for good
                decisions and penalties for bad ones.</p>
                <p><em>Example:</em> A game-playing AI that learns chess by playing millions of games
                against itself.</p>
            </div>

            <h3>Key Terminology</h3>
            <table class="content-table">
                <thead>
                    <tr>
                        <th>Term</th>
                        <th>Definition</th>
                        <th>Example</th>
                    </tr>
                </thead>
                <tbody>
                    <tr>
                        <td><strong>Model</strong></td>
                        <td>The mathematical function that makes predictions</td>
                        <td>A spam classifier</td>
                    </tr>
                    <tr>
                        <td><strong>Training</strong></td>
                        <td>The process of teaching the model using data</td>
                        <td>Feeding 10,000 emails to the model</td>
                    </tr>
                    <tr>
                        <td><strong>Features</strong></td>
                        <td>Input variables the model uses to make predictions</td>
                        <td>Word count, sender, time of day</td>
                    </tr>
                    <tr>
                        <td><strong>Labels</strong></td>
                        <td>The correct answers used during training</td>
                        <td>"spam" or "not spam"</td>
                    </tr>
                    <tr>
                        <td><strong>Prediction</strong></td>
                        <td>The model's output for new, unseen data</td>
                        <td>"This email is 95% likely spam"</td>
                    </tr>
                </tbody>
            </table>

            <h3>How Does a Machine Learn?</h3>
            <p>The learning process follows these steps:</p>
            <ol>
                <li><strong>Collect Data:</strong> Gather examples relevant to the problem</li>
                <li><strong>Prepare Data:</strong> Clean and organize the data into a usable format</li>
                <li><strong>Choose a Model:</strong> Select an appropriate algorithm for the task</li>
                <li><strong>Train the Model:</strong> Feed the data to the model and let it learn patterns</li>
                <li><strong>Evaluate:</strong> Test the model on new data it hasn't seen before</li>
                <li><strong>Improve:</strong> Adjust and retrain until performance is satisfactory</li>
            </ol>

            <p>In the next lesson, we'll dive deeper into supervised learning and build our first simple model!</p>
            ''',
            1,  # order_index
            15  # duration_minutes
        ),
        (
            1,
            'Supervised Learning Deep Dive',
            '''
            <h2>Supervised Learning Deep Dive</h2>

            <p>Supervised learning is the most common type of machine learning. The word "supervised" comes
            from the idea that we're <strong>supervising</strong> the learning process by providing correct
            answers (labels) for the training data.</p>

            <h3>Classification vs Regression</h3>
            <p>Supervised learning problems fall into two categories:</p>

            <div class="info-box">
                <h4>Classification</h4>
                <p>Predicting a <strong>category</strong> or class. The output is one of a finite set of options.</p>
                <ul>
                    <li>Is this email spam or not spam? (2 classes)</li>
                    <li>What digit is in this image? (10 classes: 0-9)</li>
                    <li>What species is this flower? (3 classes: setosa, versicolor, virginica)</li>
                </ul>
            </div>

            <div class="info-box">
                <h4>Regression</h4>
                <p>Predicting a <strong>continuous number</strong>. The output can be any value.</p>
                <ul>
                    <li>What will the house price be? ($150,000 ... $2,000,000)</li>
                    <li>How many minutes will the commute take? (5 ... 120)</li>
                    <li>What temperature will it be tomorrow? (-20°C ... 45°C)</li>
                </ul>
            </div>

            <h3>How Training Works: The Learning Loop</h3>
            <p>During training, the model goes through a cycle:</p>
            <ol>
                <li><strong>Make a Prediction:</strong> The model takes input features and produces an output</li>
                <li><strong>Calculate Error:</strong> Compare the prediction to the correct answer</li>
                <li><strong>Adjust Weights:</strong> The model tweaks its internal parameters to reduce the error</li>
                <li><strong>Repeat:</strong> Go through the data again and again until error is minimized</li>
            </ol>

            <p>This cycle is called the <strong>training loop</strong>, and each complete pass through the
            data is called an <strong>epoch</strong>.</p>

            <h3>Common Algorithms</h3>
            <table class="content-table">
                <thead>
                    <tr>
                        <th>Algorithm</th>
                        <th>Type</th>
                        <th>Best For</th>
                        <th>Complexity</th>
                    </tr>
                </thead>
                <tbody>
                    <tr>
                        <td>Linear Regression</td>
                        <td>Regression</td>
                        <td>Simple numeric predictions</td>
                        <td>Low</td>
                    </tr>
                    <tr>
                        <td>Logistic Regression</td>
                        <td>Classification</td>
                        <td>Binary yes/no decisions</td>
                        <td>Low</td>
                    </tr>
                    <tr>
                        <td>Decision Tree</td>
                        <td>Both</td>
                        <td>Interpretable decisions</td>
                        <td>Medium</td>
                    </tr>
                    <tr>
                        <td>Random Forest</td>
                        <td>Both</td>
                        <td>Robust predictions</td>
                        <td>Medium</td>
                    </tr>
                    <tr>
                        <td>Neural Network</td>
                        <td>Both</td>
                        <td>Complex patterns (images, text)</td>
                        <td>High</td>
                    </tr>
                </tbody>
            </table>

            <h3>Overfitting vs Underfitting</h3>
            <p>Two common problems in machine learning:</p>
            <ul>
                <li><strong>Overfitting:</strong> The model memorizes the training data too well and fails
                on new data. Like a student who memorizes answers but can't solve new problems.</li>
                <li><strong>Underfitting:</strong> The model is too simple to capture the patterns. Like
                trying to draw a curve with a straight line.</li>
            </ul>
            <p>The goal is to find the sweet spot between these two extremes, known as the
            <strong>bias-variance tradeoff</strong>.</p>
            ''',
            2,  # order_index
            20  # duration_minutes
        ),
        (
            1,
            'Neural Networks Explained',
            '''
            <h2>Neural Networks Explained</h2>

            <p>Neural networks are computing systems inspired by the <strong>biological neural networks</strong>
            in the human brain. They are the foundation of deep learning and power technologies like
            ChatGPT, image recognition, and self-driving cars.</p>

            <h3>The Biological Inspiration</h3>
            <p>Your brain contains approximately 86 billion neurons, each connected to thousands of others.
            When you learn something new, the connections between neurons strengthen or weaken. Artificial
            neural networks mimic this process digitally.</p>

            <h3>Structure of a Neural Network</h3>
            <p>A neural network consists of layers of interconnected nodes (artificial neurons):</p>

            <div class="info-box">
                <h4>Input Layer</h4>
                <p>Receives the raw data. Each node represents one feature of the input.
                For image recognition, each pixel would be one input node.</p>
            </div>

            <div class="info-box">
                <h4>Hidden Layers</h4>
                <p>Where the magic happens. These layers transform the input through mathematical
                operations. More hidden layers = "deeper" network = can learn more complex patterns.</p>
            </div>

            <div class="info-box">
                <h4>Output Layer</h4>
                <p>Produces the final prediction. For classification, each node represents one class.
                The node with the highest value is the prediction.</p>
            </div>

            <h3>How Neurons Work</h3>
            <p>Each artificial neuron performs three operations:</p>
            <ol>
                <li><strong>Weighted Sum:</strong> Multiply each input by a weight and add them up</li>
                <li><strong>Add Bias:</strong> Add a bias term (shifts the result)</li>
                <li><strong>Activation Function:</strong> Apply a non-linear function to produce the output</li>
            </ol>
            <p>The formula: <code>output = activation(w₁x₁ + w₂x₂ + ... + wₙxₙ + bias)</code></p>

            <h3>Training with Backpropagation</h3>
            <p>Neural networks learn through a process called <strong>backpropagation</strong>:</p>
            <ol>
                <li><strong>Forward Pass:</strong> Data flows from input to output, producing a prediction</li>
                <li><strong>Calculate Loss:</strong> Measure how wrong the prediction was</li>
                <li><strong>Backward Pass:</strong> Calculate how much each weight contributed to the error</li>
                <li><strong>Update Weights:</strong> Adjust weights to reduce the error (gradient descent)</li>
            </ol>
            <p>This process repeats thousands of times until the network makes accurate predictions.</p>

            <h3>Types of Neural Networks</h3>
            <table class="content-table">
                <thead>
                    <tr>
                        <th>Type</th>
                        <th>Best For</th>
                        <th>Example Use</th>
                    </tr>
                </thead>
                <tbody>
                    <tr>
                        <td>Feedforward (Dense)</td>
                        <td>Tabular data</td>
                        <td>Predicting house prices</td>
                    </tr>
                    <tr>
                        <td>Convolutional (CNN)</td>
                        <td>Images</td>
                        <td>Face recognition</td>
                    </tr>
                    <tr>
                        <td>Recurrent (RNN/LSTM)</td>
                        <td>Sequential data</td>
                        <td>Language translation</td>
                    </tr>
                    <tr>
                        <td>Transformer</td>
                        <td>Text/Language</td>
                        <td>ChatGPT, BERT</td>
                    </tr>
                </tbody>
            </table>
            ''',
            3,  # order_index
            25  # duration_minutes
        ),
    ]

    for course_id, title, content, order_idx, duration in ml_lessons:
        cursor.execute(
            "INSERT INTO lessons (course_id, title, content, order_index, duration_minutes) VALUES (?, ?, ?, ?, ?)",
            (course_id, title, content, order_idx, duration)
        )

    # --- CREATE LESSONS FOR COURSE 2 (Web Development) ---
    web_lessons = [
        (
            2,
            'HTML: The Building Blocks',
            '''
            <h2>HTML: The Building Blocks of the Web</h2>

            <p>HTML (HyperText Markup Language) is the standard language for creating web pages.
            Every website you visit — Google, YouTube, Wikipedia — is built with HTML at its core.</p>

            <h3>What Does HTML Do?</h3>
            <p>HTML defines the <strong>structure and content</strong> of a web page. Think of it as the
            skeleton of a building — it provides the framework that everything else is built upon.</p>

            <div class="info-box">
                <h4>The Building Analogy</h4>
                <p><strong>HTML</strong> = The structure (walls, rooms, floors)<br>
                <strong>CSS</strong> = The decoration (paint, furniture, style)<br>
                <strong>JavaScript</strong> = The functionality (electricity, plumbing, elevator)</p>
            </div>

            <h3>Basic HTML Structure</h3>
            <p>Every HTML page follows this basic structure:</p>
            <pre><code>&lt;!DOCTYPE html&gt;
&lt;html&gt;
  &lt;head&gt;
    &lt;title&gt;My Page Title&lt;/title&gt;
  &lt;/head&gt;
  &lt;body&gt;
    &lt;h1&gt;Hello, World!&lt;/h1&gt;
    &lt;p&gt;This is my first web page.&lt;/p&gt;
  &lt;/body&gt;
&lt;/html&gt;</code></pre>

            <h3>Essential HTML Tags</h3>
            <table class="content-table">
                <thead>
                    <tr><th>Tag</th><th>Purpose</th><th>Example</th></tr>
                </thead>
                <tbody>
                    <tr><td>&lt;h1&gt; to &lt;h6&gt;</td><td>Headings</td><td>Page titles, section headers</td></tr>
                    <tr><td>&lt;p&gt;</td><td>Paragraph</td><td>Body text content</td></tr>
                    <tr><td>&lt;a&gt;</td><td>Link</td><td>Navigation, references</td></tr>
                    <tr><td>&lt;img&gt;</td><td>Image</td><td>Photos, diagrams</td></tr>
                    <tr><td>&lt;div&gt;</td><td>Division/Container</td><td>Grouping elements</td></tr>
                    <tr><td>&lt;ul&gt;/&lt;ol&gt;</td><td>Lists</td><td>Bullet points, numbered steps</td></tr>
                </tbody>
            </table>

            <p>HTML is the foundation of everything on the web. In the next lesson, we'll add
            style with CSS to make our pages beautiful!</p>
            ''',
            1, 12
        ),
    ]

    for course_id, title, content, order_idx, duration in web_lessons:
        cursor.execute(
            "INSERT INTO lessons (course_id, title, content, order_index, duration_minutes) VALUES (?, ?, ?, ?, ?)",
            (course_id, title, content, order_idx, duration)
        )

    # --- CREATE LESSONS FOR COURSE 3 (Data Structures) ---
    ds_lessons = [
        (
            3,
            'Arrays: Your First Data Structure',
            '''
            <h2>Arrays: Your First Data Structure</h2>

            <p>An <strong>array</strong> is the simplest and most fundamental data structure in programming.
            It's a collection of elements stored in contiguous (side-by-side) memory locations.</p>

            <h3>Real-World Analogy</h3>
            <p>Think of an array like a row of lockers in a school hallway:</p>
            <ul>
                <li>Each locker has a <strong>number</strong> (index) — starting from 0</li>
                <li>Each locker holds exactly <strong>one item</strong> (element)</li>
                <li>You can go directly to any locker if you know its number (<strong>random access</strong>)</li>
                <li>All lockers are the <strong>same size</strong> (same data type)</li>
            </ul>

            <div class="info-box">
                <h4>Array in Memory</h4>
                <p><code>[42] [17] [93] [5] [68]</code></p>
                <p>Index: &nbsp; 0 &nbsp;&nbsp; 1 &nbsp;&nbsp; 2 &nbsp; 3 &nbsp;&nbsp; 4</p>
            </div>

            <h3>Array Operations & Time Complexity</h3>
            <table class="content-table">
                <thead>
                    <tr><th>Operation</th><th>Time Complexity</th><th>Why?</th></tr>
                </thead>
                <tbody>
                    <tr><td>Access by index</td><td>O(1)</td><td>Direct jump to memory location</td></tr>
                    <tr><td>Search</td><td>O(n)</td><td>May need to check every element</td></tr>
                    <tr><td>Insert at end</td><td>O(1)</td><td>Just add after last element</td></tr>
                    <tr><td>Insert at beginning</td><td>O(n)</td><td>Must shift all elements right</td></tr>
                    <tr><td>Delete</td><td>O(n)</td><td>Must shift elements to fill gap</td></tr>
                </tbody>
            </table>

            <h3>When to Use Arrays</h3>
            <ul>
                <li>✅ When you need fast access by index</li>
                <li>✅ When the size is known in advance</li>
                <li>✅ When you need to iterate through all elements</li>
                <li>❌ When you need frequent insertions/deletions in the middle</li>
                <li>❌ When the size changes dramatically over time</li>
            </ul>
            ''',
            1, 15
        ),
    ]

    for course_id, title, content, order_idx, duration in ds_lessons:
        cursor.execute(
            "INSERT INTO lessons (course_id, title, content, order_index, duration_minutes) VALUES (?, ?, ?, ?, ?)",
            (course_id, title, content, order_idx, duration)
        )

    conn.commit()
    conn.close()
    print("[OK] Sample data seeded successfully!")
