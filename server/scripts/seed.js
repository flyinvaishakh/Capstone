import bcrypt from 'bcryptjs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import dotenv from 'dotenv';
import { connectDB } from '../config/db.js';
import Learner from '../models/Learner.js';
import Course from '../models/Course.js';
import Lesson from '../models/Lesson.js';
import Session from '../models/Session.js';
import Interaction from '../models/Interaction.js';
import QuizResult from '../models/QuizResult.js';
import Intervention from '../models/Intervention.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SEED_COURSES = [
  {
    title: 'Introduction to Machine Learning',
    slug: 'intro-machine-learning',
    description:
      'Learn the fundamentals of machine learning, from basic concepts to building your first model. Covers supervised learning, neural networks, and practical applications.',
    thumbnail: '🤖',
    category: 'Artificial Intelligence',
    difficulty: 'Beginner',
    lessons: [
      {
        title: 'What is Machine Learning?',
        orderIndex: 1,
        durationMinutes: 15,
        content: `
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

          <h2>The Three Types of Machine Learning</h2>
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

          <h2>Key Terminology & Workflow</h2>
          <table class="content-table">
              <thead>
                  <tr><th>Term</th><th>Definition</th><th>Example</th></tr>
              </thead>
              <tbody>
                  <tr><td><strong>Model</strong></td><td>The mathematical function that makes predictions</td><td>A spam classifier</td></tr>
                  <tr><td><strong>Training</strong></td><td>The process of teaching the model using data</td><td>Feeding 10,000 emails to the model</td></tr>
                  <tr><td><strong>Features</strong></td><td>Input variables the model uses to make predictions</td><td>Word count, sender, time of day</td></tr>
                  <tr><td><strong>Labels</strong></td><td>The correct answers used during training</td><td>"spam" or "not spam"</td></tr>
                  <tr><td><strong>Prediction</strong></td><td>The model's output for new, unseen data</td><td>"This email is 95% likely spam"</td></tr>
              </tbody>
          </table>
          <h3>How Does a Machine Learn?</h3>
          <ol>
              <li><strong>Collect Data:</strong> Gather examples relevant to the problem</li>
              <li><strong>Prepare Data:</strong> Clean and organize the data into a usable format</li>
              <li><strong>Choose a Model:</strong> Select an appropriate algorithm for the task</li>
              <li><strong>Train the Model:</strong> Feed the data to the model and let it learn patterns</li>
              <li><strong>Evaluate:</strong> Test the model on new data it hasn't seen before</li>
              <li><strong>Improve:</strong> Adjust and retrain until performance is satisfactory</li>
          </ol>
        `,
        quizzes: [
          {
            question: 'Which type of machine learning uses labeled examples to learn?',
            options: ['Supervised Learning', 'Unsupervised Learning', 'Reinforcement Learning'],
            correct: 0,
            hint: "Think about which approach uses a 'teacher' providing correct answers.",
          },
          {
            question: 'What are "features" in a machine learning dataset?',
            options: [
              'The final output predictions',
              'Input variables the model uses to make predictions',
              'Only the missing values in a table',
            ],
            correct: 1,
            hint: 'For an email filter, word count and sender are examples of these.',
          },
        ],
      },
      {
        title: 'Supervised Learning Deep Dive',
        orderIndex: 2,
        durationMinutes: 20,
        content: `
          <h2>Supervised Learning Deep Dive</h2>
          <p>Supervised learning is the most common type of machine learning. The word "supervised" comes
          from the idea that we're <strong>supervising</strong> the learning process by providing correct
          answers (labels) for the training data.</p>

          <h3>Classification vs Regression</h3>
          <div class="info-box">
              <h4>Classification</h4>
              <p>Predicting a <strong>category</strong> or class. The output is one of a finite set of options.</p>
              <ul>
                  <li>Is this email spam or not spam? (2 classes)</li>
                  <li>What digit is in this image? (10 classes: 0-9)</li>
                  <li>Is a learner engaged, drifting, or disengaged? (3 classes)</li>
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

          <h2>How Training Works: The Learning Loop</h2>
          <ol>
              <li><strong>Make a Prediction:</strong> The model takes input features and produces an output</li>
              <li><strong>Calculate Error:</strong> Compare the prediction to the correct answer</li>
              <li><strong>Adjust Weights:</strong> The model tweaks its internal parameters to reduce the error</li>
              <li><strong>Repeat:</strong> Go through the data again and again until error is minimized</li>
          </ol>
          <p>This cycle is called the <strong>training loop</strong>, and each complete pass through the
          data is called an <strong>epoch</strong>.</p>

          <h2>Common Algorithms & Tradeoffs</h2>
          <table class="content-table">
              <thead>
                  <tr><th>Algorithm</th><th>Type</th><th>Best For</th><th>Complexity</th></tr>
              </thead>
              <tbody>
                  <tr><td>Linear Regression</td><td>Regression</td><td>Simple numeric predictions</td><td>Low</td></tr>
                  <tr><td>Logistic Regression</td><td>Classification</td><td>Binary yes/no decisions</td><td>Low</td></tr>
                  <tr><td>Decision Tree</td><td>Both</td><td>Interpretable decisions</td><td>Medium</td></tr>
                  <tr><td>Random Forest</td><td>Both</td><td>Robust ensemble predictions</td><td>Medium</td></tr>
                  <tr><td>Gradient Boosting</td><td>Both</td><td>High-accuracy tabular patterns</td><td>High</td></tr>
              </tbody>
          </table>

          <h3>Overfitting vs Underfitting</h3>
          <ul>
              <li><strong>Overfitting:</strong> The model memorizes the training data too well and fails on new data.</li>
              <li><strong>Underfitting:</strong> The model is too simple to capture underlying patterns.</li>
          </ul>
          <p>Balancing these two extremes is known as the <strong>bias-variance tradeoff</strong>.</p>
        `,
        quizzes: [
          {
            question: 'What is overfitting in machine learning?',
            options: [
              'When the model is too simple',
              'When the model memorizes training data but fails on new data',
              'When the model trains too quickly',
            ],
            correct: 1,
            hint: "It's like a student who memorizes answers rather than understanding concepts.",
          },
          {
            question: 'Predicting a continuous numeric house price is an example of:',
            options: ['Classification', 'Clustering', 'Regression'],
            correct: 2,
            hint: 'Categories use classification; continuous numbers use this.',
          },
        ],
      },
      {
        title: 'Neural Networks Explained',
        orderIndex: 3,
        durationMinutes: 25,
        content: `
          <h2>Neural Networks Explained</h2>
          <p>Neural networks are computing systems inspired by the <strong>biological neural networks</strong>
          in the human brain. They are the foundation of deep learning and power technologies like
          large language models, image recognition, and autonomous vehicles.</p>

          <h3>Structure of a Neural Network</h3>
          <div class="info-box">
              <h4>Input Layer</h4>
              <p>Receives the raw data. Each node represents one feature of the input.</p>
          </div>
          <div class="info-box">
              <h4>Hidden Layers</h4>
              <p>Where the magic happens. These layers transform the input through weighted sums and non-linear activations.</p>
          </div>
          <div class="info-box">
              <h4>Output Layer</h4>
              <p>Produces the final prediction or class probability distribution.</p>
          </div>

          <h2>How Neurons Work & Backpropagation</h2>
          <ol>
              <li><strong>Weighted Sum:</strong> Multiply each input by a learned weight and sum them up</li>
              <li><strong>Add Bias:</strong> Add a bias term to shift the activation threshold</li>
              <li><strong>Activation Function:</strong> Apply a non-linear function (ReLU, Sigmoid, Softmax)</li>
          </ol>
          <p><code>output = activation(w₁x₁ + w₂x₂ + ... + wₙxₙ + bias)</code></p>

          <h3>Training with Backpropagation</h3>
          <ol>
              <li><strong>Forward Pass:</strong> Data flows from input to output, producing a prediction</li>
              <li><strong>Calculate Loss:</strong> Measure how wrong the prediction was</li>
              <li><strong>Backward Pass:</strong> Compute error gradients for every weight using the chain rule</li>
              <li><strong>Update Weights:</strong> Step opposite the gradient via gradient descent</li>
          </ol>

          <h2>Types of Neural Networks</h2>
          <table class="content-table">
              <thead>
                  <tr><th>Type</th><th>Best For</th><th>Example Use</th></tr>
              </thead>
              <tbody>
                  <tr><td>Feedforward (Dense)</td><td>Tabular data</td><td>Predicting house prices</td></tr>
                  <tr><td>Convolutional (CNN)</td><td>Images</td><td>Face recognition</td></tr>
                  <tr><td>Recurrent (RNN/LSTM)</td><td>Sequential data</td><td>Time-series & audio</td></tr>
                  <tr><td>Transformer</td><td>Text & Multimodal</td><td>Modern LLMs & translation</td></tr>
              </tbody>
          </table>
        `,
        quizzes: [
          {
            question: "What does a neural network's hidden layer do?",
            options: [
              'Receives raw input data',
              'Produces the final output',
              'Transforms data through mathematical operations',
            ],
            correct: 2,
            hint: 'It sits between the input and output layers to learn abstract patterns.',
          },
          {
            question: 'What is the purpose of an activation function?',
            options: [
              'To speed up disk I/O',
              'To add non-linearity to the network',
              'To reduce the dataset size',
            ],
            correct: 1,
            hint: 'Without it, stacked layers would collapse into a single linear equation.',
          },
          {
            question: 'What technique trains neural networks by propagating errors backward?',
            options: ['Forward propagation', 'Backpropagation', 'Random projection'],
            correct: 1,
            hint: 'The name literally describes the backward gradient flow.',
          },
        ],
      },
    ],
  },
  {
    title: 'Web Development Fundamentals',
    slug: 'web-dev-fundamentals',
    description:
      'Master HTML, CSS, JavaScript, and modern full-stack patterns from scratch. Build responsive websites and understand how the modern web works.',
    thumbnail: '🌐',
    category: 'Web Engineering',
    difficulty: 'Beginner',
    lessons: [
      {
        title: 'HTML: The Building Blocks',
        orderIndex: 1,
        durationMinutes: 12,
        content: `
          <h2>HTML: The Building Blocks of the Web</h2>
          <p>HTML (HyperText Markup Language) is the standard language for creating web pages.
          Every website you visit — Google, YouTube, Wikipedia — relies on HTML to structure content.</p>

          <div class="info-box">
              <h4>The Building Analogy</h4>
              <p><strong>HTML</strong> = The structure (walls, rooms, floors)<br>
              <strong>CSS</strong> = The decoration (paint, layout, lighting)<br>
              <strong>JavaScript</strong> = The interactivity (buttons, API calls, dynamic state)</p>
          </div>

          <h2>Basic HTML Structure</h2>
          <pre><code>&lt;!DOCTYPE html&gt;
&lt;html lang="en"&gt;
  &lt;head&gt;
    &lt;title&gt;My Page Title&lt;/title&gt;
  &lt;/head&gt;
  &lt;body&gt;
    &lt;h1&gt;Hello, World!&lt;/h1&gt;
    &lt;p&gt;This is my first web page.&lt;/p&gt;
  &lt;/body&gt;
&lt;/html&gt;</code></pre>

          <h2>Essential Semantic Tags</h2>
          <table class="content-table">
              <thead>
                  <tr><th>Tag</th><th>Purpose</th><th>Example</th></tr>
              </thead>
              <tbody>
                  <tr><td>&lt;header&gt; / &lt;nav&gt;</td><td>Navigation & branding</td><td>Top site menu</td></tr>
                  <tr><td>&lt;main&gt; / &lt;article&gt;</td><td>Primary document content</td><td>Lesson reading view</td></tr>
                  <tr><td>&lt;h1&gt; to &lt;h6&gt;</td><td>Document hierarchy</td><td>Titles & section headers</td></tr>
                  <tr><td>&lt;a&gt; &amp; &lt;button&gt;</td><td>Links & actions</td><td>Navigation vs interactive triggers</td></tr>
              </tbody>
          </table>
        `,
        quizzes: [
          {
            question: 'What is the primary role of HTML on a web page?',
            options: [
              'Defining structure and semantic content',
              'Styling colors and animations',
              'Managing MongoDB database queries',
            ],
            correct: 0,
            hint: 'Think of HTML as the skeleton or walls of a building.',
          },
        ],
      },
      {
        title: 'CSS Layout: Flexbox & Grid',
        orderIndex: 2,
        durationMinutes: 16,
        content: `
          <h2>CSS Layout: Flexbox & Grid</h2>
          <p>Modern CSS gives us two powerhouse layout models: <strong>Flexbox</strong> for one-dimensional
          rows or columns, and <strong>CSS Grid</strong> for two-dimensional page structures.</p>

          <div class="info-box">
              <h4>When to Choose Flexbox vs Grid</h4>
              <p>Use <strong>Flexbox</strong> for navbars, button groups, and aligning items along a single axis.
              Use <strong>Grid</strong> for card catalogs, dashboards, and full-page layouts.</p>
          </div>

          <h2>Responsive Design with Media Queries & Variables</h2>
          <p>CSS Custom Properties (<code>--accent-primary</code>) let you maintain consistent design tokens
          across themes, while <code>minmax()</code> in CSS Grid adapts columns automatically without excessive breakpoints.</p>
          <pre><code>.courses-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
  gap: 1.5rem;
}</code></pre>
        `,
        quizzes: [
          {
            question: 'Which CSS layout system is designed for two-dimensional rows and columns?',
            options: ['Flexbox', 'CSS Grid', 'Float'],
            correct: 1,
            hint: 'It handles both horizontal and vertical tracks simultaneously.',
          },
        ],
      },
      {
        title: 'React & The MERN Architecture',
        orderIndex: 3,
        durationMinutes: 18,
        content: `
          <h2>React & The MERN Architecture</h2>
          <p>Instead of refreshing entire HTML templates from the server on every click, modern apps use
          <strong>React</strong> for reactive component UIs backed by a <strong>Node.js + Express + MongoDB</strong> API.</p>

          <h2>How MERN Pieces Fit Together</h2>
          <ul>
              <li><strong>MongoDB:</strong> Flexible JSON-like document storage via Mongoose schemas</li>
              <li><strong>Express.js:</strong> Fast REST API router, auth middleware, and ML inference endpoints</li>
              <li><strong>React:</strong> Declarative UI components, custom hooks (like <code>useBehaviorTracker</code>), and client routing</li>
              <li><strong>Node.js:</strong> Event-driven JavaScript runtime powering the backend server</li>
          </ul>
          <p>Because both frontend and backend use JavaScript, models, validation shapes, and developer workflows stay cohesive end-to-end.</p>
        `,
        quizzes: [
          {
            question: 'What does the "E" in the MERN stack stand for?',
            options: ['Electron', 'Express.js', 'Elixir'],
            correct: 1,
            hint: 'It is the Node.js web framework handling API routes and middleware.',
          },
        ],
      },
    ],
  },
  {
    title: 'Data Structures & Algorithms',
    slug: 'data-structures-algorithms',
    description:
      'Understand arrays, linked lists, trees, graphs, sorting, and searching algorithms. Essential for coding interviews and efficient software engineering.',
    thumbnail: '🧮',
    category: 'Computer Science',
    difficulty: 'Intermediate',
    lessons: [
      {
        title: 'Arrays: Your First Data Structure',
        orderIndex: 1,
        durationMinutes: 15,
        content: `
          <h2>Arrays: Your First Data Structure</h2>
          <p>An <strong>array</strong> is the simplest and most fundamental data structure in programming.
          It's a collection of elements stored in contiguous (side-by-side) memory locations.</p>

          <h3>Real-World Analogy</h3>
          <ul>
              <li>Each locker has a <strong>number</strong> (index) — starting from 0</li>
              <li>Each locker holds <strong>one item</strong> (element)</li>
              <li>You can jump directly to any locker if you know its number (<strong>O(1) random access</strong>)</li>
          </ul>

          <div class="info-box">
              <h4>Array in Memory</h4>
              <p><code>[42] [17] [93] [5] [68]</code></p>
              <p>Index: &nbsp; 0 &nbsp;&nbsp; 1 &nbsp;&nbsp; 2 &nbsp; 3 &nbsp;&nbsp; 4</p>
          </div>

          <h2>Array Operations & Time Complexity</h2>
          <table class="content-table">
              <thead>
                  <tr><th>Operation</th><th>Time Complexity</th><th>Why?</th></tr>
              </thead>
              <tbody>
                  <tr><td>Access by index</td><td>O(1)</td><td>Direct arithmetic jump to memory offset</td></tr>
                  <tr><td>Linear Search</td><td>O(n)</td><td>May need to check every element</td></tr>
                  <tr><td>Insert at end</td><td>O(1)</td><td>Append after last element (amortized)</td></tr>
                  <tr><td>Insert at beginning</td><td>O(n)</td><td>Must shift all elements right</td></tr>
                  <tr><td>Delete from middle</td><td>O(n)</td><td>Must shift elements to close the gap</td></tr>
              </tbody>
          </table>
        `,
        quizzes: [
          {
            question: 'What is the time complexity of accessing an array element by its index?',
            options: ['O(1)', 'O(log n)', 'O(n)'],
            correct: 0,
            hint: 'Contiguous memory allows direct offset calculation in constant time.',
          },
        ],
      },
      {
        title: 'Trees & Decision Forests',
        orderIndex: 2,
        durationMinutes: 20,
        content: `
          <h2>Trees & Decision Forests</h2>
          <p>A <strong>tree</strong> is a hierarchical data structure made of nodes connected by edges, starting from a single <strong>root</strong> node down to <strong>leaf</strong> nodes.</p>

          <div class="info-box">
              <h4>Trees in NeuroLearn's ML Engine!</h4>
              <p>NeuroLearn's attention detector actually runs <strong>100 Random Forest trees</strong> and <strong>240 Gradient Boosted trees</strong>!
              Each internal node tests a feature threshold (like <code>idle_time_ratio &lt;= 0.21</code>) and branches left or right down to a leaf prediction in <code>O(depth)</code> time.</p>
          </div>

          <h2>Binary Tree Traversals</h2>
          <ul>
              <li><strong>Pre-order (Root, Left, Right):</strong> Great for serializing tree structure</li>
              <li><strong>In-order (Left, Root, Right):</strong> Visits Binary Search Tree nodes in sorted order</li>
              <li><strong>Breadth-First Search (BFS):</strong> Explores level by level using a Queue</li>
          </ul>
        `,
        quizzes: [
          {
            question: 'In a Random Forest classifier, what does traversing from root to leaf require?',
            options: [
              'Comparing every training example',
              'Evaluating feature thresholds at internal nodes down to a leaf',
              'Sorting the entire dataset on every prediction',
            ],
            correct: 1,
            hint: 'Each branch checks a single feature <= threshold.',
          },
        ],
      },
      {
        title: 'Hash Tables & Fast Lookups',
        orderIndex: 3,
        durationMinutes: 15,
        content: `
          <h2>Hash Tables & Fast Lookups</h2>
          <p>A <strong>hash table</strong> (JavaScript <code>Map</code>/<code>Object</code> or Python <code>dict</code>) maps keys to values using a hash function for average <strong>O(1)</strong> insertion and lookup.</p>

          <h3>Why Hash Functions Matter</h3>
          <p>Even NeuroLearn's A/B testing framework uses a deterministic hash of a learner's ID modulo 100 to consistently assign them to <code>control</code> or <code>treatment</code> without storing extra lookup tables!</p>
        `,
        quizzes: [
          {
            question: 'What is the average lookup time complexity of a well-sized hash table?',
            options: ['O(n²)', 'O(log n)', 'O(1)'],
            correct: 2,
            hint: 'The hash function computes the bucket index directly.',
          },
        ],
      },
    ],
  },
];

export async function ensureSeeded() {
  const existingCourses = await Course.countDocuments();
  if (existingCourses > 0) {
    return { seeded: false };
  }

  console.log('[SEED] Database empty — seeding NeuroLearn data...');

  const studentHash = await bcrypt.hash('demo1234', 10);
  const educatorHash = await bcrypt.hash('educator1234', 10);

  const demoStudent = await Learner.create({
    username: 'demo_student',
    email: 'demo@neurolearn.com',
    passwordHash: studentHash,
    role: 'student',
    abGroup: 'treatment',
    xp: 120,
    level: 2,
    focusStreak: 3,
    bestStreak: 6,
    consentGiven: true,
    consentAt: new Date(),
    isDemo: true,
  });

  const demoEducator = await Learner.create({
    username: 'demo_educator',
    email: 'educator@neurolearn.com',
    passwordHash: educatorHash,
    role: 'educator',
    abGroup: 'treatment',
    xp: 340,
    level: 4,
    focusStreak: 8,
    bestStreak: 12,
    consentGiven: true,
    consentAt: new Date(),
    isDemo: true,
  });

  const controlLearner = await Learner.create({
    username: 'alex_control',
    email: 'alex@neurolearn.com',
    passwordHash: studentHash,
    role: 'student',
    abGroup: 'control',
    xp: 65,
    level: 1,
    consentGiven: true,
    consentAt: new Date(),
  });

  const createdLessons = [];

  for (const cData of SEED_COURSES) {
    const course = await Course.create({
      title: cData.title,
      slug: cData.slug,
      description: cData.description,
      thumbnail: cData.thumbnail,
      category: cData.category,
      difficulty: cData.difficulty,
      createdBy: demoEducator._id,
    });

    for (const lData of cData.lessons) {
      const lesson = await Lesson.create({
        courseId: course._id,
        title: lData.title,
        content: lData.content.trim(),
        orderIndex: lData.orderIndex,
        durationMinutes: lData.durationMinutes,
        quizzes: lData.quizzes || [],
      });
      createdLessons.push(lesson);
    }
  }

  // Seed initial sample telemetry so Dashboard & A/B live cohorts show meaningful history immediately
  if (createdLessons.length >= 2) {
    const now = Date.now();
    const s1 = await Session.create({
      learnerId: demoStudent._id,
      lessonId: createdLessons[0]._id,
      abGroup: 'treatment',
      startedAt: new Date(now - 22 * 60000),
      endedAt: new Date(now - 4 * 60000),
      isActive: false,
      maxScrollDepth: 88,
      interactionCount: 92,
      lastAttentionState: 'engaged',
      attentionSnapshots: [
        { state: 'engaged', confidence: 0.91, probabilities: { engaged: 0.91, drifting: 0.07, disengaged: 0.02 }, timestamp: new Date(now - 18 * 60000) },
        { state: 'drifting', confidence: 0.74, probabilities: { engaged: 0.18, drifting: 0.74, disengaged: 0.08 }, timestamp: new Date(now - 12 * 60000) },
        { state: 'engaged', confidence: 0.94, probabilities: { engaged: 0.94, drifting: 0.05, disengaged: 0.01 }, timestamp: new Date(now - 6 * 60000) },
      ],
    });

    const s2 = await Session.create({
      learnerId: controlLearner._id,
      lessonId: createdLessons[1]._id,
      abGroup: 'control',
      startedAt: new Date(now - 40 * 60000),
      endedAt: new Date(now - 29 * 60000),
      isActive: false,
      maxScrollDepth: 46,
      interactionCount: 38,
      lastAttentionState: 'drifting',
      attentionSnapshots: [
        { state: 'engaged', confidence: 0.82, probabilities: { engaged: 0.82, drifting: 0.14, disengaged: 0.04 }, timestamp: new Date(now - 38 * 60000) },
        { state: 'drifting', confidence: 0.79, probabilities: { engaged: 0.12, drifting: 0.79, disengaged: 0.09 }, timestamp: new Date(now - 31 * 60000) },
      ],
    });

    await Interaction.insertMany([
      { sessionId: s1._id, learnerId: demoStudent._id, eventType: 'mouse_move', eventData: { velocity: 0.14, totalDistance: 1200 }, timestamp: new Date(now - 18 * 60000) },
      { sessionId: s1._id, learnerId: demoStudent._id, eventType: 'scroll', eventData: { percent: 45, maxDepth: 45, speed: 0.05 }, timestamp: new Date(now - 15 * 60000) },
      { sessionId: s1._id, learnerId: demoStudent._id, eventType: 'click', eventData: { target: 'button' }, timestamp: new Date(now - 12 * 60000) },
      { sessionId: s1._id, learnerId: demoStudent._id, eventType: 'scroll', eventData: { percent: 88, maxDepth: 88, speed: 0.04 }, timestamp: new Date(now - 8 * 60000) },
      { sessionId: s2._id, learnerId: controlLearner._id, eventType: 'mouse_move', eventData: { velocity: 0.07, totalDistance: 410 }, timestamp: new Date(now - 36 * 60000) },
      { sessionId: s2._id, learnerId: controlLearner._id, eventType: 'focus_change', eventData: { isFocused: false }, timestamp: new Date(now - 34 * 60000) },
      { sessionId: s2._id, learnerId: controlLearner._id, eventType: 'idle_change', eventData: { isIdle: true, idleDuration: 12000 }, timestamp: new Date(now - 32 * 60000) },
    ]);

    await Intervention.insertMany([
      {
        sessionId: s1._id,
        learnerId: demoStudent._id,
        lessonId: createdLessons[0]._id,
        type: 'quiz',
        details: 'Which type of machine learning uses labeled examples to learn?',
        attentionStateBefore: 'drifting',
        attentionStateAfter: 'engaged',
        outcome: 'completed',
      },
      {
        sessionId: s1._id,
        learnerId: demoStudent._id,
        lessonId: createdLessons[0]._id,
        type: 'summary',
        details: 'Recapped Supervised vs Unsupervised Learning',
        attentionStateBefore: 'drifting',
        attentionStateAfter: 'engaged',
        outcome: 'completed',
      },
    ]);

    await QuizResult.insertMany([
      {
        sessionId: s1._id,
        learnerId: demoStudent._id,
        lessonId: createdLessons[0]._id,
        question: 'Which type of machine learning uses labeled examples to learn?',
        answer: 'Supervised Learning',
        correctAnswer: 'Supervised Learning',
        isCorrect: true,
        timeTaken: 6.4,
        triggeredBy: 'adaptation',
      },
      {
        sessionId: s2._id,
        learnerId: controlLearner._id,
        lessonId: createdLessons[1]._id,
        question: 'What is overfitting in machine learning?',
        answer: 'When the model is too simple',
        correctAnswer: 'When the model memorizes training data but fails on new data',
        isCorrect: false,
        timeTaken: 11.2,
        triggeredBy: 'manual',
      },
    ]);

    demoStudent.completedLessons.push(createdLessons[0]._id);
    await demoStudent.save();
  }

  console.log(`[OK] Seeded ${SEED_COURSES.length} courses and ${createdLessons.length} lessons`);
  return { seeded: true };
}

// Allow running directly via `node server/scripts/seed.js`
if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  dotenv.config({ path: path.resolve(__dirname, '..', '.env') });
  connectDB()
    .then(() => ensureSeeded())
    .then((res) => {
      console.log('Seed finished:', res);
      process.exit(0);
    })
    .catch((err) => {
      console.error('Seed failed:', err);
      process.exit(1);
    });
}
