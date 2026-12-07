/**
 * ExperimentService — A/B Testing & Welch's t-test statistical evaluation
 * Ported from evaluation/experiment.py + live MongoDB cohort comparison.
 */

export class ExperimentService {
  /**
   * Deterministic group assignment based on learner identifier.
   */
  assignGroup(identifier) {
    const str = String(identifier || 'demo');
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      hash = (hash * 31 + str.charCodeAt(i)) >>> 0;
    }
    return hash % 100 < 50 ? 'treatment' : 'control';
  }

  /**
   * Generate seeded simulated benchmark experiment results (n_per_group = 50).
   */
  generateSimulatedResults(nPerGroup = 50) {
    const rand = createSeededRandom(42);
    const gauss = (mean, std) => {
      // Box-Muller transform
      const u1 = Math.max(1e-10, rand());
      const u2 = rand();
      const z = Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
      return mean + z * std;
    };

    const results = {
      control: {
        session_duration: [],
        content_completion: [],
        interaction_rate: [],
        quiz_score: [],
        return_rate: [],
        attention_sustained: [],
      },
      treatment: {
        session_duration: [],
        content_completion: [],
        interaction_rate: [],
        quiz_score: [],
        return_rate: [],
        attention_sustained: [],
      },
    };

    for (let i = 0; i < nPerGroup; i++) {
      // Control group: no adaptations
      results.control.session_duration.push(Math.max(1, gauss(12, 5)));
      results.control.content_completion.push(clamp(gauss(45, 20), 0, 100));
      results.control.interaction_rate.push(Math.max(0, gauss(8, 3)));
      results.control.quiz_score.push(clamp(gauss(55, 15), 0, 100));
      results.control.return_rate.push(rand() < 0.35 ? 1 : 0);
      results.control.attention_sustained.push(Math.max(0, gauss(6, 3)));

      // Treatment group: with adaptive interventions
      results.treatment.session_duration.push(Math.max(1, gauss(18, 5)));
      results.treatment.content_completion.push(clamp(gauss(72, 18), 0, 100));
      results.treatment.interaction_rate.push(Math.max(0, gauss(14, 4)));
      results.treatment.quiz_score.push(clamp(gauss(71, 12), 0, 100));
      results.treatment.return_rate.push(rand() < 0.58 ? 1 : 0);
      results.treatment.attention_sustained.push(Math.max(0, gauss(11, 4)));
    }

    return results;
  }

  /**
   * Calculate descriptive stats + Welch's t-test for each metric.
   */
  calculateStatistics(results) {
    const stats = {};

    for (const metric of Object.keys(results.control)) {
      const controlData = results.control[metric];
      const treatmentData = results.treatment[metric];

      if (controlData.length === 0 || treatmentData.length === 0) continue;

      const controlMean = mean(controlData);
      const treatmentMean = mean(treatmentData);
      const controlStd = stdDev(controlData);
      const treatmentStd = stdDev(treatmentData);

      const improvement =
        controlMean !== 0 ? ((treatmentMean - controlMean) / controlMean) * 100 : 0;

      const { tStat, pValue } = welchTTest(controlData, treatmentData);

      stats[metric] = {
        control_mean: round(controlMean, 2),
        control_std: round(controlStd, 2),
        treatment_mean: round(treatmentMean, 2),
        treatment_std: round(treatmentStd, 2),
        improvement_pct: round(improvement, 1),
        t_statistic: round(tStat, 3),
        p_value: round(pValue, 4),
        significant: pValue < 0.05,
      };
    }

    return stats;
  }

  /**
   * Compute live A/B comparison stats directly from MongoDB sessions & quiz results.
   */
  computeLiveCohortStats(sessions = [], quizResults = []) {
    const cohorts = {
      control: { sessions: [], quizzes: [] },
      treatment: { sessions: [], quizzes: [] },
    };

    const sessionGroupMap = new Map();
    for (const s of sessions) {
      const group = s.abGroup === 'control' ? 'control' : 'treatment';
      cohorts[group].sessions.push(s);
      sessionGroupMap.set(String(s._id), group);
    }

    for (const q of quizResults) {
      const group = sessionGroupMap.get(String(q.sessionId)) || 'treatment';
      cohorts[group].quizzes.push(q);
    }

    const summarize = (groupData) => {
      const sess = groupData.sessions;
      const quizzes = groupData.quizzes;

      const durationsMin = sess.map((s) => {
        const end = s.endedAt ? new Date(s.endedAt).getTime() : Date.now();
        const start = new Date(s.startedAt).getTime();
        return Math.max(0.1, (end - start) / 60000);
      });

      const scrollDepths = sess.map((s) => Number(s.maxScrollDepth) || 0);
      const interactionRates = sess.map((s, idx) => {
        const mins = Math.max(0.5, durationsMin[idx]);
        return (Number(s.interactionCount) || 0) / mins;
      });
      const quizAccuracy =
        quizzes.length > 0
          ? (quizzes.filter((q) => q.isCorrect).length / quizzes.length) * 100
          : 0;

      return {
        sessionCount: sess.length,
        quizCount: quizzes.length,
        avgDurationMin: sess.length > 0 ? round(mean(durationsMin), 2) : 0,
        avgScrollDepth: sess.length > 0 ? round(mean(scrollDepths), 1) : 0,
        avgInteractionRate: sess.length > 0 ? round(mean(interactionRates), 1) : 0,
        quizAccuracyPct: round(quizAccuracy, 1),
      };
    };

    return {
      control: summarize(cohorts.control),
      treatment: summarize(cohorts.treatment),
    };
  }
}

function createSeededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

function mean(arr) {
  if (!arr.length) return 0;
  return arr.reduce((a, b) => a + b, 0) / arr.length;
}

function stdDev(arr) {
  if (arr.length < 2) return 0;
  const m = mean(arr);
  const variance = arr.reduce((sum, x) => sum + (x - m) ** 2, 0) / (arr.length - 1);
  return Math.sqrt(variance);
}

function welchTTest(group1, group2) {
  const n1 = group1.length;
  const n2 = group2.length;
  if (n1 < 2 || n2 < 2) return { tStat: 0, pValue: 1.0 };

  const m1 = mean(group1);
  const m2 = mean(group2);
  const var1 = group1.reduce((s, x) => s + (x - m1) ** 2, 0) / (n1 - 1);
  const var2 = group2.reduce((s, x) => s + (x - m2) ** 2, 0) / (n2 - 1);

  const se = Math.sqrt(var1 / n1 + var2 / n2);
  if (se === 0) return { tStat: 0, pValue: 1.0 };

  const tStat = (m2 - m1) / se;
  const pValue = Math.max(2 * (1 - normalCDF(Math.abs(tStat))), 0.0001);
  return { tStat, pValue };
}

function normalCDF(x) {
  const a1 = 0.254829592;
  const a2 = -0.284496736;
  const a3 = 1.421413741;
  const a4 = -1.453152027;
  const a5 = 1.061405429;
  const p = 0.3275911;

  const sign = x >= 0 ? 1 : -1;
  const absX = Math.abs(x);
  const t = 1.0 / (1.0 + p * absX);
  const y =
    1.0 -
    ((((a5 * t + a4) * t + a3) * t + a2) * t + a1) *
      t *
      Math.exp((-absX * absX) / 2);
  return 0.5 * (1.0 + sign * y);
}

function round(val, decimals) {
  const factor = 10 ** decimals;
  return Math.round(val * factor) / factor;
}

export const experimentService = new ExperimentService();
