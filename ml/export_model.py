"""
ml/export_model.py — Export trained scikit-learn ensemble (RF + GB) to JSON
for fast, zero-dependency inference in Node.js.
"""

import json
import os
import sys
import joblib
import numpy as np

# Ensure local imports work regardless of cwd
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from ml.attention_model import AttentionModel


def export_tree(tree):
    """Serialize a scikit-learn DecisionTreeRegressor/Classifier tree_ to compact JSON."""
    t = tree.tree_
    return {
        "children_left": t.children_left.tolist(),
        "children_right": t.children_right.tolist(),
        "feature": t.feature.tolist(),
        "threshold": [round(float(v), 8) for v in t.threshold.tolist()],
        "value": t.value.reshape(t.node_count, -1).tolist(),
    }


def main():
    base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    pkl_path = os.path.join(base_dir, "data", "attention_model.pkl")
    out_path = os.path.join(base_dir, "server", "ml", "attention_model.json")

    if not os.path.exists(pkl_path):
        print("Model .pkl not found, training first...")
        data_path = os.path.join(base_dir, "data", "training_data.csv")
        model = AttentionModel()
        model.train(data_path)
        model.save(pkl_path)

    model_data = joblib.load(pkl_path)
    rf = model_data["rf_model"]
    gb = model_data["gb_model"]
    le = model_data["label_encoder"]

    # Extract GradientBoosting init raw predictions for a single dummy input
    dummy_x = np.zeros((1, len(AttentionModel.FEATURE_NAMES)))
    gb_init_raw = gb._raw_predict_init(dummy_x)[0].tolist()

    # Export Random Forest trees
    rf_trees = [export_tree(est) for est in rf.estimators_]

    # Export Gradient Boosting trees: shape (n_estimators, n_classes)
    gb_stages = []
    for stage in gb.estimators_:
        gb_stages.append([export_tree(est) for est in stage])

    exported = {
        "feature_names": AttentionModel.FEATURE_NAMES,
        "classes": list(le.classes_),
        "accuracy": float(model_data["accuracy"]),
        "feature_importances": model_data["feature_importances"],
        "class_report": model_data["class_report"],
        "confusion_matrix": model_data.get("confusion_matrix"),
        "cv_scores": [float(s) for s in model_data.get("cv_scores", [])],
        "n_trees": len(rf_trees),
        "max_depth": int(rf.max_depth),
        "gb_n_estimators": int(gb.n_estimators),
        "gb_learning_rate": float(gb.learning_rate),
        "gb_init_raw": gb_init_raw,
        "rf_trees": rf_trees,
        "gb_stages": gb_stages,
    }

    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(exported, f)

    size_kb = os.path.getsize(out_path) / 1024
    print(f"Exported model to {out_path} ({size_kb:.1f} KB)")


if __name__ == "__main__":
    main()
