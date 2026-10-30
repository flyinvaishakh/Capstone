/**
 * app.js — Main application script for the lesson page.
 *
 * This file runs when a lesson page loads. It:
 * 1. Creates an instance of BehaviorTracker (Iteration 1)
 * 2. Creates an instance of AdaptationEngine (Iteration 3)
 * 3. Connects them together so the adaptation engine can
 *    read the tracker's attention state and intervene.
 */

document.addEventListener('DOMContentLoaded', () => {
    if (window.NEUROLEARN_SESSION) {
        const session = window.NEUROLEARN_SESSION;

        console.log('===================================================');
        console.log('  NeuroLearn Session Started');
        console.log('  Lesson: ' + session.lessonTitle);
        console.log('  Session ID: ' + session.sessionId);
        console.log('  Open this console to see tracking + ML data');
        console.log('===================================================');

        // Create the behavior tracker instance (Iteration 1)
        window.neuroTracker = new BehaviorTracker(session.sessionId);

        // Create the adaptation engine (Iteration 3)
        // It monitors the tracker's attention state and triggers interventions
        if (typeof AdaptationEngine !== 'undefined') {
            window.neuroAdapter = new AdaptationEngine(window.neuroTracker);
            console.log('[Adaptation] Engine initialized - interventions active');
        }
    }
});
