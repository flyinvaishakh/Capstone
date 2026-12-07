/**
 * AttentionModel — Pure Node.js inference engine for the scikit-learn
 * Random Forest + Gradient Boosting soft-voting ensemble exported to JSON.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export class AttentionModel {
  constructor() {
    this.isTrained = false;
    this.featureNames = [];
    this.classes = ['disengaged', 'drifting', 'engaged'];
    this.accuracy = 0;
    this.featureImportances = {};
    this.classReport = {};
    this.confusionMatrix = [];
    this.cvScores = [];
    this.nTrees = 0;
    this.maxDepth = 0;
    this.gbNEstimators = 0;
    this.gbLearningRate = 0.1;
    this.gbInitRaw = [0, 0, 0];
    this.rfTrees = [];
    this.gbStages = [];
  }

  load(filepath) {
    const targetPath =
      filepath || path.resolve(__dirname, '..', 'ml', 'attention_model.json');
    if (!fs.existsSync(targetPath)) {
      console.warn(`[WARN] ML model JSON not found at ${targetPath}`);
      return false;
    }

    const raw = fs.readFileSync(targetPath, 'utf-8');
    const data = JSON.parse(raw);

    this.featureNames = data.feature_names;
    this.classes = data.classes;
    this.accuracy = data.accuracy;
    this.featureImportances = data.feature_importances;
    this.classReport = data.class_report;
    this.confusionMatrix = data.confusion_matrix || [];
    this.cvScores = data.cv_scores || [];
    this.nTrees = data.n_trees;
    this.maxDepth = data.max_depth;
    this.gbNEstimators = data.gb_n_estimators;
    this.gbLearningRate = data.gb_learning_rate;
    this.gbInitRaw = data.gb_init_raw;
    this.rfTrees = data.rf_trees;
    this.gbStages = data.gb_stages;
    this.isTrained = true;

    console.log(
      `[OK] ML AttentionModel loaded (${this.nTrees} RF + ${this.gbNEstimators} GB, accuracy: ${(
        this.accuracy * 100
      ).toFixed(1)}%)`
    );
    return true;
  }

  predict(featuresDict = {}) {
    if (!this.isTrained) {
      return {
        state: 'unknown',
        confidence: 0,
        probabilities: { engaged: 0.33, drifting: 0.33, disengaged: 0.34 },
      };
    }

    const x = this.featureNames.map((name) => Number(featuresDict[name]) || 0);
    const nClasses = this.classes.length;

    // 1. Random Forest probabilities (average across trees)
    const rfProba = new Array(nClasses).fill(0);
    for (const tree of this.rfTrees) {
      const leafVals = traverseTree(tree, x);
      const sum = leafVals.reduce((a, b) => a + b, 0) || 1;
      for (let k = 0; k < nClasses; k++) {
        rfProba[k] += leafVals[k] / sum;
      }
    }
    for (let k = 0; k < nClasses; k++) {
      rfProba[k] /= this.rfTrees.length;
    }

    // 2. Gradient Boosting probabilities (init + sum of lr * tree values + softmax)
    const raw = [...this.gbInitRaw];
    for (const stage of this.gbStages) {
      for (let k = 0; k < nClasses; k++) {
        const leafVal = traverseTree(stage[k], x)[0];
        raw[k] += this.gbLearningRate * leafVal;
      }
    }
    const maxRaw = Math.max(...raw);
    const exps = raw.map((v) => Math.exp(v - maxRaw));
    const sumExps = exps.reduce((a, b) => a + b, 0);
    const gbProba = exps.map((e) => e / sumExps);

    // 3. Soft-voting ensemble
    const avgProba = new Array(nClasses);
    let bestIdx = 0;
    for (let k = 0; k < nClasses; k++) {
      avgProba[k] = (rfProba[k] + gbProba[k]) / 2;
      if (avgProba[k] > avgProba[bestIdx]) {
        bestIdx = k;
      }
    }

    const probabilities = {};
    for (let k = 0; k < nClasses; k++) {
      probabilities[this.classes[k]] = Math.round(avgProba[k] * 1000) / 1000;
    }

    return {
      state: this.classes[bestIdx],
      confidence: Math.round(avgProba[bestIdx] * 1000) / 1000,
      probabilities,
    };
  }

  getInfo() {
    if (!this.isTrained) {
      return {
        trained: false,
        message: 'Model not yet trained',
      };
    }

    return {
      trained: true,
      accuracy: this.accuracy,
      classes: this.classes,
      feature_importances: this.featureImportances,
      class_report: this.classReport,
      confusion_matrix: this.confusionMatrix,
      cv_scores: this.cvScores,
      n_trees: this.nTrees,
      gb_estimators: this.gbNEstimators,
      max_depth: this.maxDepth,
    };
  }
}

function traverseTree(tree, x) {
  let node = 0;
  while (tree.children_left[node] !== -1) {
    const featIdx = tree.feature[node];
    if (x[featIdx] <= tree.threshold[node]) {
      node = tree.children_left[node];
    } else {
      node = tree.children_right[node];
    }
  }
  return tree.value[node];
}

// Singleton instance
let sharedModel = null;

export function getAttentionModel() {
  if (!sharedModel) {
    sharedModel = new AttentionModel();
    sharedModel.load();
  }
  return sharedModel;
}
