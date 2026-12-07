"""
ml/verify_parity.py — Verify 100% prediction parity between Python scikit-learn
AttentionModel and Node.js AttentionModel (server/services/attentionModel.js).
"""

import json
import os
import subprocess
import sys
import pandas as pd

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from ml.attention_model import AttentionModel


def main():
    base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    pkl_path = os.path.join(base_dir, "data", "attention_model.pkl")
    csv_path = os.path.join(base_dir, "data", "training_data.csv")

    py_model = AttentionModel()
    py_model.load(pkl_path)

    df = pd.read_csv(csv_path).head(30)
    samples = df[AttentionModel.FEATURE_NAMES].to_dict(orient="records")

    py_preds = [py_model.predict(s) for s in samples]

    node_script = """
    import { AttentionModel } from './server/services/attentionModel.js';
    const samples = JSON.parse(process.argv[1]);
    const m = new AttentionModel();
    m.load();
    console.log(JSON.stringify(samples.map(s => m.predict(s))));
    """

    proc = subprocess.run(
        ["node", "--input-type=module", "-e", node_script, json.dumps(samples)],
        cwd=base_dir,
        capture_output=True,
        text=True,
        check=True,
    )

    # Filter out the [OK] log line printed by m.load()
    lines = [ln.strip() for ln in proc.stdout.strip().splitlines() if ln.strip().startswith("[")]
    node_preds = json.loads(lines[-1])

    mismatches = 0
    max_diff = 0.0
    for idx, (pp, np_res) in enumerate(zip(py_preds, node_preds)):
        if pp["state"] != np_res["state"]:
            mismatches += 1
            print(f"Mismatch at {idx}: py={pp} vs node={np_res}")
        for cls in pp["probabilities"]:
            diff = abs(pp["probabilities"][cls] - np_res["probabilities"][cls])
            max_diff = max(max_diff, diff)

    print(f"Checked {len(samples)} samples: mismatches={mismatches}, max_prob_diff={max_diff:.6f}")
    assert mismatches == 0, f"Found {mismatches} state mismatches!"
    assert max_diff <= 0.002, f"Probability diff {max_diff} exceeded tolerance!"
    print("[OK] Python sklearn and Node.js AttentionModel have 100% parity!")


if __name__ == "__main__":
    main()
