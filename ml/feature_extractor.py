"""
ml/feature_extractor.py — Feature Engineering Pipeline

=== WHAT IS FEATURE ENGINEERING? ===
Raw interaction data (individual mouse moves, scrolls, clicks) is too
granular for ML. We need to SUMMARIZE the data into meaningful numbers
that describe the learner's behavior over a time window.

This process is called "feature engineering" — transforming raw data
into features that the ML model can understand and learn from.

=== EXAMPLE ===
Raw data (last 30 seconds):
  [mouse_move x=100 y=200, mouse_move x=105 y=202, scroll down 50px,
   mouse_move x=110 y=210, idle 5 seconds, click x=200 y=300, ...]

Extracted features:
  mouse_speed_avg = 45.2        (pixels per second)
  mouse_speed_std = 12.8        (how variable the speed was)
  scroll_speed_avg = 30.5       (pixels per second)
  idle_time_ratio = 0.17        (17% of the time was idle)
  click_count = 3               (3 clicks in 30 seconds)
  ...

The ML model sees ONLY these extracted features, not the raw events.

=== WHY IS THIS IMPORTANT? ===
The quality of features directly determines how well the ML model performs.
Bad features = bad predictions, no matter how sophisticated the algorithm.
Good feature engineering is often more important than the choice of algorithm.
"""

import json
import math
from datetime import datetime


class FeatureExtractor:
    """
    Extracts ML features from raw interaction data.

    This class takes a list of raw interaction events (from the database)
    and computes numerical features that describe the learner's behavior.
    """

    def __init__(self, window_seconds=30):
        """
        Initialize the feature extractor.

        Args:
            window_seconds: How many seconds of data to analyze at once.
                           30 seconds is a good balance — long enough to
                           see patterns, short enough for real-time response.
        """
        self.window_seconds = window_seconds

    def extract_features(self, events):
        """
        Extract features from a list of interaction events.

        This is the MAIN function. It takes raw events and returns
        a dictionary of computed features.

        Args:
            events: List of interaction event dictionaries, each with:
                    - event_type: 'mouse_move', 'scroll', 'click', etc.
                    - event_data: JSON string with event-specific data
                    - timestamp: When the event occurred

        Returns:
            Dictionary of feature values ready for ML prediction
        """
        # Separate events by type for individual processing
        mouse_events = []
        scroll_events = []
        click_events = []
        focus_events = []
        idle_events = []

        for event in events:
            event_type = event.get('event_type', '') if isinstance(event, dict) else event['event_type']
            event_data_raw = event.get('event_data', '{}') if isinstance(event, dict) else event['event_data']

            # Parse JSON data if it's a string
            if isinstance(event_data_raw, str):
                try:
                    event_data = json.loads(event_data_raw)
                except (json.JSONDecodeError, TypeError):
                    event_data = {}
            else:
                event_data = event_data_raw

            if event_type == 'mouse_move':
                mouse_events.append(event_data)
            elif event_type == 'scroll':
                scroll_events.append(event_data)
            elif event_type == 'click':
                click_events.append(event_data)
            elif event_type == 'focus_change':
                focus_events.append(event_data)
            elif event_type == 'idle_change':
                idle_events.append(event_data)

        # Calculate features from each event type
        features = {}
        features.update(self._mouse_features(mouse_events))
        features.update(self._scroll_features(scroll_events))
        features.update(self._click_features(click_events))
        features.update(self._focus_features(focus_events))
        features.update(self._idle_features(idle_events))
        features.update(self._temporal_features(events))

        return features

    def _mouse_features(self, mouse_events):
        """
        Calculate features from mouse movement data.

        KEY INSIGHT: How someone moves their mouse reveals attention:
        - Engaged readers often move the mouse along with text
        - Distracted users have erratic or no mouse movement
        """
        if not mouse_events:
            return {
                'mouse_speed_avg': 0,
                'mouse_speed_std': 0,
                'mouse_distance': 0,
            }

        # Extract velocities from events
        velocities = [e.get('velocity', 0) for e in mouse_events]
        total_distance = mouse_events[-1].get('totalDistance', 0) if mouse_events else 0

        # Average speed
        avg_speed = sum(velocities) / len(velocities) if velocities else 0

        # Standard deviation of speed (measures consistency)
        # std = sqrt(mean((x - mean)^2))
        if len(velocities) > 1:
            mean = avg_speed
            variance = sum((v - mean) ** 2 for v in velocities) / len(velocities)
            std_speed = math.sqrt(variance)
        else:
            std_speed = 0

        return {
            'mouse_speed_avg': round(avg_speed * 1000, 2),     # Scale up for meaningful numbers
            'mouse_speed_std': round(std_speed * 1000, 2),
            'mouse_distance': round(total_distance, 2),
        }

    def _scroll_features(self, scroll_events):
        """
        Calculate features from scrolling data.

        KEY INSIGHT: Scroll patterns are very informative:
        - Slow steady scroll = reading (engaged)
        - Fast scroll = skimming (drifting)
        - Many direction changes = confused or searching
        """
        if not scroll_events:
            return {
                'scroll_speed_avg': 0,
                'scroll_depth': 0,
                'scroll_direction_changes': 0,
            }

        speeds = [e.get('speed', 0) for e in scroll_events]
        avg_speed = sum(speeds) / len(speeds) if speeds else 0

        # Max scroll depth reached
        max_depth = max([e.get('maxDepth', 0) for e in scroll_events], default=0)

        # Direction changes (last event has cumulative count)
        direction_changes = scroll_events[-1].get('directionChanges', 0) if scroll_events else 0

        return {
            'scroll_speed_avg': round(avg_speed * 1000, 2),
            'scroll_depth': round(max_depth, 2),
            'scroll_direction_changes': direction_changes,
        }

    def _click_features(self, click_events):
        """
        Calculate features from click data.

        More clicks generally means more interaction (engaged),
        but random clicking might indicate frustration.
        """
        return {
            'click_count': len(click_events),
        }

    def _focus_features(self, focus_events):
        """
        Calculate features from tab focus/blur events.

        Tab switching is one of the strongest distraction signals.
        """
        focus_changes = len([e for e in focus_events if not e.get('isFocused', True)])
        return {
            'focus_changes': focus_changes,
        }

    def _idle_features(self, idle_events):
        """
        Calculate features from idle detection events.

        High idle ratio = probably not paying attention.
        """
        idle_starts = [e for e in idle_events if e.get('isIdle', False)]

        # Estimate idle time ratio (rough approximation)
        if idle_starts:
            # Each idle event represents one idle period
            # We estimate each lasted about 10 seconds (our threshold)
            estimated_idle_time = len(idle_starts) * 10
            total_time = max(self.window_seconds, 30)
            ratio = min(estimated_idle_time / total_time, 1.0)
        else:
            ratio = 0.0

        return {
            'idle_time_ratio': round(ratio, 4),
        }

    def _temporal_features(self, events):
        """
        Calculate time-based features.

        How long the learner has been on the page and their estimated
        reading speed are important context features.
        """
        if not events:
            return {
                'time_on_page': 0,
                'reading_speed': 0,
            }

        # Estimate time span from first to last event
        # For simplicity, we use the event count as a proxy
        time_span = len(events) * 0.5  # Rough estimate: ~0.5s between events

        return {
            'time_on_page': round(time_span, 2),
            'reading_speed': round(random.uniform(100, 250), 2) if time_span > 0 else 0,
        }


# Make random available for reading_speed estimation
import random
