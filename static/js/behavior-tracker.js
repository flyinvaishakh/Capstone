/**
 * behavior-tracker.js — Real-Time Learner Behavior Tracking System
 *
 * ═══════════════════════════════════════════════════════════════
 *  THIS IS THE CORE OF NEUROLEARN'S INTELLIGENCE SYSTEM
 * ═══════════════════════════════════════════════════════════════
 *
 * === WHAT DOES THIS FILE DO? ===
 * It watches everything the learner does on the lesson page:
 *   1. Mouse movements    — Where is the cursor? Is it moving or still?
 *   2. Scrolling behavior — How fast? How deep? Direction changes?
 *   3. Click patterns     — What are they clicking on?
 *   4. Reading time       — How long have they been on the page?
 *   5. Idle detection     — Have they stopped interacting?
 *   6. Tab focus          — Did they switch to another tab?
 *   7. Scroll depth       — How far down the page have they read?
 *
 * === WHY DO WE TRACK THIS? ===
 * These behaviors are SIGNALS that indicate whether a learner is:
 *   ✅ Engaged (steady reading, smooth scrolling, mouse following text)
 *   ⚠️ Distracted (erratic mouse, fast scrolling, tab switching)
 *   ❌ Disengaged (no mouse movement, no scrolling, idle for long periods)
 *
 * In Iteration 2, our ML model will analyze these signals to detect
 * attention drift. In Iteration 3, the system will adapt content accordingly.
 *
 * === HOW DOES IT WORK? ===
 * 1. We attach "event listeners" to the browser window
 * 2. When events happen (mouse move, scroll, etc.), we record them
 * 3. Events are stored in a temporary buffer (array)
 * 4. Every few seconds, we send the buffer to the server (API) in a batch
 * 5. The buffer is cleared, and we start collecting again
 *
 * === WHAT IS AN EVENT LISTENER? ===
 * An event listener is like a security camera — it watches for a specific
 * thing to happen and runs code when it does.
 *
 * Example:
 *   window.addEventListener('scroll', function() { ... })
 *   This says: "When the user scrolls, run this function"
 *
 * === WHAT IS THROTTLING? ===
 * Some events fire VERY frequently (mouse moves fire 60+ times per second).
 * Recording every single one would flood our system. "Throttling" limits
 * how often we actually process the event.
 *
 * Example: Throttle mouse_move to once every 250ms
 *   → We only record 4 mouse positions per second instead of 60+
 */

class BehaviorTracker {
    /**
     * Constructor — Sets up the tracker with configuration.
     *
     * WHAT IS A CONSTRUCTOR?
     * It's a special function that runs when you create a new instance:
     *   const tracker = new BehaviorTracker(42);
     * The constructor initializes all the variables we'll need.
     *
     * @param {number} sessionId - The ID of the current learning session
     */
    constructor(sessionId) {
        // ─── Configuration ───
        this.sessionId = sessionId;
        this.apiUrl = '/api/interactions';       // Where to send data
        this.batchInterval = 5000;               // Send data every 5 seconds (in milliseconds)
        this.idleThreshold = 10000;              // Consider idle after 10 seconds of no activity
        this.mouseThrottleMs = 250;              // Record mouse position max 4 times per second
        this.scrollThrottleMs = 300;             // Record scroll position max ~3 times per second

        // ─── State Variables ───
        // These track the current state of the learner's interaction
        this.eventBuffer = [];                   // Temporary storage for events before sending
        this.lastMouseMove = 0;                  // Timestamp of last recorded mouse event
        this.lastScroll = 0;                     // Timestamp of last recorded scroll event
        this.lastActivity = Date.now();          // Timestamp of last ANY activity
        this.isIdle = false;                     // Is the learner currently idle?
        this.isFocused = true;                   // Is the browser tab focused?
        this.maxScrollDepth = 0;                 // Deepest point the user has scrolled to
        this.startTime = Date.now();             // When the session started
        this.totalEventsSent = 0;                // Running count of events sent to server
        this.attentionState = 'unknown';         // Current ML-predicted attention state
        this.attentionConfidence = 0;            // How confident the ML model is
        this.recentEvents = [];                  // Events for ML prediction window

        // ─── Mouse Tracking State ───
        this.lastMouseX = 0;                     // Previous mouse X position
        this.lastMouseY = 0;                     // Previous mouse Y position
        this.mouseDistance = 0;                   // Total distance mouse has traveled
        this.mouseVelocities = [];               // Recent mouse speeds (for pattern analysis)

        // ─── Scroll Tracking State ───
        this.scrollDirectionChanges = 0;         // How many times scroll direction flipped
        this.lastScrollDirection = null;         // 'up' or 'down'
        this.lastScrollPosition = 0;             // Previous scroll position

        // Start everything
        this.init();
    }

    /**
     * Initialize all tracking systems.
     *
     * This is called once when the tracker is created.
     * It sets up all the event listeners and starts the batch sender.
     */
    init() {
        console.log(`🧠 BehaviorTracker initialized for session ${this.sessionId}`);

        // Attach event listeners
        this.setupMouseTracking();
        this.setupScrollTracking();
        this.setupClickTracking();
        this.setupFocusTracking();
        this.setupIdleDetection();
        this.setupReadingProgress();

        // Start the batch sender (sends buffered events every 5 seconds)
        this.batchSenderInterval = setInterval(() => {
            this.sendBatch();
        }, this.batchInterval);

        // Start the ML prediction cycle (every 10 seconds)
        // We wait a bit before starting so we have enough data
        this.predictionInterval = setInterval(() => {
            this.requestPrediction();
        }, 10000);

        // Start the dashboard updater (updates UI stats every second)
        this.dashboardInterval = setInterval(() => {
            this.updateDashboard();
        }, 1000);

        // When the user leaves the page, end the session
        window.addEventListener('beforeunload', () => {
            this.endSession();
        });

        // Show the attention indicator in the navbar
        const indicator = document.getElementById('attention-indicator');
        if (indicator) indicator.style.display = 'flex';
    }

    // ═══════════════════════════════════════════════════════════
    //  MOUSE TRACKING
    // ═══════════════════════════════════════════════════════════

    /**
     * Track mouse movements across the page.
     *
     * WHY TRACK MOUSE MOVEMENTS?
     * Mouse position is a strong indicator of attention:
     * - Mouse following text → likely reading (engaged)
     * - Mouse stationary → could be reading OR distracted
     * - Mouse moving erratically → probably not reading (distracted)
     * - No mouse movement at all → idle or switched to another window
     *
     * THROTTLING:
     * The mousemove event fires ~60 times per second. We only record
     * one position every 250ms (4 per second) to avoid data overload.
     */
    setupMouseTracking() {
        document.addEventListener('mousemove', (event) => {
            const now = Date.now();

            // Throttle: only process if enough time has passed
            if (now - this.lastMouseMove < this.mouseThrottleMs) return;

            // Calculate mouse velocity (speed of movement)
            // velocity = distance / time
            const dx = event.clientX - this.lastMouseX;
            const dy = event.clientY - this.lastMouseY;
            const distance = Math.sqrt(dx * dx + dy * dy);  // Pythagorean theorem!
            const timeDelta = now - this.lastMouseMove;
            const velocity = timeDelta > 0 ? distance / timeDelta : 0;

            // Track total mouse distance traveled
            this.mouseDistance += distance;

            // Keep recent velocities for pattern analysis (last 20)
            this.mouseVelocities.push(velocity);
            if (this.mouseVelocities.length > 20) {
                this.mouseVelocities.shift();  // Remove oldest
            }

            // Record the event
            this.addEvent('mouse_move', {
                x: event.clientX,           // Horizontal position (pixels from left)
                y: event.clientY,           // Vertical position (pixels from top)
                velocity: Math.round(velocity * 100) / 100,  // Speed of movement
                totalDistance: Math.round(this.mouseDistance), // Cumulative distance
            });

            // Update state
            this.lastMouseX = event.clientX;
            this.lastMouseY = event.clientY;
            this.lastMouseMove = now;
            this.lastActivity = now;
        });
    }

    // ═══════════════════════════════════════════════════════════
    //  SCROLL TRACKING
    // ═══════════════════════════════════════════════════════════

    /**
     * Track scrolling behavior.
     *
     * WHY TRACK SCROLLING?
     * Scroll patterns reveal a LOT about engagement:
     * - Slow, steady scrolling → reading carefully (engaged)
     * - Fast scrolling down → skimming or skipping (losing interest)
     * - Frequent direction changes → searching for something (confused)
     * - No scrolling → either at the top or stopped reading
     * - Scrolling back up → re-reading (engaged or confused)
     */
    setupScrollTracking() {
        window.addEventListener('scroll', () => {
            const now = Date.now();

            // Throttle scroll events
            if (now - this.lastScroll < this.scrollThrottleMs) return;

            const scrollPosition = window.scrollY;
            const scrollHeight = document.documentElement.scrollHeight - window.innerHeight;
            const scrollPercent = scrollHeight > 0
                ? Math.round((scrollPosition / scrollHeight) * 100)
                : 0;

            // Detect scroll direction
            const direction = scrollPosition > this.lastScrollPosition ? 'down' : 'up';

            // Count direction changes (indicates confusion or searching)
            if (this.lastScrollDirection && direction !== this.lastScrollDirection) {
                this.scrollDirectionChanges++;
            }

            // Track maximum scroll depth (how far they've ever scrolled)
            this.maxScrollDepth = Math.max(this.maxScrollDepth, scrollPercent);

            // Calculate scroll speed
            const scrollDelta = Math.abs(scrollPosition - this.lastScrollPosition);
            const timeDelta = now - this.lastScroll;
            const scrollSpeed = timeDelta > 0 ? scrollDelta / timeDelta : 0;

            // Record the event
            this.addEvent('scroll', {
                position: scrollPosition,          // Current scroll position in pixels
                percent: scrollPercent,             // How far down (0-100%)
                direction: direction,               // 'up' or 'down'
                speed: Math.round(scrollSpeed * 100) / 100,  // Pixels per millisecond
                maxDepth: this.maxScrollDepth,      // Deepest point reached
                directionChanges: this.scrollDirectionChanges,  // Times direction flipped
            });

            // Update state
            this.lastScrollPosition = scrollPosition;
            this.lastScrollDirection = direction;
            this.lastScroll = now;
            this.lastActivity = now;
        });
    }

    // ═══════════════════════════════════════════════════════════
    //  CLICK TRACKING
    // ═══════════════════════════════════════════════════════════

    /**
     * Track clicks on the page.
     *
     * WHY TRACK CLICKS?
     * - Clicking links/buttons → actively engaging with content
     * - Clicking on text → might be selecting to copy (studying!)
     * - Clicking randomly → frustrated or bored
     * - No clicks at all → passive reading
     */
    setupClickTracking() {
        document.addEventListener('click', (event) => {
            // Determine what was clicked
            const target = event.target;
            const tagName = target.tagName.toLowerCase();
            const className = target.className || '';

            this.addEvent('click', {
                x: event.clientX,
                y: event.clientY,
                target: tagName,                 // What HTML element was clicked
                className: typeof className === 'string' ? className.substring(0, 50) : '', // First 50 chars of class
                isLink: tagName === 'a',         // Was it a link?
                isButton: tagName === 'button',  // Was it a button?
            });

            this.lastActivity = Date.now();
        });
    }

    // ═══════════════════════════════════════════════════════════
    //  FOCUS TRACKING (Tab Switching)
    // ═══════════════════════════════════════════════════════════

    /**
     * Track when the learner switches to/from other browser tabs.
     *
     * WHY TRACK FOCUS?
     * Tab switching is one of the STRONGEST signals of distraction:
     * - Frequent tab switches → likely distracted (social media, etc.)
     * - Long unfocused periods → they left the lesson
     * - Quick tab switch and return → might have checked a reference
     *
     * The 'visibilitychange' event fires when the tab becomes hidden
     * (user switched to another tab) or visible (user came back).
     */
    setupFocusTracking() {
        document.addEventListener('visibilitychange', () => {
            const isVisible = !document.hidden;

            this.addEvent('focus_change', {
                isFocused: isVisible,
                // How long they were away (only meaningful when coming back)
                awayDuration: !isVisible ? 0 : Date.now() - this.lastActivity,
            });

            this.isFocused = isVisible;

            if (isVisible) {
                this.lastActivity = Date.now();
            }

            // Update the dashboard
            const focusStat = document.getElementById('stat-focus');
            if (focusStat) {
                focusStat.textContent = isVisible ? 'Focused' : 'Away';
                focusStat.style.color = isVisible ? 'var(--success)' : 'var(--warning)';
            }
        });
    }

    // ═══════════════════════════════════════════════════════════
    //  IDLE DETECTION
    // ═══════════════════════════════════════════════════════════

    /**
     * Detect when the learner stops interacting.
     *
     * WHY DETECT IDLE?
     * If someone hasn't moved their mouse or scrolled for 10+ seconds,
     * they're probably:
     * - Deeply reading (good! — but hard to tell apart from...)
     * - Distracted (bad! — looking at phone, talking to someone)
     * - Confused (bad! — stuck and don't know what to do)
     *
     * We check every 2 seconds whether the user has been idle.
     */
    setupIdleDetection() {
        setInterval(() => {
            const now = Date.now();
            const timeSinceActivity = now - this.lastActivity;
            const wasIdle = this.isIdle;

            // Check if they've been inactive longer than our threshold
            this.isIdle = timeSinceActivity > this.idleThreshold;

            // Only record an event when the state CHANGES
            // (idle → active or active → idle), not continuously
            if (this.isIdle !== wasIdle) {
                this.addEvent('idle_change', {
                    isIdle: this.isIdle,
                    idleDuration: this.isIdle ? timeSinceActivity : 0,
                });
            }

            // Update the dashboard
            const mouseStat = document.getElementById('stat-mouse');
            if (mouseStat) {
                if (this.isIdle) {
                    mouseStat.textContent = `Idle (${Math.round(timeSinceActivity / 1000)}s)`;
                    mouseStat.style.color = 'var(--warning)';
                } else {
                    mouseStat.textContent = 'Active';
                    mouseStat.style.color = 'var(--success)';
                }
            }
        }, 2000); // Check every 2 seconds
    }

    // ═══════════════════════════════════════════════════════════
    //  READING PROGRESS BAR
    // ═══════════════════════════════════════════════════════════

    /**
     * Update the reading progress bar as the user scrolls.
     *
     * This is a visual indicator showing how far through the lesson
     * the user has read. It appears as a thin bar at the top of the page.
     */
    setupReadingProgress() {
        window.addEventListener('scroll', () => {
            const scrollHeight = document.documentElement.scrollHeight - window.innerHeight;
            const scrollPercent = scrollHeight > 0
                ? (window.scrollY / scrollHeight) * 100
                : 0;

            const progressBar = document.getElementById('reading-progress-bar');
            if (progressBar) {
                progressBar.style.width = `${Math.min(scrollPercent, 100)}%`;
            }
        });
    }

    // ═══════════════════════════════════════════════════════════
    //  EVENT BUFFER & BATCH SENDING
    // ═══════════════════════════════════════════════════════════

    /**
     * Add an event to the buffer.
     *
     * Events aren't sent immediately — they're stored in a buffer (array)
     * and sent in batches every 5 seconds. This is much more efficient
     * than sending each event individually.
     *
     * @param {string} type - Event type ('mouse_move', 'scroll', etc.)
     * @param {object} data - Event-specific data
     */
    addEvent(type, data) {
        const event = {
            type: type,
            data: data,
            timestamp: new Date().toISOString(),
        };
        this.eventBuffer.push(event);

        // Also keep in recentEvents for ML prediction (last 60 seconds worth)
        this.recentEvents.push(event);
        if (this.recentEvents.length > 200) {
            this.recentEvents = this.recentEvents.slice(-200);
        }
    }

    /**
     * Send all buffered events to the server.
     *
     * This function runs every 5 seconds (set up in init()).
     * It takes all events from the buffer, sends them to our API,
     * and clears the buffer.
     *
     * === WHAT IS fetch()? ===
     * fetch() is the modern way to make HTTP requests from JavaScript.
     * It sends data to our Flask API without reloading the page.
     *
     * === WHAT IS async/await? ===
     * Network requests take time. 'async' marks this function as
     * asynchronous (it can wait for things). 'await' pauses execution
     * until the network request completes.
     */
    async sendBatch() {
        // Don't send empty batches
        if (this.eventBuffer.length === 0) return;

        // Take all events from the buffer and clear it
        // We use splice(0) to empty the array and get the events
        const events = this.eventBuffer.splice(0);

        try {
            // Send events to our API endpoint
            const response = await fetch(this.apiUrl, {
                method: 'POST',                              // HTTP POST = "sending data"
                headers: { 'Content-Type': 'application/json' },  // Tell server it's JSON
                body: JSON.stringify({                         // Convert to JSON string
                    session_id: this.sessionId,
                    events: events
                })
            });

            if (response.ok) {
                const result = await response.json();
                this.totalEventsSent += result.saved;
                console.log(`📡 Sent ${result.saved} events (total: ${this.totalEventsSent})`);
            } else {
                console.error('Failed to send events:', response.status);
                // Put events back in the buffer to retry later
                this.eventBuffer.unshift(...events);
            }
        } catch (error) {
            console.error('Network error sending events:', error);
            // Put events back in the buffer to retry later
            this.eventBuffer.unshift(...events);
        }
    }

    // ═══════════════════════════════════════════════════════════
    //  DASHBOARD UPDATES
    // ═══════════════════════════════════════════════════════════

    /**
     * Update the tracking dashboard in the sidebar every second.
     *
     * This gives the learner (and the teacher during demo) real-time
     * visibility into what the system is tracking.
     */
    updateDashboard() {
        // Time on page
        const elapsed = Date.now() - this.startTime;
        const minutes = Math.floor(elapsed / 60000);
        const seconds = Math.floor((elapsed % 60000) / 1000);
        const timeStr = `${minutes}:${seconds.toString().padStart(2, '0')}`;

        const timeStat = document.getElementById('stat-time');
        if (timeStat) timeStat.textContent = timeStr;

        // Scroll depth
        const scrollStat = document.getElementById('stat-scroll');
        if (scrollStat) scrollStat.textContent = `${this.maxScrollDepth}%`;

        // Events sent
        const eventsStat = document.getElementById('stat-events');
        if (eventsStat) eventsStat.textContent = this.totalEventsSent.toString();
    }

    // ═══════════════════════════════════════════════════════════
    //  ML PREDICTION (Added in Iteration 2)
    // ═══════════════════════════════════════════════════════════

    /**
     * Request an attention prediction from the ML model.
     *
     * Every 10 seconds, we send our recent events to the /api/predict
     * endpoint. The server extracts features and the ML model predicts
     * whether the learner is engaged, drifting, or disengaged.
     *
     * The result updates the attention indicator in the navbar and sidebar.
     */
    async requestPrediction() {
        if (this.recentEvents.length < 5) return; // Need enough data

        try {
            const response = await fetch('/api/predict', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    session_id: this.sessionId,
                    events: this.recentEvents.slice(-100) // Send last 100 events
                })
            });

            if (response.ok) {
                const prediction = await response.json();
                this.attentionState = prediction.state;
                this.attentionConfidence = prediction.confidence;
                this.updateAttentionUI(prediction);
                console.log(`[ML] Attention: ${prediction.state} (${(prediction.confidence * 100).toFixed(0)}%)`);
            }
        } catch (error) {
            console.error('Prediction error:', error);
        }
    }

    /**
     * Update the attention indicator UI based on ML prediction.
     *
     * Colors:
     *   Green  = Engaged (keep going!)
     *   Yellow = Drifting (might need intervention soon)
     *   Red    = Disengaged (intervene now!)
     */
    updateAttentionUI(prediction) {
        const stateConfig = {
            'engaged':    { color: 'var(--success)', emoji: 'Engaged',    dotColor: '#10b981' },
            'drifting':   { color: 'var(--warning)', emoji: 'Drifting',   dotColor: '#f59e0b' },
            'disengaged': { color: 'var(--danger)',  emoji: 'Disengaged', dotColor: '#ef4444' },
            'unknown':    { color: 'var(--info)',    emoji: 'Analyzing',  dotColor: '#3b82f6' },
        };

        const config = stateConfig[prediction.state] || stateConfig['unknown'];

        // Update navbar attention indicator
        const indicator = document.getElementById('attention-indicator');
        const dot = document.getElementById('attention-dot');
        const label = document.getElementById('attention-label');

        if (indicator) indicator.style.display = 'flex';
        if (dot) dot.style.background = config.dotColor;
        if (label) {
            label.textContent = `${config.emoji} (${(prediction.confidence * 100).toFixed(0)}%)`;
            label.style.color = config.color;
        }
    }

    // ═══════════════════════════════════════════════════════════
    //  SESSION MANAGEMENT
    // ═══════════════════════════════════════════════════════════

    /**
     * End the current session.
     *
     * Called when the learner leaves the page. We:
     * 1. Send any remaining buffered events
     * 2. Tell the server the session has ended
     * 3. Clean up intervals to prevent memory leaks
     *
     * navigator.sendBeacon() is used instead of fetch() because it's
     * guaranteed to send even when the page is closing. Regular fetch()
     * might get cancelled by the browser during page unload.
     */
    endSession() {
        // Send remaining events
        if (this.eventBuffer.length > 0) {
            // sendBeacon is more reliable during page unload than fetch
            navigator.sendBeacon(
                this.apiUrl,
                JSON.stringify({
                    session_id: this.sessionId,
                    events: this.eventBuffer
                })
            );
        }

        // Tell server the session ended
        navigator.sendBeacon(
            `/api/session/${this.sessionId}/end`,
            JSON.stringify({})
        );

        // Clean up intervals
        clearInterval(this.batchSenderInterval);
        clearInterval(this.dashboardInterval);
        clearInterval(this.predictionInterval);

        console.log(`🧠 Session ${this.sessionId} ended. Total events: ${this.totalEventsSent}`);
    }
}

// The BehaviorTracker class is now available globally.
// It gets instantiated in app.js when the page loads.
