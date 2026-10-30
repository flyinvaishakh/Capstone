/**
 * app.js — Main application script for the lesson page.
 *
 * This file runs when a lesson page loads. It:
 * 1. Creates an instance of BehaviorTracker
 * 2. Sets up any page-level interactivity
 *
 * === WHY SEPARATE FROM behavior-tracker.js? ===
 * Separation of concerns:
 * - behavior-tracker.js = The tracking ENGINE (reusable, self-contained)
 * - app.js = The APPLICATION LOGIC (page-specific setup)
 *
 * This makes behavior-tracker.js reusable across different pages if needed.
 */

// Wait for the page to fully load before running our code.
// DOMContentLoaded fires when the HTML is parsed (doesn't wait for images).
document.addEventListener('DOMContentLoaded', () => {
    // Check if we're on a lesson page (has session data)
    if (window.NEUROLEARN_SESSION) {
        const session = window.NEUROLEARN_SESSION;

        console.log('═══════════════════════════════════════════');
        console.log('  🧠 NeuroLearn Session Started');
        console.log(`  📖 Lesson: ${session.lessonTitle}`);
        console.log(`  🔑 Session ID: ${session.sessionId}`);
        console.log('  📊 Open this console to see tracking data');
        console.log('═══════════════════════════════════════════');

        // Create the behavior tracker instance
        // This starts tracking immediately
        window.neuroTracker = new BehaviorTracker(session.sessionId);
    }
});
