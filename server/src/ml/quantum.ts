import type { Config, Predictor } from '../types.js';
import { dot, random, shuffle, sigmoid } from '../utils.js';
import { circuit, encodeAngles, expectations, simulate } from '../quantum/simulator.js';

export function variational(X: number[][], y: number[], cfg: Config, hybrid = false): Predictor {
  const q = cfg.qubits, p = X[0].length, rng = random(cfg.seed);
  const theta = Array.from({ length: q * 2 * cfg.layers }, () => (rng() - 0.5) * 0.5);
  const encoder = Array.from({ length: q * 2 }, () => Array.from({ length: p }, () => (rng() - 0.5) / Math.sqrt(p)));
  const bias = Array(q * 2).fill(0), out = Array.from({ length: q + (hybrid ? p : 0) }, () => (rng() - 0.5) * 0.2);
  let intercept = 0;
  const anglesFor = (x: number[]) => hybrid ? encoder.map((w, j) => Math.PI * Math.tanh(dot(w, x) + bias[j])) : encodeAngles(x, q);
  const measure = (angles: number[], params: number[], noise = cfg.noise) => {
    const s = simulate(q, circuit(q, angles, params, cfg.layers)).state;
    return expectations(s, q, noise);
  };
  const losses: number[] = [];
  for (let epoch = 0; epoch < cfg.epochs; epoch++) {
    let loss = 0;
    for (const i of shuffle(X.map((_, j) => j), rng)) {
      const x = X[i], angles = anglesFor(x), z = measure(angles, theta), combined = hybrid ? [...z, ...x] : z;
      const prob = sigmoid(dot(out, combined) + intercept), err = prob - y[i];
      loss -= y[i] * Math.log(prob + 1e-12) + (1 - y[i]) * Math.log(1 - prob + 1e-12);
      const gradient = (plus: number[], minus: number[]) => err * out.slice(0, q).reduce((s, w, j) => s + w * (plus[j] - minus[j]) / 2, 0);
      const dt = theta.map((_, k) => {
        const plus = [...theta], minus = [...theta]; plus[k] += Math.PI / 2; minus[k] -= Math.PI / 2;
        return gradient(measure(angles, plus), measure(angles, minus));
      });
      if (hybrid) {
        const da = angles.map((_, k) => {
          const plus = [...angles], minus = [...angles]; plus[k] += Math.PI / 2; minus[k] -= Math.PI / 2;
          return gradient(measure(plus, theta), measure(minus, theta)) * Math.PI * (1 - (angles[k] / Math.PI) ** 2);
        });
        for (let k = 0; k < encoder.length; k++) {
          for (let j = 0; j < p; j++) encoder[k][j] -= cfg.learningRate * (da[k] * x[j] + 0.001 * encoder[k][j]);
          bias[k] -= cfg.learningRate * da[k];
        }
      }
      theta.forEach((_, k) => theta[k] -= cfg.learningRate * dt[k]);
      out.forEach((_, k) => out[k] -= cfg.learningRate * (err * combined[k] + 0.001 * out[k]));
      intercept -= cfg.learningRate * err;
    }
    losses.push(loss / X.length);
  }
  const predictAtNoise = (rows: number[][], noise: number) => rows.map(x => {
    const z = measure(anglesFor(x), theta, noise);
    return sigmoid(dot(out, hybrid ? [...z, ...x] : z) + intercept);
  });
  return { predict: rows => predictAtNoise(rows, cfg.noise), predictAtNoise,
    details: { implementation: hybrid ? 'Jointly trained tanh dense encoder → variational circuit → sigmoid head with classical skip features' : 'Variational circuit with trainable sigmoid measurement head',
    differentiation: 'Exact parameter-shift gradients for each independent RY/RZ angle; classical chain rule for encoder and head',
    theta, encoder: hybrid ? encoder : undefined, encoderBias: hybrid ? bias : undefined,
    outputWeights: out, outputBias: intercept, losses, qubits: q, layers: cfg.layers } };
}
