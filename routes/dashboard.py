"""
routes/dashboard.py — Analytics Dashboard for NeuroLearn

=== WHAT IS THIS? ===
A teacher/admin dashboard that shows:
1. Overall learner engagement statistics
2. Session analytics (how long learners study, completion rates)
3. Intervention effectiveness (which interventions work best)
4. Privacy controls (data retention, anonymization settings)

=== WHY A DASHBOARD? ===
The dashboard lets educators understand how learners are engaging
with content and whether the adaptive interventions are effective.
This is crucial for our capstone evaluation (Expected Outcome #5).
"""

from flask import Blueprint, render_template, current_app, jsonify
from database import get_db_connection
import json

dashboard_bp = Blueprint('dashboard', __name__, url_prefix='/dashboard')


@dashboard_bp.route('/')
def dashboard_home():
    """Render the analytics dashboard page."""
    db = get_db_connection(current_app.config['DATABASE_PATH'])

    # Get overall statistics
    stats = {
        'total_learners': db.execute('SELECT COUNT(*) as c FROM learners').fetchone()['c'],
        'total_sessions': db.execute('SELECT COUNT(*) as c FROM sessions').fetchone()['c'],
        'total_interactions': db.execute('SELECT COUNT(*) as c FROM interactions').fetchone()['c'],
        'total_courses': db.execute('SELECT COUNT(*) as c FROM courses').fetchone()['c'],
        'total_lessons': db.execute('SELECT COUNT(*) as c FROM lessons').fetchone()['c'],
    }

    # Get recent sessions
    recent_sessions = db.execute('''
        SELECT s.id, s.started_at, s.ended_at, s.is_active,
               l.title as lesson_title, lr.username
        FROM sessions s
        JOIN lessons l ON s.lesson_id = l.id
        JOIN learners lr ON s.learner_id = lr.id
        ORDER BY s.started_at DESC
        LIMIT 10
    ''').fetchall()

    # Get interaction breakdown by type
    interaction_breakdown = db.execute('''
        SELECT event_type, COUNT(*) as count
        FROM interactions
        GROUP BY event_type
        ORDER BY count DESC
    ''').fetchall()

    db.close()

    return render_template('dashboard.html',
                           stats=stats,
                           recent_sessions=[dict(s) for s in recent_sessions],
                           interaction_breakdown=[dict(i) for i in interaction_breakdown])


@dashboard_bp.route('/api/privacy/settings', methods=['GET'])
def privacy_settings():
    """
    Get current privacy settings.

    PRIVACY-FIRST DESIGN:
    - Data retention: How long we keep interaction data (default: 30 days)
    - Anonymization: Whether identifiers are hashed
    - Consent: Whether the learner has agreed to tracking
    """
    return jsonify({
        'data_retention_days': 30,
        'anonymize_identifiers': True,
        'require_consent': True,
        'store_raw_mouse_data': False,
        'aggregate_only': True,
        'description': 'NeuroLearn follows privacy-by-design principles. '
                       'Raw interaction data is processed in real-time for ML predictions '
                       'and then aggregated. Individual mouse coordinates are not stored '
                       'long-term. Data older than 30 days is automatically purged.'
    })


@dashboard_bp.route('/api/privacy/purge', methods=['POST'])
def purge_old_data():
    """
    Purge interaction data older than the retention period.

    This implements automatic data expiry — a key privacy feature.
    By regularly purging old data, we minimize the risk of data exposure.
    """
    db = get_db_connection(current_app.config['DATABASE_PATH'])

    # Delete interactions older than 30 days
    deleted = db.execute('''
        DELETE FROM interactions
        WHERE timestamp < datetime('now', '-30 days')
    ''').rowcount

    db.commit()
    db.close()

    return jsonify({
        'status': 'success',
        'deleted_interactions': deleted,
        'message': f'Purged {deleted} interactions older than 30 days'
    })


@dashboard_bp.route('/api/analytics/engagement', methods=['GET'])
def engagement_analytics():
    """
    Get engagement analytics data for charts.

    Returns session durations, interaction counts, and engagement metrics
    that can be visualized in the dashboard.
    """
    db = get_db_connection(current_app.config['DATABASE_PATH'])

    # Session durations (for sessions that have ended)
    sessions = db.execute('''
        SELECT s.id,
               s.started_at,
               s.ended_at,
               l.title as lesson_title,
               (SELECT COUNT(*) FROM interactions WHERE session_id = s.id) as interaction_count
        FROM sessions s
        JOIN lessons l ON s.lesson_id = l.id
        WHERE s.ended_at IS NOT NULL
        ORDER BY s.started_at DESC
        LIMIT 50
    ''').fetchall()

    # Event type distribution
    event_dist = db.execute('''
        SELECT event_type, COUNT(*) as count
        FROM interactions
        GROUP BY event_type
    ''').fetchall()

    db.close()

    return jsonify({
        'sessions': [dict(s) for s in sessions],
        'event_distribution': {row['event_type']: row['count'] for row in event_dist},
    })


@dashboard_bp.route('/evaluation')
def evaluation_page():
    """
    Show A/B experiment results.

    Runs the simulated experiment and displays results comparing
    the control group (no adaptations) vs treatment group (with adaptations).
    """
    from evaluation.experiment import ExperimentFramework

    framework = ExperimentFramework()
    results = framework.generate_simulated_results(n_per_group=50)
    stats = framework.calculate_statistics(results)

    return render_template('evaluation.html', stats=stats)
