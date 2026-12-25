import type { Dataset, Predictor } from '../types.js';
import type { Preprocessor } from '../datasets/processing.js';
import { random, shuffle } from '../utils.js';
import { evaluate } from '../evaluation/metrics.js';

/** Held-out permutation accuracy reduction; not SHAP and not causal attribution. */
export function permutationImportance(
  dataset: Dataset, testX: (number | null)[][], testY: number[], pipeline: Preprocessor,
  model: Predictor, accuracy: number, seed: number,
) {
  const rng = random(seed);
  return dataset.features.map((feature, j) => {
    const values = shuffle(testX.map(r => r[j]), rng);
    const changed = testX.map((r, i) => r.map((v, k) => k === j ? values[i] : v));
    return { feature, importance: accuracy - evaluate(testY, model.predict(pipeline.transform(changed))).accuracy };
  });
}

/** Single-feature mean replacement effects: non-additive, explicitly not SHAP. */
export function sampleEffects(
  dataset: Dataset, testX: (number | null)[][], testY: number[], indices: number[],
  pipeline: Preprocessor, model: Predictor, probabilities: number[],
) {
  return testX.map((row, i) => {
    const changed = row.map((_, j) => row.map((v, k) => k === j ? pipeline.means[j] : v));
    const baseline = model.predict(pipeline.transform(changed));
    return { index: indices[i], actual: testY[i], probability: probabilities[i],
      contributions: dataset.features.map((feature, j) => ({
        feature, value: row[j], change: probabilities[i] - baseline[j],
      })).sort((a, b) => Math.abs(b.change) - Math.abs(a.change)) };
  });
}
