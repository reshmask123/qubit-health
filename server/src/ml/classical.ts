import * as tf from '@tensorflow/tfjs';
import { dot, random, sigmoid, shuffle } from '../utils.js';
import type { Config, Predictor } from '../types.js';
import { featureState, fidelity } from '../quantum/simulator.js';

export async function logistic(X: number[][], y: number[], cfg: Config): Promise<Predictor> {
  await tf.ready();
  const model = tf.sequential({ layers: [tf.layers.dense({
    units: 1, activation: 'sigmoid', inputShape: [X[0].length],
    kernelInitializer: tf.initializers.glorotUniform({ seed: cfg.seed }), biasInitializer: 'zeros',
    kernelRegularizer: tf.regularizers.l2({ l2: 0.001 }),
  })] });
  const optimizer = tf.train.adam(cfg.learningRate);
  model.compile({ optimizer, loss: 'binaryCrossentropy' });
  const tx = tf.tensor2d(X), ty = tf.tensor2d(y, [y.length, 1]);
  await model.fit(tx, ty, { epochs: cfg.epochs * 5, batchSize: X.length, shuffle: false, verbose: 0 });
  const weights = model.getWeights().map(w => w.arraySync());
  const w = (weights[0] as number[][]).map(r => r[0]), b = (weights[1] as number[])[0];
  tx.dispose(); ty.dispose(); model.dispose(); optimizer.dispose();
  return { predict: rows => rows.map(r => sigmoid(dot(r, w) + b)), details: { weights: w, bias: b, implementation: 'TensorFlow.js full-batch regularized logistic regression' } };
}

// Soft-margin binary SVM: simplified sequential minimal optimization on a PSD kernel.
export function svm(X: number[][], y: number[], cfg: Config, quantum = false): Predictor {
  const n = X.length, rng = random(cfg.seed), labels = y.map(v => v ? 1 : -1), a = Array(n).fill(0);
  const states = quantum ? X.map(x => featureState(x, cfg.qubits)) : [];
  const kernel = (i: number, j: number) => quantum
    ? (1 - cfg.noise) ** 2 * fidelity(states[i], states[j]) + (2 * cfg.noise - cfg.noise ** 2) / 2 ** cfg.qubits
    : Math.exp(-X[i].reduce((s, v, k) => s + (v - X[j][k]) ** 2, 0) / X[0].length);
  const K = X.map((_, i) => X.map((_, j) => kernel(i, j)));
  let b = 0, passes = 0, sweeps = 0, updates = 0;
  const decision = (i: number) => b + a.reduce((s, v, k) => s + v * labels[k] * K[k][i], 0);
  while (passes < 6 && sweeps++ < 150) {
    let changed = 0;
    for (let i = 0; i < n; i++) {
      const Ei = decision(i) - labels[i];
      if (!((labels[i] * Ei < -0.001 && a[i] < 1) || (labels[i] * Ei > 0.001 && a[i] > 0))) continue;
      let j = Math.floor(rng() * (n - 1)); if (j >= i) j++;
      const Ej = decision(j) - labels[j], ai = a[i], aj = a[j];
      const L = labels[i] !== labels[j] ? Math.max(0, aj - ai) : Math.max(0, ai + aj - 1);
      const H = labels[i] !== labels[j] ? Math.min(1, 1 + aj - ai) : Math.min(1, ai + aj);
      const eta = 2 * K[i][j] - K[i][i] - K[j][j];
      if (L === H || eta >= -1e-12) continue;
      const next = Math.min(H, Math.max(L, aj - labels[j] * (Ei - Ej) / eta));
      if (Math.abs(next - aj) < 1e-6) continue;
      a[j] = next; a[i] += labels[i] * labels[j] * (aj - next);
      const b1 = b - Ei - labels[i] * (a[i] - ai) * K[i][i] - labels[j] * (next - aj) * K[i][j];
      const b2 = b - Ej - labels[i] * (a[i] - ai) * K[i][j] - labels[j] * (next - aj) * K[j][j];
      b = a[i] > 0 && a[i] < 1 ? b1 : next > 0 && next < 1 ? b2 : (b1 + b2) / 2;
      changed++; updates++;
    }
    passes = changed ? 0 : passes + 1;
  }
  const raw = (rows: number[][], noise = cfg.noise) => rows.map(r => {
    const state = quantum ? featureState(r, cfg.qubits) : null;
    return b + a.reduce((s, v, i) => {
      if (!v) return s;
      const k = quantum ? (1 - noise) ** 2 * fidelity(states[i], state!) + (2 * noise - noise ** 2) / 2 ** cfg.qubits
        : Math.exp(-r.reduce((s, v, j) => s + (v - X[i][j]) ** 2, 0) / X[0].length);
      return s + v * labels[i] * k;
    }, 0);
  });
  // Training-only sigmoid score mapping, NOT externally calibrated probabilities.
  const scores = raw(X); let slope = 1, intercept = 0;
  for (let e = 0; e < 100; e++) {
    let ds = 0, db = 0;
    scores.forEach((s, i) => { const err = sigmoid(slope * s + intercept) - y[i]; ds += err * s; db += err; });
    slope = Math.max(0.01, slope - 0.05 * ds / n); intercept -= 0.05 * db / n;
  }
  return { predict: rows => raw(rows).map(s => sigmoid(slope * s + intercept)),
    predictAtNoise: quantum ? (rows, noise) => raw(rows, noise).map(s => sigmoid(slope * s + intercept)) : undefined,
    details: { implementation: quantum ? 'Fidelity-kernel soft-margin SVM (SMO)' : 'RBF soft-margin SVM (SMO)',
      supportVectors: a.filter(v => v > 0).length, sweeps, updates,
      supportData: X.flatMap((x, i) => a[i] > 0 ? [{ x, coefficient: a[i] * labels[i] }] : []),
      bias: b, sigmoidSlope: slope, sigmoidIntercept: intercept, C: 1, gamma: quantum ? null : 1 / X[0].length,
      qubits: quantum ? cfg.qubits : null, noise: quantum ? cfg.noise : null,
      convergence: passes >= 6 ? 'No updates for six passes' : 'Sweep budget reached',
      probabilityNote: 'Training-only sigmoid mapping; not clinical calibration' } };
}

type Tree = { probability: number; feature?: number; threshold?: number; left?: Tree; right?: Tree };
export function forest(X: number[][], y: number[], cfg: Config): Predictor {
  const rng = random(cfg.seed), p = X[0].length;
  const build = (ids: number[], depth: number): Tree => {
    const positives = ids.reduce((s, i) => s + y[i], 0), node: Tree = { probability: (positives + 1) / (ids.length + 2) };
    if (depth >= 6 || ids.length < 8 || !positives || positives === ids.length) return node;
    const features = shuffle(Array.from({ length: p }, (_, i) => i), rng).slice(0, Math.max(1, Math.floor(Math.sqrt(p))));
    let best = Infinity, split: { f: number; t: number; l: number[]; r: number[] } | undefined;
    for (const f of features) {
      const values = [...new Set(ids.map(i => X[i][f]))].sort((a, b) => a - b);
      for (let k = 1; k < values.length; k++) {
        const t = (values[k - 1] + values[k]) / 2, l = ids.filter(i => X[i][f] <= t), r = ids.filter(i => X[i][f] > t);
        if (l.length < 2 || r.length < 2) continue;
        const gini = (a: number[]) => { const pos = a.reduce((s, i) => s + y[i], 0) / a.length; return a.length * 2 * pos * (1 - pos); };
        const score = gini(l) + gini(r);
        if (score < best) { best = score; split = { f, t, l, r }; }
      }
    }
    if (split) Object.assign(node, { feature: split.f, threshold: split.t, left: build(split.l, depth + 1), right: build(split.r, depth + 1) });
    return node;
  };
  const trees = Array.from({ length: cfg.trees }, () => build(X.map(() => Math.floor(rng() * X.length)), 0));
  const walk = (t: Tree, x: number[]): number => t.feature === undefined ? t.probability : walk(x[t.feature] <= t.threshold! ? t.left! : t.right!, x);
  return { predict: rows => rows.map(x => trees.reduce((s, t) => s + walk(t, x), 0) / trees.length),
    details: { implementation: 'Bootstrap-aggregated randomized CART with Gini splits', treeCount: cfg.trees, maxDepth: 6, trees } };
}
