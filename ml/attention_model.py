"""
ml/attention_model.py — ML Model for Attention Detection

=== WHAT IS THIS FILE? ===
This is the BRAIN of NeuroLearn. It contains the machine learning model
that predicts whether a learner is engaged, drifting, or disengaged.

=== WHAT ALGORITHM DO WE USE? ===
Random Forest Classifier.

WHY RANDOM FOREST?
1. Works well with small datasets (we have ~1500 samples)
2. Handles mixed feature types (speed, counts, ratios)
3. Doesn't need feature scaling (unlike neural networks or SVMs)
4. Provides feature importance (tells us which signals matter most)
5. Resistant to overfitting (the "forest" is many independent "trees")
6. Fast to train and predict (real-time capable)

=== HOW DOES RANDOM FOREST WORK? ===
Imagine you ask 100 different experts (decision trees) to analyze a
learner's behavior. Each expert looks at a random subset of features
and makes their own prediction. The final prediction is determined by
MAJORITY VOTE — whatever most experts agree on is the answer.

This is why it's called a "forest" — it's a collection of decision "trees."

Each decision tree works like a flowchart:
  Is mouse_speed_avg > 80? → Yes → Is idle_time_ratio < 0.2? → Yes → ENGAGED
                            → No  → Is focus_changes > 3?    → Yes → DISENGAGED
                                                              → No  → DRIFTING

But each tree sees different features and data, so they make independent
decisions. The forest combines them for a more robust prediction.

=== WHAT IS THE TRAINING PIPELINE? ===
1. Load the CSV dataset
2. Split into features (X) and labels (y)
3. Split into training set (80%) and test set (20%)
4. Train the Random Forest on the training set
5. Evaluate accuracy on the test set
6. Save the trained model to disk (serialize with joblib)
"""

import os
import csv
import json
import pickle
import math
from collections import Counter


class AttentionModel:
    """
    Machine Learning model for classifying learner attention state.

    This model predicts one of three states:
    - 'engaged':    Learner is actively reading and learning
    - 'drifting':   Learner is starting to lose focus
    - 'disengaged': Learner has essentially stopped paying attention
    """

    # The features our model expects (in this exact order)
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

    # Label encoding: convert text labels to numbers for the model
    LABEL_MAP = {'engaged': 0, 'drifting': 1, 'disengaged': 2}
    REVERSE_LABEL_MAP = {0: 'engaged', 1: 'drifting', 2: 'disengaged'}

    def __init__(self):
        """Initialize the model (not yet trained)."""
        # These will be populated during training
        self.trees = []          # List of decision trees
        self.n_trees = 50        # Number of trees in the forest
        self.max_depth = 10      # Maximum depth of each tree
        self.min_samples_split = 5  # Minimum samples to split a node
        self.feature_importances = {}  # How important each feature is
        self.is_trained = False
        self.accuracy = 0.0
        self.class_report = {}

    def train(self, data_path):
        """
        Train the model on a CSV dataset.

        TRAINING PIPELINE:
        1. Load data from CSV file
        2. Extract features (X) and labels (y)
        3. Split into train/test sets (80/20)
        4. Train Random Forest on training data
        5. Evaluate on test data
        6. Compute feature importances

        Args:
            data_path: Path to the training_data.csv file

        Returns:
            Dictionary with training results (accuracy, report, etc.)
        """
        print("=" * 50)
        print("  TRAINING ATTENTION DETECTION MODEL")
        print("=" * 50)

        # Step 1: Load data
        print("\n[1/5] Loading dataset...")
        X, y = self._load_data(data_path)
        print(f"  Loaded {len(X)} samples with {len(self.FEATURE_NAMES)} features")
        print(f"  Class distribution: {dict(Counter(y))}")

        # Step 2: Split into train/test
        print("\n[2/5] Splitting data (80% train, 20% test)...")
        X_train, X_test, y_train, y_test = self._train_test_split(X, y, test_ratio=0.2)
        print(f"  Training samples: {len(X_train)}")
        print(f"  Test samples: {len(X_test)}")

        # Step 3: Train the Random Forest
        print(f"\n[3/5] Training Random Forest ({self.n_trees} trees, max_depth={self.max_depth})...")
        self._fit(X_train, y_train)
        print(f"  Training complete!")

        # Step 4: Evaluate on test set
        print("\n[4/5] Evaluating on test set...")
        y_pred = [self._predict_one(x) for x in X_test]
        self.accuracy = sum(1 for a, b in zip(y_test, y_pred) if a == b) / len(y_test)
        print(f"  Accuracy: {self.accuracy:.1%}")

        # Compute per-class metrics
        self.class_report = self._classification_report(y_test, y_pred)
        print("\n  Per-class results:")
        print(f"  {'Class':<15} {'Precision':<12} {'Recall':<12} {'F1-Score':<12}")
        print(f"  {'-'*51}")
        for cls_name, metrics in self.class_report.items():
            print(f"  {cls_name:<15} {metrics['precision']:<12.2f} {metrics['recall']:<12.2f} {metrics['f1']:<12.2f}")

        # Step 5: Feature importances
        print("\n[5/5] Computing feature importances...")
        self._compute_feature_importances(X_train, y_train)
        sorted_features = sorted(self.feature_importances.items(), key=lambda x: x[1], reverse=True)
        print("\n  Feature Ranking:")
        for rank, (name, importance) in enumerate(sorted_features, 1):
            bar = '#' * int(importance * 50)
            print(f"  {rank}. {name:<25} {importance:.3f} {bar}")

        self.is_trained = True

        results = {
            'accuracy': self.accuracy,
            'class_report': self.class_report,
            'feature_importances': self.feature_importances,
            'n_train_samples': len(X_train),
            'n_test_samples': len(X_test),
        }

        print(f"\n{'=' * 50}")
        print(f"  MODEL TRAINED SUCCESSFULLY")
        print(f"  Overall Accuracy: {self.accuracy:.1%}")
        print(f"{'=' * 50}")

        return results

    def predict(self, features_dict):
        """
        Predict attention state from a feature dictionary.

        This is used in REAL-TIME during a learning session.
        The behavior tracker sends interaction data to the server,
        the server extracts features, and this function predicts
        the attention state.

        Args:
            features_dict: Dictionary with feature names as keys
                          and numerical values as values

        Returns:
            Dictionary with:
            - state: 'engaged', 'drifting', or 'disengaged'
            - confidence: How confident the model is (0.0 to 1.0)
            - probabilities: Per-class probability breakdown
        """
        if not self.is_trained:
            return {
                'state': 'unknown',
                'confidence': 0.0,
                'probabilities': {'engaged': 0.33, 'drifting': 0.33, 'disengaged': 0.34}
            }

        # Convert dict to feature vector (list in correct order)
        x = [features_dict.get(name, 0) for name in self.FEATURE_NAMES]

        # Get votes from all trees
        votes = [self._tree_predict(tree, x) for tree in self.trees]
        vote_counts = Counter(votes)
        total_votes = len(votes)

        # Predicted class = majority vote
        predicted_class = vote_counts.most_common(1)[0][0]
        confidence = vote_counts[predicted_class] / total_votes

        # Calculate per-class probabilities
        probabilities = {}
        for label_num, label_name in self.REVERSE_LABEL_MAP.items():
            probabilities[label_name] = round(vote_counts.get(label_num, 0) / total_votes, 3)

        return {
            'state': self.REVERSE_LABEL_MAP[predicted_class],
            'confidence': round(confidence, 3),
            'probabilities': probabilities
        }

    # ═══════════════════════════════════════════════════════
    #  INTERNAL: Data Loading
    # ═══════════════════════════════════════════════════════

    def _load_data(self, data_path):
        """Load features and labels from CSV."""
        X = []
        y = []

        with open(data_path, 'r', encoding='utf-8') as f:
            reader = csv.DictReader(f)
            for row in reader:
                features = [float(row[name]) for name in self.FEATURE_NAMES]
                label = self.LABEL_MAP[row['label']]
                X.append(features)
                y.append(label)

        return X, y

    def _train_test_split(self, X, y, test_ratio=0.2):
        """
        Split data into training and test sets.

        WHY SPLIT?
        If we test the model on the same data we trained it on,
        we can't tell if it actually LEARNED or just MEMORIZED.
        The test set is data the model has NEVER seen during training.
        """
        import random
        random.seed(42)

        # Create indices and shuffle them
        indices = list(range(len(X)))
        random.shuffle(indices)

        # Split at the test_ratio point
        split_point = int(len(indices) * (1 - test_ratio))
        train_idx = indices[:split_point]
        test_idx = indices[split_point:]

        X_train = [X[i] for i in train_idx]
        X_test = [X[i] for i in test_idx]
        y_train = [y[i] for i in train_idx]
        y_test = [y[i] for i in test_idx]

        return X_train, X_test, y_train, y_test

    # ═══════════════════════════════════════════════════════
    #  INTERNAL: Random Forest Implementation
    # ═══════════════════════════════════════════════════════

    def _fit(self, X, y):
        """Train the Random Forest by building multiple decision trees."""
        import random
        self.trees = []

        for i in range(self.n_trees):
            # Bootstrap sampling: randomly sample WITH replacement
            # Each tree sees a slightly different subset of data
            indices = [random.randint(0, len(X) - 1) for _ in range(len(X))]
            X_boot = [X[j] for j in indices]
            y_boot = [y[j] for j in indices]

            # Select random subset of features for this tree
            n_features = max(1, int(math.sqrt(len(self.FEATURE_NAMES))))
            feature_indices = random.sample(range(len(self.FEATURE_NAMES)), n_features)

            # Build the tree
            tree = self._build_tree(X_boot, y_boot, feature_indices, depth=0)
            self.trees.append(tree)

    def _build_tree(self, X, y, feature_indices, depth):
        """
        Recursively build a decision tree.

        A decision tree is built by finding the BEST SPLIT at each node.
        The best split is the one that most cleanly separates the classes.
        """
        # Base cases: stop splitting
        if depth >= self.max_depth or len(set(y)) == 1 or len(y) < self.min_samples_split:
            # Return a leaf node with the majority class
            return {'leaf': True, 'class': Counter(y).most_common(1)[0][0]}

        # Find the best split
        best_split = self._find_best_split(X, y, feature_indices)

        if best_split is None:
            return {'leaf': True, 'class': Counter(y).most_common(1)[0][0]}

        # Split data according to the best feature and threshold
        left_X, left_y, right_X, right_y = [], [], [], []
        for i in range(len(X)):
            if X[i][best_split['feature']] <= best_split['threshold']:
                left_X.append(X[i])
                left_y.append(y[i])
            else:
                right_X.append(X[i])
                right_y.append(y[i])

        # Don't split if one side is empty
        if not left_y or not right_y:
            return {'leaf': True, 'class': Counter(y).most_common(1)[0][0]}

        # Recursively build left and right subtrees
        return {
            'leaf': False,
            'feature': best_split['feature'],
            'threshold': best_split['threshold'],
            'left': self._build_tree(left_X, left_y, feature_indices, depth + 1),
            'right': self._build_tree(right_X, right_y, feature_indices, depth + 1),
        }

    def _find_best_split(self, X, y, feature_indices):
        """
        Find the best feature and threshold to split on.

        Uses Gini impurity to measure split quality.
        Gini = 0 means perfectly pure (all same class).
        Gini = 0.5 means maximum impurity (50/50 split).
        """
        best_gini = float('inf')
        best_split = None

        for feat_idx in feature_indices:
            values = sorted(set(x[feat_idx] for x in X))

            # Try splitting at each unique value
            for i in range(len(values) - 1):
                threshold = (values[i] + values[i + 1]) / 2

                left_y = [y[j] for j in range(len(X)) if X[j][feat_idx] <= threshold]
                right_y = [y[j] for j in range(len(X)) if X[j][feat_idx] > threshold]

                if not left_y or not right_y:
                    continue

                # Weighted Gini impurity
                gini = (len(left_y) * self._gini(left_y) + len(right_y) * self._gini(right_y)) / len(y)

                if gini < best_gini:
                    best_gini = gini
                    best_split = {'feature': feat_idx, 'threshold': threshold, 'gini': gini}

        return best_split

    def _gini(self, y):
        """
        Calculate Gini impurity.

        Gini impurity measures how "mixed" a set of labels is.
        Pure set (all same class): Gini = 0
        Maximum impurity (50/50): Gini = 0.5
        """
        counts = Counter(y)
        total = len(y)
        return 1 - sum((count / total) ** 2 for count in counts.values())

    def _tree_predict(self, tree, x):
        """Traverse a single tree to make a prediction."""
        if tree['leaf']:
            return tree['class']

        if x[tree['feature']] <= tree['threshold']:
            return self._tree_predict(tree['left'], x)
        else:
            return self._tree_predict(tree['right'], x)

    def _predict_one(self, x):
        """Predict using the full forest (majority vote)."""
        votes = [self._tree_predict(tree, x) for tree in self.trees]
        return Counter(votes).most_common(1)[0][0]

    # ═══════════════════════════════════════════════════════
    #  INTERNAL: Evaluation Metrics
    # ═══════════════════════════════════════════════════════

    def _classification_report(self, y_true, y_pred):
        """
        Calculate precision, recall, and F1-score for each class.

        PRECISION: Of all predictions for class X, how many were correct?
        RECALL:    Of all actual class X samples, how many did we find?
        F1-SCORE:  Harmonic mean of precision and recall (balanced metric)
        """
        report = {}
        for label_num, label_name in self.REVERSE_LABEL_MAP.items():
            # True Positives: correctly predicted as this class
            tp = sum(1 for t, p in zip(y_true, y_pred) if t == label_num and p == label_num)
            # False Positives: incorrectly predicted as this class
            fp = sum(1 for t, p in zip(y_true, y_pred) if t != label_num and p == label_num)
            # False Negatives: missed (should have been this class)
            fn = sum(1 for t, p in zip(y_true, y_pred) if t == label_num and p != label_num)

            precision = tp / (tp + fp) if (tp + fp) > 0 else 0
            recall = tp / (tp + fn) if (tp + fn) > 0 else 0
            f1 = 2 * precision * recall / (precision + recall) if (precision + recall) > 0 else 0

            report[label_name] = {
                'precision': round(precision, 4),
                'recall': round(recall, 4),
                'f1': round(f1, 4),
                'support': tp + fn  # Total actual samples for this class
            }

        return report

    def _compute_feature_importances(self, X, y):
        """
        Estimate feature importances by permutation.

        HOW IT WORKS:
        For each feature, we randomly shuffle its values and see how much
        accuracy drops. If accuracy drops a lot, that feature was important.
        If it barely changes, the feature wasn't contributing much.
        """
        import random

        base_accuracy = sum(1 for i in range(len(X)) if self._predict_one(X[i]) == y[i]) / len(X)

        importances = {}
        for feat_idx, feat_name in enumerate(self.FEATURE_NAMES):
            # Shuffle this feature's values
            shuffled_X = [row[:] for row in X]  # Deep copy
            values = [row[feat_idx] for row in shuffled_X]
            random.shuffle(values)
            for i, val in enumerate(values):
                shuffled_X[i][feat_idx] = val

            # Measure accuracy with shuffled feature
            shuffled_accuracy = sum(1 for i in range(len(shuffled_X))
                                     if self._predict_one(shuffled_X[i]) == y[i]) / len(X)

            # Importance = how much accuracy dropped
            importances[feat_name] = max(0, round(base_accuracy - shuffled_accuracy, 4))

        # Normalize to sum to 1
        total = sum(importances.values())
        if total > 0:
            importances = {k: round(v / total, 4) for k, v in importances.items()}

        self.feature_importances = importances

    # ═══════════════════════════════════════════════════════
    #  MODEL PERSISTENCE (Save/Load)
    # ═══════════════════════════════════════════════════════

    def save(self, filepath):
        """
        Save the trained model to disk.

        We use Python's pickle module to serialize the model object.
        This means we can train once and load the model later without
        retraining (training takes time, prediction should be instant).
        """
        os.makedirs(os.path.dirname(filepath), exist_ok=True)

        model_data = {
            'trees': self.trees,
            'n_trees': self.n_trees,
            'max_depth': self.max_depth,
            'feature_importances': self.feature_importances,
            'accuracy': self.accuracy,
            'class_report': self.class_report,
            'is_trained': self.is_trained,
        }

        with open(filepath, 'wb') as f:
            pickle.dump(model_data, f)

        print(f"Model saved to: {filepath}")

    def load(self, filepath):
        """
        Load a previously trained model from disk.

        This is what happens when the Flask server starts — it loads
        the pre-trained model so predictions are instant.
        """
        with open(filepath, 'rb') as f:
            model_data = pickle.load(f)

        self.trees = model_data['trees']
        self.n_trees = model_data['n_trees']
        self.max_depth = model_data['max_depth']
        self.feature_importances = model_data['feature_importances']
        self.accuracy = model_data['accuracy']
        self.class_report = model_data['class_report']
        self.is_trained = model_data['is_trained']

        print(f"Model loaded from: {filepath} (accuracy: {self.accuracy:.1%})")


# ═══════════════════════════════════════════════════════
#  STANDALONE: Train the model from command line
# ═══════════════════════════════════════════════════════
if __name__ == '__main__':
    # When you run: python ml/attention_model.py
    # It trains the model and saves it

    model = AttentionModel()

    data_path = os.path.join(os.path.dirname(__file__), '..', 'data', 'training_data.csv')
    model_path = os.path.join(os.path.dirname(__file__), '..', 'data', 'attention_model.pkl')

    # Check if training data exists
    if not os.path.exists(data_path):
        print("Training data not found! Run generate_training_data.py first.")
        print(f"Expected path: {data_path}")
    else:
        # Train the model
        results = model.train(data_path)

        # Save the trained model
        model.save(model_path)

        # Test a sample prediction
        print("\n--- Testing a prediction ---")
        test_features = {
            'mouse_speed_avg': 150,
            'mouse_speed_std': 30,
            'mouse_distance': 5000,
            'scroll_speed_avg': 50,
            'scroll_depth': 75,
            'scroll_direction_changes': 2,
            'click_count': 5,
            'idle_time_ratio': 0.1,
            'focus_changes': 0,
            'time_on_page': 300,
            'reading_speed': 200,
        }
        prediction = model.predict(test_features)
        print(f"Prediction: {prediction['state']} (confidence: {prediction['confidence']:.1%})")
        print(f"Probabilities: {prediction['probabilities']}")
