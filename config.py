"""
config.py — Configuration for the NeuroLearn application.

WHY THIS FILE EXISTS:
Instead of scattering settings (database path, secret keys, debug flags)
throughout the code, we centralize them here. This makes it easy to change
settings in one place and keeps the rest of the code clean.

HOW IT WORKS:
- We define a Config class with default settings.
- The Flask app loads this class at startup.
- SECRET_KEY is used by Flask to sign session cookies (security).
- DATABASE_PATH tells our app where to store the SQLite database file.
"""

import os

# os.path.abspath gets the full path to the directory this file is in.
# This ensures our paths work correctly no matter where we run the app from.
BASE_DIR = os.path.abspath(os.path.dirname(__file__))


class Config:
    """Application configuration settings."""

    # SECRET_KEY: Flask uses this to cryptographically sign session cookies.
    # In production, this should be a random, unguessable string.
    # For development, this placeholder is fine.
    SECRET_KEY = 'neurolearn-dev-secret-key-change-in-production'

    # DATABASE_PATH: Where our SQLite database file will be stored.
    # os.path.join combines the base directory with 'data/neurolearn.db'
    # so the database lives inside a 'data' folder in our project.
    DATABASE_PATH = os.path.join(BASE_DIR, 'data', 'neurolearn.db')

    # DEBUG: When True, Flask shows detailed error pages and auto-reloads
    # when you change code. Turn this OFF in production.
    DEBUG = True
