/**
 * adaptation-engine.js — Dynamic Content Adaptation Engine
 *
 * === WHAT DOES THIS FILE DO? ===
 * When the ML model detects that a learner is drifting or disengaged,
 * this engine ADAPTS the learning experience. It can:
 *
 *   1. SHOW A QUIZ — Pop up a quick question to re-engage them
 *   2. CHUNK CONTENT — Break long sections into smaller pieces
 *   3. SHOW A SUMMARY — Display a condensed version of the content
 *   4. SHOW A BREAK PROMPT — Suggest taking a short break
 *   5. SHOW MICRO-ACTIVITY — Interactive exercise to regain focus
 *
 * === HOW DOES IT DECIDE WHICH INTERVENTION? ===
 * The engine uses a priority system:
 *   - First time drifting → Show a quiz (mild intervention)
 *   - Still drifting → Show a summary (moderate intervention)
 *   - Disengaged → Show break prompt or micro-activity (strong intervention)
 *   - Cooldown period prevents intervention spam (min 30 seconds between)
 *
 * === THIS IS THE KEY DIFFERENTIATOR ===
 * This is what makes NeuroLearn different from a regular learning platform.
 * Regular platforms show the same content regardless of engagement.
 * NeuroLearn dynamically adapts to keep learners engaged.
 */

class AdaptationEngine {
    constructor(tracker) {
        // Reference to the behavior tracker (to get attention state)
        this.tracker = tracker;

        // ─── Intervention Configuration ───
        this.cooldownMs = 30000;         // Minimum 30 seconds between interventions
        this.lastInterventionTime = 0;   // Timestamp of last intervention
        this.interventionCount = 0;      // How many interventions so far
        this.interventionHistory = [];   // Record of all interventions

        // ─── Quiz Bank ───
        // Pre-defined quiz questions related to learning content
        this.quizBank = [
            {
                question: "Which type of machine learning uses labeled examples to learn?",
                options: ["Supervised Learning", "Unsupervised Learning", "Reinforcement Learning"],
                correct: 0,
                hint: "Think about which approach uses a 'teacher' providing correct answers."
            },
            {
                question: "What is overfitting in machine learning?",
                options: [
                    "When the model is too simple",
                    "When the model memorizes training data but fails on new data",
                    "When the model trains too quickly"
                ],
                correct: 1,
                hint: "It's like a student who memorizes answers rather than understanding concepts."
            },
            {
                question: "What does a neural network's hidden layer do?",
                options: [
                    "Receives raw input data",
                    "Produces the final output",
                    "Transforms data through mathematical operations"
                ],
                correct: 2,
                hint: "It's where the 'magic' of learning patterns happens."
            },
            {
                question: "What is the purpose of an activation function?",
                options: [
                    "To speed up training",
                    "To add non-linearity to the network",
                    "To reduce the dataset size"
                ],
                correct: 1,
                hint: "Without it, a neural network would just be a linear function."
            },
            {
                question: "What technique trains neural networks by propagating errors backward?",
                options: ["Forward propagation", "Backpropagation", "Side propagation"],
                correct: 1,
                hint: "The name literally describes the direction of error flow."
            }
        ];
        this.usedQuizIndices = [];

        // ─── Micro-Activities ───
        this.microActivities = [
            {
                type: 'reflection',
                title: 'Quick Reflection',
                prompt: 'In your own words, summarize the key concept from the last paragraph you read.',
                duration: 30
            },
            {
                type: 'connection',
                title: 'Make a Connection',
                prompt: 'Think of a real-world example of the concept being discussed. How does it apply?',
                duration: 20
            },
            {
                type: 'predict',
                title: 'Predict What\'s Next',
                prompt: 'Based on what you\'ve read so far, what do you think the next section will cover?',
                duration: 15
            }
        ];

        // Start monitoring attention state
        this.startMonitoring();
    }

    /**
     * Start monitoring the attention state and trigger interventions.
     *
     * Every 5 seconds, we check the current attention state.
     * If the learner is drifting or disengaged AND enough time has
     * passed since the last intervention, we trigger one.
     */
    startMonitoring() {
        this.monitorInterval = setInterval(() => {
            this.checkAndIntervene();
        }, 5000);
    }

    /**
     * Check attention state and decide whether to intervene.
     */
    checkAndIntervene() {
        const state = this.tracker.attentionState;
        const now = Date.now();

        // Don't intervene if still in cooldown period
        if (now - this.lastInterventionTime < this.cooldownMs) return;

        // Don't intervene if state is unknown or engaged
        if (state === 'unknown' || state === 'engaged') return;

        // Choose intervention based on state and history
        if (state === 'drifting') {
            // Mild intervention: quiz or summary
            if (this.interventionCount % 2 === 0) {
                this.showQuiz();
            } else {
                this.showContentSummary();
            }
        } else if (state === 'disengaged') {
            // Strong intervention: break prompt or micro-activity
            if (this.interventionCount % 3 === 0) {
                this.showBreakPrompt();
            } else if (this.interventionCount % 3 === 1) {
                this.showMicroActivity();
            } else {
                this.showQuiz();
            }
        }
    }

    // ═══════════════════════════════════════════════════════════
    //  INTERVENTION: POP QUIZ
    // ═══════════════════════════════════════════════════════════

    /**
     * Show an interactive quiz to re-engage the learner.
     *
     * Quizzes work because they force ACTIVE recall — the learner
     * has to think about what they just read instead of passively
     * scrolling. This is one of the most effective learning techniques.
     */
    showQuiz() {
        // Pick a random unused quiz
        const availableIndices = [];
        for (let i = 0; i < this.quizBank.length; i++) {
            if (!this.usedQuizIndices.includes(i)) availableIndices.push(i);
        }

        if (availableIndices.length === 0) {
            this.usedQuizIndices = []; // Reset if all used
            return this.showContentSummary(); // Fallback
        }

        const quizIdx = availableIndices[Math.floor(Math.random() * availableIndices.length)];
        this.usedQuizIndices.push(quizIdx);
        const quiz = this.quizBank[quizIdx];

        const overlay = this.createOverlay('quiz-intervention');

        overlay.innerHTML = `
            <div class="intervention-card quiz-card">
                <div class="intervention-header">
                    <span class="intervention-icon">&#x2753;</span>
                    <h3>Quick Check</h3>
                    <p class="intervention-subtitle">Let's see if you're following along!</p>
                </div>
                <div class="intervention-body">
                    <p class="quiz-question">${quiz.question}</p>
                    <div class="quiz-options">
                        ${quiz.options.map((opt, i) => `
                            <button class="quiz-option" data-index="${i}" id="quiz-opt-${i}">
                                <span class="option-letter">${String.fromCharCode(65 + i)}</span>
                                <span class="option-text">${opt}</span>
                            </button>
                        `).join('')}
                    </div>
                    <div class="quiz-hint" id="quiz-hint" style="display: none;">
                        <p><strong>Hint:</strong> ${quiz.hint}</p>
                    </div>
                    <div class="quiz-result" id="quiz-result" style="display: none;"></div>
                </div>
                <div class="intervention-footer">
                    <button class="btn btn-secondary" id="quiz-hint-btn">Show Hint</button>
                    <button class="btn btn-secondary" id="quiz-skip-btn">Skip</button>
                </div>
            </div>
        `;

        document.body.appendChild(overlay);
        this.recordIntervention('quiz', quiz.question);

        // Add event listeners to options
        const options = overlay.querySelectorAll('.quiz-option');
        options.forEach(btn => {
            btn.addEventListener('click', () => {
                const selectedIdx = parseInt(btn.dataset.index);
                const isCorrect = selectedIdx === quiz.correct;
                this.handleQuizAnswer(overlay, options, btn, isCorrect, quiz.correct);
            });
        });

        // Hint button
        const hintBtn = document.getElementById('quiz-hint-btn');
        if (hintBtn) {
            hintBtn.addEventListener('click', () => {
                document.getElementById('quiz-hint').style.display = 'block';
                hintBtn.style.display = 'none';
            });
        }

        // Skip button
        const skipBtn = document.getElementById('quiz-skip-btn');
        if (skipBtn) {
            skipBtn.addEventListener('click', () => {
                this.closeOverlay(overlay);
            });
        }
    }

    handleQuizAnswer(overlay, allOptions, selectedBtn, isCorrect, correctIdx) {
        // Disable all options
        allOptions.forEach(btn => {
            btn.style.pointerEvents = 'none';
            if (parseInt(btn.dataset.index) === correctIdx) {
                btn.classList.add('quiz-correct');
            }
        });

        if (!isCorrect) {
            selectedBtn.classList.add('quiz-wrong');
        }

        const resultDiv = document.getElementById('quiz-result');
        if (resultDiv) {
            resultDiv.style.display = 'block';
            resultDiv.innerHTML = isCorrect
                ? '<p class="result-correct">Correct! Great job staying focused! &#x1F389;</p>'
                : '<p class="result-wrong">Not quite, but that\'s okay! The correct answer is highlighted. &#x1F4AA;</p>';
        }

        // Auto-close after 3 seconds
        setTimeout(() => this.closeOverlay(overlay), 3000);
    }

    // ═══════════════════════════════════════════════════════════
    //  INTERVENTION: CONTENT SUMMARY
    // ═══════════════════════════════════════════════════════════

    showContentSummary() {
        const lessonContent = document.getElementById('lesson-content');
        if (!lessonContent) return;

        // Get visible text and create a simple summary
        const paragraphs = lessonContent.querySelectorAll('p');
        const visibleText = [];
        paragraphs.forEach(p => {
            const rect = p.getBoundingClientRect();
            // Get paragraphs near the current viewport
            if (rect.top < window.innerHeight + 500 && rect.bottom > -500) {
                visibleText.push(p.textContent.trim());
            }
        });

        // Create a simple summary (first sentence of each nearby paragraph)
        const summaryPoints = visibleText
            .filter(t => t.length > 50)
            .slice(0, 3)
            .map(t => {
                const firstSentence = t.split(/[.!?]/)[0];
                return firstSentence.length > 120 ? firstSentence.substring(0, 120) + '...' : firstSentence + '.';
            });

        if (summaryPoints.length === 0) return this.showMicroActivity();

        const overlay = this.createOverlay('summary-intervention');

        overlay.innerHTML = `
            <div class="intervention-card summary-card">
                <div class="intervention-header">
                    <span class="intervention-icon">&#x1F4DD;</span>
                    <h3>Quick Summary</h3>
                    <p class="intervention-subtitle">Here's a recap of the key points so far:</p>
                </div>
                <div class="intervention-body">
                    <ul class="summary-points">
                        ${summaryPoints.map(p => `<li>${p}</li>`).join('')}
                    </ul>
                </div>
                <div class="intervention-footer">
                    <button class="btn btn-primary" id="summary-continue-btn">Got it, continue!</button>
                </div>
            </div>
        `;

        document.body.appendChild(overlay);
        this.recordIntervention('summary', summaryPoints.join(' | '));

        document.getElementById('summary-continue-btn').addEventListener('click', () => {
            this.closeOverlay(overlay);
        });
    }

    // ═══════════════════════════════════════════════════════════
    //  INTERVENTION: BREAK PROMPT
    // ═══════════════════════════════════════════════════════════

    showBreakPrompt() {
        const elapsed = Math.round((Date.now() - this.tracker.startTime) / 60000);

        const overlay = this.createOverlay('break-intervention');

        overlay.innerHTML = `
            <div class="intervention-card break-card">
                <div class="intervention-header">
                    <span class="intervention-icon">&#x2615;</span>
                    <h3>Time for a Quick Break?</h3>
                    <p class="intervention-subtitle">You've been studying for ${elapsed} minutes.</p>
                </div>
                <div class="intervention-body">
                    <p>Research shows that taking short breaks every 25-30 minutes
                    improves focus and retention. Try one of these:</p>
                    <div class="break-suggestions">
                        <div class="break-option">
                            <span class="break-emoji">&#x1F6B6;</span>
                            <span>Stand up and stretch for 30 seconds</span>
                        </div>
                        <div class="break-option">
                            <span class="break-emoji">&#x1F4A7;</span>
                            <span>Take a sip of water</span>
                        </div>
                        <div class="break-option">
                            <span class="break-emoji">&#x1F441;</span>
                            <span>Look at something 20 feet away for 20 seconds</span>
                        </div>
                    </div>
                </div>
                <div class="intervention-footer">
                    <button class="btn btn-primary" id="break-continue-btn">I'm refreshed, let's continue!</button>
                    <button class="btn btn-secondary" id="break-skip-btn">Skip</button>
                </div>
            </div>
        `;

        document.body.appendChild(overlay);
        this.recordIntervention('break_prompt', `After ${elapsed} minutes`);

        document.getElementById('break-continue-btn').addEventListener('click', () => {
            this.closeOverlay(overlay);
        });
        document.getElementById('break-skip-btn').addEventListener('click', () => {
            this.closeOverlay(overlay);
        });
    }

    // ═══════════════════════════════════════════════════════════
    //  INTERVENTION: MICRO-ACTIVITY
    // ═══════════════════════════════════════════════════════════

    showMicroActivity() {
        const activity = this.microActivities[
            Math.floor(Math.random() * this.microActivities.length)
        ];

        const overlay = this.createOverlay('activity-intervention');

        overlay.innerHTML = `
            <div class="intervention-card activity-card">
                <div class="intervention-header">
                    <span class="intervention-icon">&#x1F3AF;</span>
                    <h3>${activity.title}</h3>
                    <p class="intervention-subtitle">Take ${activity.duration} seconds for this exercise</p>
                </div>
                <div class="intervention-body">
                    <p class="activity-prompt">${activity.prompt}</p>
                    <textarea class="activity-textarea" id="activity-response"
                              placeholder="Type your thoughts here (optional)..."
                              rows="3"></textarea>
                </div>
                <div class="intervention-footer">
                    <button class="btn btn-primary" id="activity-done-btn">Done!</button>
                    <button class="btn btn-secondary" id="activity-skip-btn">Skip</button>
                </div>
            </div>
        `;

        document.body.appendChild(overlay);
        this.recordIntervention('micro_activity', activity.title);

        document.getElementById('activity-done-btn').addEventListener('click', () => {
            this.closeOverlay(overlay);
        });
        document.getElementById('activity-skip-btn').addEventListener('click', () => {
            this.closeOverlay(overlay);
        });
    }

    // ═══════════════════════════════════════════════════════════
    //  UTILITY FUNCTIONS
    // ═══════════════════════════════════════════════════════════

    createOverlay(className) {
        const overlay = document.createElement('div');
        overlay.className = `intervention-overlay ${className}`;
        overlay.id = 'active-intervention';
        return overlay;
    }

    closeOverlay(overlay) {
        overlay.classList.add('intervention-closing');
        setTimeout(() => {
            if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
        }, 300);
    }

    recordIntervention(type, details) {
        this.interventionCount++;
        this.lastInterventionTime = Date.now();
        this.interventionHistory.push({
            type: type,
            details: details,
            timestamp: new Date().toISOString(),
            attentionState: this.tracker.attentionState,
        });
        console.log(`[Adaptation] Intervention #${this.interventionCount}: ${type}`);
    }

    destroy() {
        clearInterval(this.monitorInterval);
    }
}
