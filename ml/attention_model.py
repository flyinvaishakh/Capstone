"""
ml/attention_model.py — ML Model for Attention Detection (scikit-learn)

Uses scikit-learn's Random Forest with proper evaluation pipeline:
- Stratified train/test split
- Classification report with precision/recall/F1
- Confusion matrix
- Feature importance via permutation
- Cross-validation
- Model serialization with joblib
"""

import os
import csv
import json
import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestClassifier, GradientBoostingClassifier
from sklearn.model_selection import train_test_split, cross_val_score, StratifiedKFold
from sklearn.metrics import (
    classification_report, confusion_matrix, accuracy_score
)
from sklearn.preprocessing import LabelEncoder
from sklearn.inspection import permutation_importance
import joblib


class AttentionModel:
    """
    ML model for classifying learner attention state.

    Predicts one of three states:
    - 'engaged':    Actively reading and learning
    - 'drifting':   Starting to lose focus
    - 'disengaged': Essentially stopped paying attention

    Uses an ensemble of Random Forest + Gradient Boosting for robust predictions.
    """

    FEATURE_NAMES = [
        'mouse_speed_avg',
        'mouse_speed_std',
        'mouse_distance',
        'scroll_speed_avg',
        'scroll_depth',
        'scroll_direction_changes',
        'click_count',
        'idle_time_ratio',
        'focus_changes',
        'time_on_page',
        'reading_speed',
    ]

    # Labels are dynamically mapped by sklearn's LabelEncoder (alphabetical order)
    # After fitting: classes_ = ['disengaged', 'drifting', 'engaged']

    def __init__(self):
        self.rf_model = RandomForestClassifier(
            n_estimators=100,
            max_depth=12,
            min_samples_split=5,
            min_samples_leaf=2,
            random_state=42,
            n_jobs=-1
        )
        self.gb_model = GradientBoostingClassifier(
            n_estimators=80,
            max_depth=6,
            learning_rate=0.1,
            random_state=42
        )
        self.label_encoder = LabelEncoder()
        self.is_trained = False
        self.accuracy = 0.0
        self.class_report = {}
        self.feature_importances = {}
        self.confusion_mat = None
        self.cv_scores = None

    def train(self, data_path):
        """Train the model on CSV dataset with full evaluation pipeline."""
        print("=" * 60)
        print("  TRAINING ATTENTION DETECTION MODEL (scikit-learn)")
        print("=" * 60)

        # Step 1: Load data
        print("\n[1/6] Loading dataset...")
        df = pd.read_csv(data_path)
        X = df[self.FEATURE_NAMES].values
        y_text = df['label'].values
        y = self.label_encoder.fit_transform(y_text)

        print(f"  Loaded {len(X)} samples with {len(self.FEATURE_NAMES)} features")
        print(f"  Class distribution:")
        for cls_name, count in zip(*np.unique(y_text, return_counts=True)):
            print(f"    {cls_name}: {count} samples")

        # Step 2: Stratified split
        print("\n[2/6] Stratified train/test split (80/20)...")
        X_train, X_test, y_train, y_test = train_test_split(
            X, y, test_size=0.2, random_state=42, stratify=y
        )
        print(f"  Training: {len(X_train)} | Test: {len(X_test)}")

        # Step 3: Train Random Forest
        print("\n[3/6] Training Random Forest (100 trees)...")
        self.rf_model.fit(X_train, y_train)
        rf_acc = self.rf_model.score(X_test, y_test)
        print(f"  Random Forest accuracy: {rf_acc:.1%}")

        # Step 4: Train Gradient Boosting
        print("\n[4/6] Training Gradient Boosting (80 estimators)...")
        self.gb_model.fit(X_train, y_train)
        gb_acc = self.gb_model.score(X_test, y_test)
        print(f"  Gradient Boosting accuracy: {gb_acc:.1%}")

        # Step 5: Ensemble evaluation
        print("\n[5/6] Evaluating ensemble model...")
        y_pred = self._ensemble_predict(X_test)
        self.accuracy = accuracy_score(y_test, y_pred)
        print(f"  Ensemble accuracy: {self.accuracy:.1%}")

        # Classification report
        class_names = list(self.label_encoder.classes_)
        report_dict = classification_report(
            y_test, y_pred,
            target_names=class_names,
            output_dict=True
        )
        report_str = classification_report(
            y_test, y_pred,
            target_names=class_names
        )
        print(f"\n{report_str}")

        # Store per-class metrics
        self.class_report = {}
        for cls_name in class_names:
            if cls_name in report_dict:
                self.class_report[cls_name] = {
                    'precision': round(report_dict[cls_name]['precision'], 4),
                    'recall': round(report_dict[cls_name]['recall'], 4),
                    'f1': round(report_dict[cls_name]['f1-score'], 4),
                    'support': int(report_dict[cls_name]['support']),
                }

        # Confusion matrix
        self.confusion_mat = confusion_matrix(y_test, y_pred).tolist()
        print("  Confusion Matrix:")
        cm = self.confusion_mat
        labels = class_names
        print(f"  {'':>12} {'Predicted':}")
        print(f"  {'':>12} {labels[0]:>10} {labels[1]:>10} {labels[2]:>10}")
        for i, row in enumerate(cm):
            print(f"  {labels[i]:>12} {row[0]:>10} {row[1]:>10} {row[2]:>10}")

        # Step 6: Cross-validation & Feature importances
        print("\n[6/6] Cross-validation & feature importances...")
        cv = StratifiedKFold(n_splits=5, shuffle=True, random_state=42)
        self.cv_scores = cross_val_score(self.rf_model, X, y, cv=cv, scoring='accuracy')
        print(f"  5-fold CV scores: {self.cv_scores}")
        print(f"  Mean CV accuracy: {self.cv_scores.mean():.1%} (+/- {self.cv_scores.std()*2:.1%})")

        # Feature importances (from Random Forest's built-in Gini importance)
        importances = self.rf_model.feature_importances_
        sorted_idx = np.argsort(importances)[::-1]

        print("\n  Feature Ranking:")
        for rank, idx in enumerate(sorted_idx, 1):
            bar = '#' * int(importances[idx] * 40)
            print(f"  {rank:>2}. {self.FEATURE_NAMES[idx]:<25} {importances[idx]:.4f} {bar}")

        self.feature_importances = {
            self.FEATURE_NAMES[i]: round(float(importances[i]), 4)
            for i in range(len(self.FEATURE_NAMES))
        }

        self.is_trained = True

        print(f"\n{'=' * 60}")
        print(f"  MODEL TRAINED SUCCESSFULLY")
        print(f"  Ensemble Accuracy: {self.accuracy:.1%}")
        print(f"  CV Accuracy: {self.cv_scores.mean():.1%}")
        print(f"{'=' * 60}")

        return {
            'accuracy': self.accuracy,
            'cv_mean': float(self.cv_scores.mean()),
            'cv_std': float(self.cv_scores.std()),
            'class_report': self.class_report,
            'feature_importances': self.feature_importances,
            'confusion_matrix': self.confusion_mat,
        }

    def _ensemble_predict(self, X):
        """Combine RF and GB predictions via soft voting."""
        rf_proba = self.rf_model.predict_proba(X)
        gb_proba = self.gb_model.predict_proba(X)
        avg_proba = (rf_proba + gb_proba) / 2
        return np.argmax(avg_proba, axis=1)

    def predict(self, features_dict):
        """
        Predict attention state from a feature dictionary.
        Returns state, confidence, and per-class probabilities.
        """
        if not self.is_trained:
            return {
                'state': 'unknown',
                'confidence': 0.0,
                'probabilities': {'engaged': 0.33, 'drifting': 0.33, 'disengaged': 0.34}
            }

        x = np.array([[features_dict.get(name, 0) for name in self.FEATURE_NAMES]])

        rf_proba = self.rf_model.predict_proba(x)
        gb_proba = self.gb_model.predict_proba(x)
        avg_proba = (rf_proba + gb_proba) / 2

        predicted_class = int(np.argmax(avg_proba[0]))
        confidence = float(avg_proba[0][predicted_class])

        # Use the label encoder's actual class names (alphabetical order)
        class_names = list(self.label_encoder.classes_)
        probabilities = {}
        for i, name in enumerate(class_names):
            probabilities[name] = round(float(avg_proba[0][i]), 3)

        return {
            'state': class_names[predicted_class],
            'confidence': round(confidence, 3),
            'probabilities': probabilities
        }

    def save(self, filepath):
        """Save model to disk using joblib."""
        os.makedirs(os.path.dirname(filepath), exist_ok=True)
        model_data = {
            'rf_model': self.rf_model,
            'gb_model': self.gb_model,
            'label_encoder': self.label_encoder,
            'feature_importances': self.feature_importances,
            'accuracy': self.accuracy,
            'class_report': self.class_report,
            'confusion_matrix': self.confusion_mat,
            'cv_scores': self.cv_scores.tolist() if self.cv_scores is not None else [],
            'is_trained': self.is_trained,
        }
        joblib.dump(model_data, filepath)
        print(f"Model saved to: {filepath}")

    def load(self, filepath):
        """Load a pre-trained model."""
        model_data = joblib.load(filepath)
        self.rf_model = model_data['rf_model']
        self.gb_model = model_data['gb_model']
        self.label_encoder = model_data['label_encoder']
        self.feature_importances = model_data['feature_importances']
        self.accuracy = model_data['accuracy']
        self.class_report = model_data['class_report']
        self.confusion_mat = model_data.get('confusion_matrix')
        self.cv_scores = np.array(model_data.get('cv_scores', []))
        self.is_trained = model_data['is_trained']
        print(f"Model loaded (accuracy: {self.accuracy:.1%})")


if __name__ == '__main__':
    model = AttentionModel()
    data_path = os.path.join(os.path.dirname(__file__), '..', 'data', 'training_data.csv')
    model_path = os.path.join(os.path.dirname(__file__), '..', 'data', 'attention_model.pkl')

    if not os.path.exists(data_path):
        print("Training data not found! Run generate_training_data.py first.")
    else:
        results = model.train(data_path)
        model.save(model_path)

        # Test prediction
        print("\n--- Sample Prediction ---")
        test_engaged = {
            'mouse_speed_avg': 150, 'mouse_speed_std': 30, 'mouse_distance': 5000,
            'scroll_speed_avg': 50, 'scroll_depth': 75, 'scroll_direction_changes': 2,
            'click_count': 5, 'idle_time_ratio': 0.1, 'focus_changes': 0,
            'time_on_page': 300, 'reading_speed': 200,
        }
        pred = model.predict(test_engaged)
        print(f"Engaged profile: {pred['state']} ({pred['confidence']:.0%})")

        test_drifting = {
            'mouse_speed_avg': 60, 'mouse_speed_std': 80, 'mouse_distance': 1500,
            'scroll_speed_avg': 150, 'scroll_depth': 40, 'scroll_direction_changes': 6,
            'click_count': 1, 'idle_time_ratio': 0.3, 'focus_changes': 3,
            'time_on_page': 120, 'reading_speed': 90,
        }
        pred = model.predict(test_drifting)
        print(f"Drifting profile: {pred['state']} ({pred['confidence']:.0%})")

        test_disengaged = {
            'mouse_speed_avg': 10, 'mouse_speed_std': 120, 'mouse_distance': 200,
            'scroll_speed_avg': 250, 'scroll_depth': 10, 'scroll_direction_changes': 12,
            'click_count': 0, 'idle_time_ratio': 0.7, 'focus_changes': 8,
            'time_on_page': 30, 'reading_speed': 20,
        }
        pred = model.predict(test_disengaged)
        print(f"Disengaged profile: {pred['state']} ({pred['confidence']:.0%})")
