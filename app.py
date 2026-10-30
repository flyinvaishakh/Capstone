"""
app.py — Main entry point for the NeuroLearn application.

=== WHAT IS FLASK? ===
Flask is a Python "web framework" — it handles the boring plumbing of
web development so you can focus on your actual application logic.

When you run this file, Flask starts a web server on your computer.
Anyone on the same network can visit http://your-ip:5000 to use NeuroLearn.

=== HOW DOES A WEB SERVER WORK? ===
1. User types a URL in their browser (e.g., http://localhost:5000/courses)
2. Browser sends an HTTP request to the server
3. Flask receives the request and finds the matching route function
4. The function runs, generates HTML, and returns it
5. Flask sends the HTML back to the browser
6. Browser renders the HTML and displays the page

=== HOW TO RUN THIS FILE ===
  1. Open a terminal in the project directory
  2. Install dependencies: pip install -r requirements.txt
  3. Run the app: python app.py
  4. Open your browser to: http://localhost:5000
"""

from flask import Flask
from flask_cors import CORS
from config import Config
from database import init_db, seed_sample_data


def create_app():
    """
    Application Factory Pattern.

    WHY A FACTORY?
    Instead of creating the Flask app at the module level (global), we wrap
    it in a function. This pattern is recommended because:
    1. We can create multiple instances for testing
    2. Configuration is applied cleanly
    3. Extensions are initialized properly

    Returns:
        A configured Flask application instance
    """
    # Create the Flask application
    # __name__ tells Flask where to find templates and static files
    app = Flask(__name__)

    # Load our configuration settings from config.py
    app.config.from_object(Config)

    # Enable CORS (Cross-Origin Resource Sharing)
    # This allows our JavaScript frontend to make API requests to our backend
    # Without CORS, the browser would block these requests for security
    CORS(app)

    # Initialize the database (creates tables if they don't exist)
    with app.app_context():
        init_db(app.config['DATABASE_PATH'])
        seed_sample_data(app.config['DATABASE_PATH'])

    # Register our route Blueprints
    from routes.pages import pages_bp
    from routes.api import api_bp
    from routes.dashboard import dashboard_bp
    app.register_blueprint(pages_bp)
    app.register_blueprint(api_bp)
    app.register_blueprint(dashboard_bp)

    return app


# This block only runs when you execute "python app.py" directly
# It does NOT run when another file imports this module
if __name__ == '__main__':
    app = create_app()

    print("\n" + "=" * 50)
    print("  NeuroLearn is running!")
    print("  Open: http://localhost:5000")
    print("=" * 50 + "\n")

    # Start the development server
    # host='0.0.0.0' makes it accessible from other devices on the network
    # debug=True enables auto-reload when you change code
    app.run(host='0.0.0.0', port=5000, debug=True)
