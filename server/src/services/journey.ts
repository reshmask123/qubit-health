import type { Config, ModelName, Predictor } from '../types.js';
import { dot, sigmoid } from '../utils.js';
import { circuit, encodeAngles, featureState, fidelity, simulate } from '../quantum/simulator.js';

/** Trace the actual frozen model used for the first held-out prediction. */
export function modelJourney(name: ModelName, x: number[], model: Predictor, cfg: Config) {
  const probability = model.predict([x])[0];
  const classification = { probability, threshold: 0.5, predictedClass: Number(probability >= 0.5),
    note: 'Uncalibrated benchmark classification estimate, not a clinical risk score.' };
  if (!['quantum-kernel','vqc','hybrid'].includes(name)) {
    return { model: name, encoding: null, measurement: null, classification,
      note: 'This classical pathway consumes the training-fitted selected/PCA features directly; no quantum stage is inserted.' };
  }
  const d = model.details, q = cfg.qubits;
  let angles = encodeAngles(x, q);
  if (name === 'hybrid') {
    const encoder = d.encoder as number[][], bias = d.encoderBias as number[];
    angles = encoder.map((w, i) => Math.PI * Math.tanh(dot(w, x) + bias[i]));
  }
  const theta = name === 'quantum-kernel' ? Array(q * 2).fill(0) : d.theta as number[];
  const gates = circuit(q, angles, theta, name === 'quantum-kernel' ? 1 : cfg.layers);
  const measurement = simulate(q, gates, cfg.noise);
  if (name === 'quantum-kernel') {
    const supports = d.supportData as { x: number[]; coefficient: number }[];
    const state = measurement.state;
    const overlaps = supports.map(s => ({
      coefficient: s.coefficient,
      kernel: (1 - cfg.noise) ** 2 * fidelity(state, featureState(s.x, q)) + (2 * cfg.noise - cfg.noise ** 2) / 2 ** q,
    }));
    const decision = overlaps.reduce((s, v) => s + v.coefficient * v.kernel, d.bias as number);
    return { model: name, encoding: { kind: '2·atan feature encoding (fixed kernel map)', angles, theta }, circuit: gates,
      measurement, kernel: { overlaps, decision, probability: sigmoid((d.sigmoidSlope as number) * decision + (d.sigmoidIntercept as number)) },
      classification, note: 'The SVM classifies support-vector state overlaps, not the displayed Z expectations. The kernel map uses one fixed entangling layer; Z measurements are supplementary inspection only.' };
  }
  const outputFeatures = name === 'hybrid' ? [...measurement.expectations, ...x] : measurement.expectations;
  const outputWeights = d.outputWeights as number[], outputBias = d.outputBias as number;
  const logit = dot(outputWeights, outputFeatures) + outputBias;
  return { model: name, encoding: { kind: name === 'hybrid' ? 'Trained tanh neural encoder' : '2·atan feature encoding', angles, theta },
    circuit: gates, measurement,
    outputLayer: { input: outputFeatures, weights: outputWeights, bias: outputBias, logit, probability: sigmoid(logit),
      classicalSkipFeatures: name === 'hybrid' ? x : [] },
    classification, note: 'Exact held-out pathway using the final trained encoder/circuit/output parameters and the configured global depolarizing channel. No illustrative replacement circuit is used.' };
}
