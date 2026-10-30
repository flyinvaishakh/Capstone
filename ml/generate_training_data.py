"""
ml/generate_training_data.py — Synthetic Training Data Generator (Enhanced)

Generates realistic training data with OVERLAPPING distributions so the
ML model achieves realistic accuracy (85-95%) instead of unrealistic 100%.

Real-world learner behaviors overlap — a drifting learner might scroll
slowly (like an engaged one) or click occasionally. This makes the
classification problem non-trivial and demonstrates genuine ML value.
"""

import random
import csv
import os
import math

random.seed(42)


def add_noise(value, noise_pct=0.15):
    """Add random noise to a value (makes distributions overlap)."""
    noise = value * random.uniform(-noise_pct, noise_pct)
    return value + noise


def generate_engaged_sample():
    """Engaged: steady mouse, slow scroll, active clicks, focused."""
    return {
        'mouse_speed_avg': add_noise(random.gauss(140, 40)),
        'mouse_speed_std': add_noise(random.gauss(30, 15)),
        'mouse_distance': add_noise(random.gauss(5000, 2000)),
        'scroll_speed_avg': add_noise(random.gauss(50, 25)),
        'scroll_depth': max(10, min(100, random.gauss(70, 20))),
        'scroll_direction_changes': max(0, int(random.gauss(2, 1.5))),
        'click_count': max(0, int(random.gauss(6, 3))),
        'idle_time_ratio': max(0, min(1, random.gauss(0.08, 0.06))),
        'focus_changes': max(0, int(random.gauss(0.5, 0.8))),
        'time_on_page': max(30, random.gauss(300, 120)),
        'reading_speed': max(50, random.gauss(220, 60)),
        'label': 'engaged'
    }


def generate_drifting_sample():
    """Drifting: erratic mouse, faster scroll, fewer clicks, some idle."""
    return {
        'mouse_speed_avg': add_noise(random.gauss(75, 35)),
        'mouse_speed_std': add_noise(random.gauss(70, 25)),
        'mouse_distance': add_noise(random.gauss(2000, 1200)),
        'scroll_speed_avg': add_noise(random.gauss(130, 50)),
        'scroll_depth': max(5, min(100, random.gauss(45, 20))),
        'scroll_direction_changes': max(0, int(random.gauss(5, 2.5))),
        'click_count': max(0, int(random.gauss(2, 1.5))),
        'idle_time_ratio': max(0, min(1, random.gauss(0.25, 0.12))),
        'focus_changes': max(0, int(random.gauss(2.5, 1.5))),
        'time_on_page': max(20, random.gauss(150, 80)),
        'reading_speed': max(20, random.gauss(100, 40)),
        'label': 'drifting'
    }


def generate_disengaged_sample():
    """Disengaged: minimal mouse, fast/no scroll, long idle, tab switching."""
    return {
        'mouse_speed_avg': add_noise(max(0, random.gauss(25, 20))),
        'mouse_speed_std': add_noise(max(0, random.gauss(90, 50))),
        'mouse_distance': add_noise(max(0, random.gauss(400, 350))),
        'scroll_speed_avg': add_noise(max(0, random.gauss(200, 100))),
        'scroll_depth': max(0, min(100, random.gauss(15, 12))),
        'scroll_direction_changes': max(0, int(random.gauss(8, 5))),
        'click_count': max(0, int(random.gauss(0.8, 1))),
        'idle_time_ratio': max(0, min(1, random.gauss(0.55, 0.2))),
        'focus_changes': max(0, int(random.gauss(6, 3))),
        'time_on_page': max(5, random.gauss(50, 35)),
        'reading_speed': max(0, random.gauss(35, 25)),
        'label': 'disengaged'
    }


def generate_dataset(n_samples_per_class=600):
    """Generate balanced dataset with overlapping distributions."""
    dataset = []
    generators = [generate_engaged_sample, generate_drifting_sample, generate_disengaged_sample]

    print(f"Generating {n_samples_per_class} samples per class...")
    for gen in generators:
        for _ in range(n_samples_per_class):
            sample = gen()
            # Ensure no negative values
            for key in sample:
                if key != 'label' and isinstance(sample[key], (int, float)):
                    sample[key] = max(0, sample[key])
            dataset.append(sample)

    random.shuffle(dataset)
    print(f"Total samples: {len(dataset)}")
    return dataset


def save_dataset(dataset, filepath):
    """Save dataset to CSV."""
    if not dataset:
        return
    fieldnames = list(dataset[0].keys())
    os.makedirs(os.path.dirname(filepath), exist_ok=True)
    with open(filepath, 'w', newline='', encoding='utf-8') as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        for row in dataset:
            # Round all numeric values
            clean_row = {}
            for k, v in row.items():
                if isinstance(v, float):
                    clean_row[k] = round(v, 4)
                else:
                    clean_row[k] = v
            writer.writerow(clean_row)
    print(f"Dataset saved to: {filepath}")


if __name__ == '__main__':
    dataset = generate_dataset(n_samples_per_class=600)
    save_dataset(dataset, os.path.join(os.path.dirname(__file__), '..', 'data', 'training_data.csv'))
