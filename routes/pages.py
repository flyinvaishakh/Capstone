"""
routes/pages.py — Page routes for NeuroLearn.

=== WHAT ARE ROUTES? ===
Routes map URLs to functions. When a user visits a URL in their browser,
Flask looks up which function handles that URL and runs it.

For example:
  URL: http://localhost:5000/         → Function: index()      → Shows landing page
  URL: http://localhost:5000/courses  → Function: courses()    → Shows course list
  URL: http://localhost:5000/learn/1  → Function: lesson(1)    → Shows lesson 1

=== WHAT IS A BLUEPRINT? ===
A Blueprint is Flask's way of organizing routes into separate files.
Without Blueprints, ALL routes would be in one massive file.
With Blueprints, we can split them logically:
  - pages.py   → Routes that return HTML pages (what users see)
  - api.py     → Routes that return JSON data (what JavaScript talks to)
"""

from flask import Blueprint, render_template, current_app
from database import get_db_connection

# Create a Blueprint named 'pages'
# All routes in this file will be registered under this Blueprint
pages_bp = Blueprint('pages', __name__)


@pages_bp.route('/')
def index():
    """
    Landing page — the first thing users see when they visit NeuroLearn.

    render_template() loads an HTML file from the 'templates' folder
    and returns it to the browser. It can also pass data to the template
    (we'll use this in other routes).
    """
    return render_template('index.html')


@pages_bp.route('/courses')
def courses():
    """
    Course listing page — shows all available courses.

    HOW THIS WORKS:
    1. Connect to the database
    2. Run a SQL query to get all courses
    3. Convert the results to a list of dictionaries
    4. Pass the data to the HTML template
    5. Close the database connection

    WHY dict(row)?
    SQLite returns Row objects. We convert them to regular Python dictionaries
    so the HTML template can easily access values like course['title'].
    """
    db = get_db_connection(current_app.config['DATABASE_PATH'])

    # SQL query: "Give me all columns from the courses table"
    courses_data = db.execute('SELECT * FROM courses').fetchall()

    # For each course, also count how many lessons it has
    courses_list = []
    for course in courses_data:
        lesson_count = db.execute(
            'SELECT COUNT(*) as count FROM lessons WHERE course_id = ?',
            (course['id'],)
        ).fetchone()['count']

        course_dict = dict(course)
        course_dict['lesson_count'] = lesson_count
        courses_list.append(course_dict)

    db.close()
    return render_template('courses.html', courses=courses_list)


@pages_bp.route('/course/<int:course_id>')
def start_course(course_id):
    """
    Redirect to the first lesson of a course.

    When a user clicks "Start Learning" on a course card, this route
    finds the first lesson (by order_index) and redirects them there.
    """
    db = get_db_connection(current_app.config['DATABASE_PATH'])
    first_lesson = db.execute(
        'SELECT id FROM lessons WHERE course_id = ? ORDER BY order_index LIMIT 1',
        (course_id,)
    ).fetchone()
    db.close()

    if first_lesson is None:
        return render_template('404.html'), 404

    from flask import redirect, url_for
    return redirect(url_for('pages.lesson', lesson_id=first_lesson['id']))


@pages_bp.route('/learn/<int:lesson_id>')
def lesson(lesson_id):
    """
    Lesson view — the main learning interface where behavior tracking happens.

    THE MOST IMPORTANT PAGE IN OUR APP.
    This is where the learner reads content, and where we:
    1. Track their mouse movements, scrolling, clicks, and idle time
    2. Send that data to our API for analysis
    3. (Later) Adapt the content based on their attention state

    URL PARAMETER:
    <int:lesson_id> means the URL contains a number that tells us which lesson
    to show. Example: /learn/1 shows lesson 1, /learn/2 shows lesson 2.

    The 'int:' part ensures only numbers are accepted (not text).
    """
    db = get_db_connection(current_app.config['DATABASE_PATH'])

    # Get the lesson data
    lesson_data = db.execute(
        'SELECT l.*, c.title as course_title FROM lessons l '
        'JOIN courses c ON l.course_id = c.id '
        'WHERE l.id = ?',
        (lesson_id,)
    ).fetchone()

    if lesson_data is None:
        db.close()
        return render_template('404.html'), 404

    # Get all lessons in this course (for the sidebar navigation)
    all_lessons = db.execute(
        'SELECT id, title, order_index FROM lessons '
        'WHERE course_id = ? ORDER BY order_index',
        (lesson_data['course_id'],)
    ).fetchall()

    # Create a session for this learner (using demo learner for now)
    # In a real app, we'd get the learner ID from their login session
    learner_id = 1  # demo_student
    cursor = db.execute(
        'INSERT INTO sessions (learner_id, lesson_id) VALUES (?, ?)',
        (learner_id, lesson_id)
    )
    session_id = cursor.lastrowid
    db.commit()

    db.close()
    return render_template(
        'lesson.html',
        lesson=dict(lesson_data),
        all_lessons=[dict(l) for l in all_lessons],
        session_id=session_id
    )
