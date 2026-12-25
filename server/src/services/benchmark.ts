import type { Config, Dataset, ModelName, Predictor } from '../types.js';
import { folds, mean, random, shuffle, stratified } from '../utils.js';
import { Preprocessor } from '../datasets/processing.js';
import { forest, logistic, svm } from '../ml/classical.js';
import { variational } from '../ml/quantum.js';
import { evaluate } from '../evaluation/metrics.js';
import { circuit, encodeAngles, simulate, counters, resetCounters } from '../quantum/simulator.js';
import { permutationImportance, sampleEffects } from '../explainability/perturbation.js';

export async function train(name: ModelName, X: number[][], y: number[], config: Config): Promise<Predictor> {
  if (name === 'logistic') return logistic(X, y, config);
  if (name === 'svm' || name === 'quantum-kernel') return svm(X, y, config, name === 'quantum-kernel');
  if (name === 'forest') return forest(X, y, config);
  return variational(X, y, config, name === 'hybrid');
}
export async function benchmark(d: Dataset, cfg: Config, progress: (text: string, fraction: number) => void) {
  const started = performance.now(), rng = random(cfg.seed);
  const ids: number[] = [], budget = Math.min(cfg.samples, d.y.length);
  const counts = [0,1].map(c => d.y.filter(v => v === c).length);
  const first = Math.max(10, budget - counts[1], Math.min(counts[0], budget - 10, Math.round(budget * counts[0] / d.y.length)));
  // Seeded proportional subsampling, not first-N selection.
  for (const c of [0, 1]) {
    const available = d.y.flatMap((v, i) => v === c ? [i] : []);
    const n = c === 0 ? first : budget - first;
    ids.push(...shuffle(available, rng).slice(0, n));
  }
  const X = ids.map(i => d.X[i]), y = ids.map(i => d.y[i]);
  const split = stratified(y, cfg.testFraction, cfg.seed);
  const trainX = split.train.map(i => X[i]), trainY = split.train.map(i => y[i]);
  const testX = split.test.map(i => X[i]), testY = split.test.map(i => y[i]);
  const pp = new Preprocessor().fit(trainX, trainY, cfg.features, cfg.pca);
  const transformed = pp.transform(trainX), test = pp.transform(testX);
  const cvFolds = folds(trainY, 5, cfg.seed + 1);
  const results: any[] = [];
  for (let m = 0; m < cfg.models.length; m++) {
    resetCounters();
    const name = cfg.models[m], cv: any[] = [];
    for (let f = 0; f < 5; f++) {
      progress(`${name}: cross-validation fold ${f + 1}/5`, (m * 6 + f) / (cfg.models.length * 6));
      const validationIds = cvFolds[f], trainIds = cvFolds.flatMap((a, i) => i === f ? [] : a);
      const fx = trainIds.map(i => trainX[i]), fy = trainIds.map(i => trainY[i]);
      const fp = new Preprocessor().fit(fx, fy, cfg.features, cfg.pca);
      const model = await train(name, fp.transform(fx), fy, { ...cfg, seed: cfg.seed + f + 100 });
      const pred = model.predict(fp.transform(validationIds.map(i => trainX[i])));
      const metrics = evaluate(validationIds.map(i => trainY[i]), pred);
      const { roc, ...summary } = metrics; cv.push(summary);
    }
    progress(`${name}: holdout evaluation and perturbation analysis`, (m * 6 + 5) / (cfg.models.length * 6));
    const t0 = performance.now(), model = await train(name, transformed, trainY, cfg), trainingMs = performance.now() - t0;
    const ti = performance.now(), probabilities = model.predict(test), inferenceMs = performance.now() - ti;
    const metrics = evaluate(testY, probabilities);
    const importance = permutationImportance(d, testX, testY, pp, model, metrics.accuracy, cfg.seed + 200);
    const samples = sampleEffects(d, testX, testY, split.test.map(i => ids[i]), pp, model, probabilities);
    const cvMean = mean(cv.map(v => v.accuracy)), cvStd = Math.sqrt(mean(cv.map(v => (v.accuracy - cvMean) ** 2)));
    const noiseRobustness = model.predictAtNoise ? [0,0.05,0.1,0.2,0.4,0.8,1].map(noise => {
      const scores = model.predictAtNoise!(test, noise);
      const metric = evaluate(testY, scores);
      return { noise, accuracy: metric.accuracy, auc: metric.auc, sensitivity: metric.sensitivity,
        meanProbabilityChange: mean(scores.map((v, i) => Math.abs(v - probabilities[i]))) };
    }) : null;
    results.push({ name, metrics, trainingMs, inferenceMs, cv, cvMean, cvStd, importance, samples, noiseRobustness, details: model.details,
      cost: { stateVectorAmplitudes: name.includes('quantum') || name === 'vqc' || name === 'hybrid' ? 2 ** cfg.qubits : 0,
        ...counters(),
        note: 'Measured local wall-clock time, not a hardware speedup or energy estimate.' } });
  }
  const baseline = results.find(r => r.name === 'logistic') ?? results.find(r => ['svm','forest'].includes(r.name));
  const advantage = results.filter(r => ['quantum-kernel','vqc','hybrid'].includes(r.name)).map(r => {
    const delta = baseline ? r.metrics.accuracy - baseline.metrics.accuracy : null;
    return { model: r.name, baseline: baseline?.name ?? null, accuracyDelta: delta,
      trainingCostRatio: baseline ? r.trainingMs / Math.max(baseline.trainingMs, 0.001) : null,
      conclusion: delta === null ? 'No classical baseline selected.' : Math.abs(delta) < 0.01 ? 'Similar holdout accuracy (within 1 percentage point).'
        : delta > 0 ? 'Higher holdout accuracy in this experiment only; not proof of quantum advantage.' : 'Lower holdout accuracy than the classical baseline.' };
  });
  const angles = encodeAngles(test[0], cfg.qubits);
  const exampleCircuit = circuit(cfg.qubits, angles, Array(cfg.qubits * 2 * cfg.layers).fill(0), cfg.layers);
  return { config: cfg, dataset: { id: d.id, name: d.name, version: d.version, features: d.features, labels: d.labels, source: d.source },
    split: { training: split.train.map(i => ids[i]), test: split.test.map(i => ids[i]), sampled: ids, cvFolds: cvFolds.map(f => f.map(i => ids[split.train[i]])) },
    preprocessing: pp.describe(), results, advantage, durationMs: performance.now() - started,
    journey: { sampleIndex: ids[split.test[0]], raw: testX[0], imputed: testX[0].map((v, j) => v ?? pp.means[j]),
      standardized: testX[0].map((v, j) => ((v ?? pp.means[j]) - pp.means[j]) / pp.scales[j]),
      selected: pp.selected, transformed: test[0], angles,
      measurement: simulate(cfg.qubits, exampleCircuit, cfg.noise), circuit: exampleCircuit,
      note: 'Illustrative fixed encoding circuit for the first holdout sample. Trained variational parameters are stored separately per model.' },
    limitations: ['Research use only; not a medical device or diagnosis.',
      'Five-fold CV runs within the training split; the shared holdout is evaluated separately. No hyperparameter search or nested CV.',
      'Continuous encoding is also used for integer-coded categorical features. No stage-specific early-detection claims are supported.',
      'Probability estimates are not clinically calibrated. Permutation importance uses one deterministic repeat; baseline perturbations are not SHAP and are not additive.',
      'Single seeded split, limited sample budget and simulated circuits cannot establish quantum or clinical advantage. Timings depend on host and warm-up.',
      'Noise is a single global depolarizing channel, not a realistic hardware error model.'] };
}
