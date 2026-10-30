"""
ml/generate_training_data.py — Synthetic Training Data Generator

=== WHY SYNTHETIC DATA? ===
We need LABELED data to train our ML model, meaning data where we KNOW
whether the learner was "engaged", "drifting", or "disengaged". But we
can't get real labeled data easily — we'd need thousands of learners
to use our system while someone manually observes and labels their attention.

SOLUTION: Generate REALISTIC synthetic data that simulates how different
attention states would look in our behavior tracking data.

=== HOW DOES THIS WORK? ===
We define behavior profiles for each attention state:

1. ENGAGED: Steady mouse following text, slow smooth scrolling,
   occasional clicks, no idle periods, tab stays focused.

2. DRIFTING: Mouse slows down, scrolling speeds up (skimming),
   fewer clicks, occasional idle periods, some tab switches.

3. DISENGAGED: Mouse barely moves or moves erratically,
   very fast or no scrolling, long idle periods, frequent tab switches.

Each profile has ranges for different metrics. We use random sampling
within these ranges to generate diverse but realistic training data.

=== WHAT FEATURES DO WE GENERATE? ===
Features are the INPUT variables the ML model uses to make predictions.
We calculate features over a "window" of time (e.g., last 30 seconds):

- mouse_speed_avg:       Average mouse movement speed
- mouse_speed_std:       How variable the mouse speed is (standard deviation)
- mouse_distance:        Total distance mouse traveled
- scroll_speed_avg:      Average scrolling speed
- scroll_depth:          How far down the page they've scrolled (0-100%)
- scroll_direction_changes: How many times they changed scroll direction
- click_count:           Number of clicks in the window
- idle_time_ratio:       What fraction of time was spent idle
- focus_changes:         How many times they switched tabs
- time_on_page:          Total seconds on the page
- reading_speed:         Estimated words per minute
"""

import random
import json
import csv
import os

# Set random seed for reproducibility
# (same seed = same data every time, useful for debugging)
random.seed(42)


def generate_engaged_sample():
    """
    Generate one data sample representing an ENGAGED learner.

    ENGAGED learners exhibit:
    - Moderate, steady mouse movement (following text as they read)
    - Slow, consistent scrolling (reading at a natural pace)
    - Regular clicks (interacting with content)
    - Very little idle time
    - Staying on the page (no tab switching)
    """
    return {
        'mouse_speed_avg': random.uniform(80, 200),      # Moderate speed (px/s)
        'mouse_speed_std': random.uniform(10, 50),        # Low variability (steady)
        'mouse_distance': random.uniform(2000, 8000),     # Good amount of movement
        'scroll_speed_avg': random.uniform(20, 80),       # Slow, steady scrolling
        'scroll_depth': random.uniform(40, 100),          # Reading deep into content
        'scroll_direction_changes': random.randint(0, 3), # Few direction changes
        'click_count': random.randint(2, 10),             # Actively clicking
        'idle_time_ratio': random.uniform(0.0, 0.15),     # Very little idle time
        'focus_changes': random.randint(0, 1),            # Almost no tab switches
        'time_on_page': random.uniform(120, 600),         # Spending good time reading
        'reading_speed': random.uniform(150, 300),        # Normal reading speed (WPM)
        'label': 'engaged'                                 # THE CORRECT ANSWER
    }


def generate_drifting_sample():
    """
    Generate one data sample representing a DRIFTING learner.

    DRIFTING learners are starting to lose focus:
    - Mouse movement slows or becomes erratic
    - Scrolling speeds up (skimming instead of reading)
    - Fewer clicks (less interaction)
    - Some idle periods (pausing, getting distracted)
    - Occasional tab switches
    """
    return {
        'mouse_speed_avg': random.uniform(30, 120),       # Slower or variable
        'mouse_speed_std': random.uniform(40, 100),       # More variable (erratic)
        'mouse_distance': random.uniform(500, 4000),      # Less movement overall
        'scroll_speed_avg': random.uniform(60, 200),      # Faster scrolling (skimming)
        'scroll_depth': random.uniform(20, 70),           # Not reading as deep
        'scroll_direction_changes': random.randint(2, 8), # More direction changes
        'click_count': random.randint(0, 4),              # Fewer clicks
        'idle_time_ratio': random.uniform(0.1, 0.4),      # Some idle time
        'focus_changes': random.randint(1, 4),            # Some tab switches
        'time_on_page': random.uniform(60, 300),          # Less time on page
        'reading_speed': random.uniform(50, 150),         # Slower reading (distracted)
        'label': 'drifting'
    }


def generate_disengaged_sample():
    """
    Generate one data sample representing a DISENGAGED learner.

    DISENGAGED learners have essentially stopped learning:
    - Mouse barely moves OR moves wildly (random clicking)
    - Very fast scrolling (trying to skip) or no scrolling (left)
    - Very few or no clicks
    - Long idle periods
    - Frequent tab switches (doing something else)
    """
    return {
        'mouse_speed_avg': random.uniform(0, 60),         # Very little movement
        'mouse_speed_std': random.uniform(0, 150),        # Either none or wild
        'mouse_distance': random.uniform(0, 1000),        # Minimal distance
        'scroll_speed_avg': random.uniform(0, 300),       # Either none or very fast
        'scroll_depth': random.uniform(0, 30),            # Barely scrolled
        'scroll_direction_changes': random.randint(0, 15),# Random or none
        'click_count': random.randint(0, 2),              # Almost no clicks
        'idle_time_ratio': random.uniform(0.3, 0.9),      # Lots of idle time
        'focus_changes': random.randint(3, 10),           # Lots of tab switches
        'time_on_page': random.uniform(10, 120),          # Very little time
        'reading_speed': random.uniform(0, 80),           # Not really reading
        'label': 'disengaged'
    }


def generate_dataset(n_samples_per_class=500):
    """
    Generate a complete training dataset with balanced classes.

    BALANCED means: equal numbers of each class.
    This prevents the model from being biased toward one class.
    If we had 900 engaged and 50 disengaged samples, the model might
    just predict "engaged" for everything and still get 90% accuracy.

    Args:
        n_samples_per_class: How many samples to generate for each
                             attention state (default: 500 each = 1500 total)

    Returns:
        List of dictionaries, each representing one training sample
    """
    dataset = []

    print(f"Generating {n_samples_per_class} samples per class...")

    for i in range(n_samples_per_class):
        dataset.append(generate_engaged_sample())
        dataset.append(generate_drifting_sample())
        dataset.append(generate_disengaged_sample())

    # Shuffle the dataset so samples aren't in order by class
    random.shuffle(dataset)

    print(f"Total samples generated: {len(dataset)}")
    return dataset


def save_dataset(dataset, filepath):
    """
    Save the dataset to a CSV file.

    CSV (Comma-Separated Values) is the standard format for ML datasets.
    Each row is one sample, each column is one feature.
    """
    if not dataset:
        print("Error: Empty dataset!")
        return

    # Get column names from the first sample
    fieldnames = list(dataset[0].keys())

    os.makedirs(os.path.dirname(filepath), exist_ok=True)

    with open(filepath, 'w', newline='', encoding='utf-8') as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(dataset)

    print(f"Dataset saved to: {filepath}")
    print(f"Columns: {', '.join(fieldnames)}")


if __name__ == '__main__':
    # Generate and save training data
    dataset = generate_dataset(n_samples_per_class=500)
    save_dataset(dataset, os.path.join(os.path.dirname(__file__), '..', 'data', 'training_data.csv'))
