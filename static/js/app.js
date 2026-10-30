/**
 * app.js — Main application script (Enhanced)
 *
 * Manages:
 * 1. BehaviorTracker initialization
 * 2. AdaptationEngine initialization
 * 3. Consent banner
 * 4. Attention gauge updates
 * 5. Gamification (XP + streaks)
 * 6. Content chunking
 */

document.addEventListener('DOMContentLoaded', () => {
    // Handle consent banner
    const consentBanner = document.getElementById('consent-banner');
    const consentAccept = document.getElementById('consent-accept');
    const consentDetails = document.getElementById('consent-details');

    if (consentBanner) {
        // Check if already consented
        if (localStorage.getItem('neurolearn-consent') === 'accepted') {
            consentBanner.classList.add('hidden');
        }

        if (consentAccept) {
            consentAccept.addEventListener('click', () => {
                localStorage.setItem('neurolearn-consent', 'accepted');
                consentBanner.classList.add('hidden');
            });
        }

        if (consentDetails) {
            consentDetails.addEventListener('click', () => {
                alert(
                    'NeuroLearn Privacy Policy\n\n' +
                    '- We track mouse movement, scrolling, clicks, and idle time\n' +
                    '- Data is used ONLY for ML-based attention detection\n' +
                    '- No raw mouse coordinates are stored long-term\n' +
                    '- All data is anonymized and auto-deleted after 30 days\n' +
                    '- You can request data deletion at any time\n' +
                    '- No data is shared with third parties'
                );
            });
        }
    }

    // Initialize tracking and adaptation on lesson pages
    if (window.NEUROLEARN_SESSION) {
        const session = window.NEUROLEARN_SESSION;

        console.log('%c NeuroLearn Session Started ', 'background: #6366f1; color: white; font-weight: bold; padding: 4px 8px; border-radius: 4px;');
        console.log('%c Lesson: ' + session.lessonTitle, 'color: #a78bfa');
        console.log('%c Session ID: ' + session.sessionId, 'color: #6b7280');

        // Create the behavior tracker
        window.neuroTracker = new BehaviorTracker(session.sessionId);

        // Create the adaptation engine
        if (typeof AdaptationEngine !== 'undefined') {
            window.neuroAdapter = new AdaptationEngine(window.neuroTracker);
        }

        // Initialize the attention gauge
        initAttentionGauge();

        // Initialize gamification
        initGamification();

        // Initialize content chunking
        initContentChunking();
    }
});


// ═══════════════════════════════════════════════════════
//  ATTENTION GAUGE
// ═══════════════════════════════════════════════════════

function initAttentionGauge() {
    setInterval(() => {
        if (!window.neuroTracker) return;

        const state = window.neuroTracker.attentionState;
        const confidence = window.neuroTracker.attentionConfidence;

        const gaugeLabel = document.getElementById('gauge-label');
        const gaugeConfidence = document.getElementById('gauge-confidence');
        const gaugeNeedle = document.getElementById('gauge-needle');

        if (!gaugeLabel || !gaugeNeedle) return;

        // Map state to needle angle (-90 = disengaged, 0 = drifting, 90 = engaged)
        const angles = {
            'disengaged': -75,
            'drifting': 0,
            'engaged': 75,
            'unknown': 0
        };

        const angle = angles[state] || 0;
        gaugeNeedle.setAttribute('transform', `rotate(${angle}, 100, 100)`);

        // Update label
        gaugeLabel.textContent = state.charAt(0).toUpperCase() + state.slice(1);
        gaugeLabel.className = 'gauge-label ' + state;

        // Update confidence
        if (gaugeConfidence) {
            gaugeConfidence.textContent = confidence > 0
                ? `${(confidence * 100).toFixed(0)}% confidence`
                : 'Collecting data...';
        }
    }, 2000);
}


// ═══════════════════════════════════════════════════════
//  GAMIFICATION (XP + STREAKS)
// ═══════════════════════════════════════════════════════

let totalXP = 0;
let focusStreak = 0;
let lastState = 'unknown';

function initGamification() {
    setInterval(() => {
        if (!window.neuroTracker) return;

        const state = window.neuroTracker.attentionState;

        if (state === 'engaged') {
            // Award XP for being engaged
            const xpGain = 5 + Math.floor(focusStreak / 3) * 2; // Bonus XP for streaks
            totalXP += xpGain;

            if (lastState === 'engaged') {
                focusStreak++;
            } else {
                focusStreak = 1;
            }

            // Show floating XP popup
            if (focusStreak > 1 && focusStreak % 3 === 0) {
                showXPPopup(`+${xpGain} XP`);
            }
        } else if (state === 'drifting' || state === 'disengaged') {
            focusStreak = 0;
        }

        lastState = state;

        // Update UI
        const xpValueEl = document.getElementById('xp-value');
        const xpBarEl = document.getElementById('xp-bar-fill');
        const xpSublabel = document.getElementById('xp-sublabel');
        const streakValueEl = document.getElementById('streak-value');
        const streakIcon = document.getElementById('streak-icon');

        if (xpValueEl) xpValueEl.textContent = totalXP;
        if (xpBarEl) xpBarEl.style.width = `${Math.min((totalXP % 100), 100)}%`;
        if (xpSublabel) {
            const level = Math.floor(totalXP / 100) + 1;
            xpSublabel.textContent = `Level ${level} — ${100 - (totalXP % 100)} XP to next level`;
        }
        if (streakValueEl) streakValueEl.textContent = focusStreak;
        if (streakIcon) {
            streakIcon.textContent = focusStreak >= 10 ? '\u{1F525}' :
                                     focusStreak >= 5 ? '\u{2B50}' : '\u{1F4A1}';
        }
    }, 5000);
}

function showXPPopup(text) {
    const popup = document.createElement('div');
    popup.className = 'xp-popup';
    popup.textContent = text;
    popup.style.left = '250px';
    popup.style.top = '300px';
    document.body.appendChild(popup);
    setTimeout(() => popup.remove(), 1500);
}


// ═══════════════════════════════════════════════════════
//  CONTENT CHUNKING
// ═══════════════════════════════════════════════════════

function initContentChunking() {
    const contentEl = document.getElementById('lesson-content');
    if (!contentEl) return;

    // Find all h2 elements and chunk content between them
    const headings = contentEl.querySelectorAll('h2');
    if (headings.length < 2) return; // Don't chunk if only one section

    // Wrap content sections in chunk containers
    headings.forEach((heading, index) => {
        if (index === 0) return; // Don't collapse the first section

        const chunk = document.createElement('div');
        chunk.className = 'content-chunk collapsed';
        chunk.id = `chunk-${index}`;

        // Collect elements between this heading and the next
        const elements = [];
        let sibling = heading.nextElementSibling;
        while (sibling && sibling.tagName !== 'H2') {
            elements.push(sibling);
            sibling = sibling.nextElementSibling;
        }

        // Wrap heading and its content
        heading.parentNode.insertBefore(chunk, heading);
        chunk.appendChild(heading);
        elements.forEach(el => chunk.appendChild(el));

        // Add expand button
        const btn = document.createElement('button');
        btn.className = 'chunk-expand-btn';
        btn.textContent = 'Continue Reading \u25BC';
        btn.addEventListener('click', () => {
            chunk.classList.remove('collapsed');
            btn.remove();
        });
        chunk.parentNode.insertBefore(btn, chunk.nextSibling);
    });
}
