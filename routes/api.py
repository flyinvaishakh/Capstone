"""
routes/api.py — API routes for NeuroLearn.

=== WHAT IS AN API? ===
API stands for Application Programming Interface. While page routes return
HTML for humans to see, API routes return JSON data for JavaScript to use.

WHY DO WE NEED APIs?
Our behavior tracker (JavaScript running in the browser) needs to send
interaction data to the server WITHOUT reloading the page. It does this
by making HTTP requests to our API endpoints.

Think of it like this:
  - Page routes  = "Show me a web page" (browser navigates to a URL)
  - API routes   = "Send/receive data in the background" (JavaScript talks to server)

=== HTTP METHODS ===
  GET    = "Give me data"      (fetch information)
  POST   = "Here's new data"   (create/send something)
  PUT    = "Update this data"  (modify existing thing)
  DELETE = "Remove this data"  (delete something)
"""

from flask import Blueprint, request, jsonify, current_app
from database import get_db_connection
import json
from datetime import datetime

# Create a Blueprint for API routes
# url_prefix='/api' means all routes here start with /api/
# So a route '/interactions' becomes '/api/interactions'
api_bp = Blueprint('api', __name__, url_prefix='/api')


@api_bp.route('/interactions', methods=['POST'])
def save_interactions():
    """
    Receive and store learner interaction data.

    THIS IS THE HEART OF OUR BEHAVIOR TRACKING SYSTEM.

    The JavaScript behavior tracker on the frontend collects events
    (mouse moves, scrolls, clicks, idle periods) and sends them here
    in batches every few seconds.

    === REQUEST FORMAT ===
    The frontend sends a JSON object like:
    {
        "session_id": 42,
        "events": [
            {
                "type": "mouse_move",
                "data": {"x": 500, "y": 300, "timestamp": 1234567890},
            },
            {
                "type": "scroll",
                "data": {"position": 450, "direction": "down", "timestamp": 1234567891},
            },
            ...
        ]
    }

    === WHY BATCH EVENTS? ===
    Mouse moves happen 60+ times per second. Sending each one individually
    would flood the server. Instead, we collect events for a few seconds,
    then send them all at once in a "batch." This is much more efficient.

    Returns:
        JSON response confirming how many events were saved
    """
    # request.get_json() parses the JSON data sent by the frontend
    data = request.get_json()

    # Validate the request - make sure required fields exist
    if not data or 'session_id' not in data or 'events' not in data:
        return jsonify({
            'error': 'Missing required fields: session_id and events'
        }), 400  # 400 = Bad Request

    session_id = data['session_id']
    events = data['events']

    # Validate that events is a list
    if not isinstance(events, list):
        return jsonify({'error': 'events must be a list'}), 400

    db = get_db_connection(current_app.config['DATABASE_PATH'])

    # Insert each event into the interactions table
    saved_count = 0
    for event in events:
        try:
            db.execute(
                'INSERT INTO interactions (session_id, event_type, event_data, timestamp) '
                'VALUES (?, ?, ?, ?)',
                (
                    session_id,
                    event.get('type', 'unknown'),
                    json.dumps(event.get('data', {})),  # Convert dict to JSON string
                    event.get('timestamp', datetime.now().isoformat())
                )
            )
            saved_count += 1
        except Exception as e:
            # Log the error but continue processing other events
            print(f"Error saving event: {e}")

    db.commit()
    db.close()

    return jsonify({
        'status': 'success',
        'saved': saved_count,
        'total': len(events)
    })


@api_bp.route('/session/<int:session_id>/end', methods=['POST'])
def end_session(session_id):
    """
    Mark a learning session as ended.

    Called when the learner leaves the lesson page (closes tab, navigates away).
    We record the end time so we can calculate total study duration.

    WHY TRACK SESSION END?
    Knowing how long someone studied is crucial for our ML model:
    - Very short sessions might indicate confusion or disinterest
    - Very long sessions might indicate deep engagement OR falling asleep
    - Comparing session length to content length reveals reading speed
    """
    db = get_db_connection(current_app.config['DATABASE_PATH'])

    db.execute(
        'UPDATE sessions SET ended_at = CURRENT_TIMESTAMP, is_active = 0 '
        'WHERE id = ?',
        (session_id,)
    )

    db.commit()
    db.close()

    return jsonify({'status': 'success', 'message': 'Session ended'})


@api_bp.route('/session/<int:session_id>/stats', methods=['GET'])
def session_stats(session_id):
    """
    Get statistics for a specific session.

    Returns a summary of all interactions recorded during the session.
    This data will later feed into our ML model for attention detection.

    === WHAT STATS DO WE CALCULATE? ===
    - Total number of each event type
    - Session duration
    - Average time between interactions (indicator of engagement)
    """
    db = get_db_connection(current_app.config['DATABASE_PATH'])

    # Get session info
    session = db.execute(
        'SELECT * FROM sessions WHERE id = ?', (session_id,)
    ).fetchone()

    if session is None:
        db.close()
        return jsonify({'error': 'Session not found'}), 404

    # Count events by type
    # GROUP BY groups all mouse_move events together, all scroll events together, etc.
    event_counts = db.execute(
        'SELECT event_type, COUNT(*) as count '
        'FROM interactions WHERE session_id = ? '
        'GROUP BY event_type',
        (session_id,)
    ).fetchall()

    # Total interaction count
    total_interactions = db.execute(
        'SELECT COUNT(*) as count FROM interactions WHERE session_id = ?',
        (session_id,)
    ).fetchone()['count']

    db.close()

    return jsonify({
        'session_id': session_id,
        'is_active': bool(session['is_active']),
        'started_at': session['started_at'],
        'ended_at': session['ended_at'],
        'total_interactions': total_interactions,
        'event_breakdown': {row['event_type']: row['count'] for row in event_counts}
    })


@api_bp.route('/courses', methods=['GET'])
def get_courses():
    """
    API endpoint to get all courses as JSON.
    Useful for building dynamic UIs or mobile apps later.
    """
    db = get_db_connection(current_app.config['DATABASE_PATH'])
    courses = db.execute('SELECT * FROM courses').fetchall()
    db.close()
    return jsonify([dict(c) for c in courses])


@api_bp.route('/lessons/<int:course_id>', methods=['GET'])
def get_lessons(course_id):
    """
    API endpoint to get all lessons for a specific course.
    """
    db = get_db_connection(current_app.config['DATABASE_PATH'])
    lessons = db.execute(
        'SELECT id, title, order_index, duration_minutes '
        'FROM lessons WHERE course_id = ? ORDER BY order_index',
        (course_id,)
    ).fetchall()
    db.close()
    return jsonify([dict(l) for l in lessons])


# ═══════════════════════════════════════════════════════
#  ML PREDICTION ENDPOINT (Added in Iteration 2)
# ═══════════════════════════════════════════════════════

# Global model instance (loaded once when server starts)
_attention_model = None


def _get_model():
    """
    Lazy-load the ML model.

    WHY LAZY-LOAD?
    We don't want to load the model when the module is imported
    (that would slow down startup). Instead, we load it the first
    time someone makes a prediction request.

    The model is loaded from a .pkl file created during training.
    """
    global _attention_model
    if _attention_model is None:
        import os
        from ml.attention_model import AttentionModel
        model_path = os.path.join(os.path.dirname(__file__), '..', 'data', 'attention_model.pkl')
        if os.path.exists(model_path):
            _attention_model = AttentionModel()
            _attention_model.load(model_path)
        else:
            print("WARNING: ML model not found. Run 'python ml/attention_model.py' to train.")
            _attention_model = AttentionModel()  # Untrained model (returns 'unknown')
    return _attention_model


@api_bp.route('/predict', methods=['POST'])
def predict_attention():
    """
    Predict the learner's attention state from recent interaction data.

    THIS IS THE REAL-TIME ML PREDICTION ENDPOINT.

    The frontend sends recent interaction events, we extract features
    from them, and the ML model predicts the attention state.

    === REQUEST FORMAT ===
    {
        "session_id": 42,
        "events": [... recent events ...]
    }

    === RESPONSE FORMAT ===
    {
        "state": "engaged" | "drifting" | "disengaged",
        "confidence": 0.85,
        "probabilities": {
            "engaged": 0.85,
            "drifting": 0.10,
            "disengaged": 0.05
        }
    }
    """
    data = request.get_json()
    if not data or 'events' not in data:
        return jsonify({'error': 'Missing events data'}), 400

    events = data['events']

    # Extract features from the events
    from ml.feature_extractor import FeatureExtractor
    extractor = FeatureExtractor()
    features = extractor.extract_features(events)

    # Get prediction from the ML model
    model = _get_model()
    prediction = model.predict(features)

    return jsonify(prediction)


@api_bp.route('/model/info', methods=['GET'])
def model_info():
    """
    Get information about the trained ML model.

    Returns accuracy, feature importances, and per-class metrics.
    Useful for the analytics dashboard and for presenting to teachers.
    """
    model = _get_model()

    if not model.is_trained:
        return jsonify({
            'trained': False,
            'message': 'Model not yet trained'
        })

    return jsonify({
        'trained': True,
        'accuracy': model.accuracy,
        'feature_importances': model.feature_importances,
        'class_report': model.class_report,
        'confusion_matrix': model.confusion_mat,
        'cv_scores': model.cv_scores.tolist() if model.cv_scores is not None else [],
        'n_trees': 100,
        'max_depth': 12,
    })

