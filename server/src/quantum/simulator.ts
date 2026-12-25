import type { Gate } from '../types.js';
import { InputError } from '../middleware/errors.js';
export type State = { re: number[]; im: number[] };
let evaluations = 0, gateApplications = 0;
export function resetCounters() { evaluations = 0; gateApplications = 0; }
export function counters() { return { circuitEvaluations: evaluations, gateApplications }; }
export function zeroState(qubits: number): State {
  if (!Number.isInteger(qubits) || qubits < 1 || qubits > 6) throw new InputError('Simulator supports 1–6 qubits.');
  const re = Array(2 ** qubits).fill(0); re[0] = 1;
  return { re, im: Array(2 ** qubits).fill(0) };
}
export function applyGate(s: State, g: Gate, qubits: number) {
  gateApplications++;
  if (!Number.isInteger(g.target) || g.target < 0 || g.target >= qubits) throw new InputError('Gate target outside register.');
  if (g.type === 'CNOT') {
    if (g.control === undefined || !Number.isInteger(g.control) || g.control < 0 || g.control >= qubits || g.control === g.target) throw new InputError('CNOT needs distinct valid control and target.');
    for (let i = 0; i < s.re.length; i++) if ((i & (1 << g.control)) && !(i & (1 << g.target))) {
      const j = i | (1 << g.target);
      [s.re[i], s.re[j]] = [s.re[j], s.re[i]]; [s.im[i], s.im[j]] = [s.im[j], s.im[i]];
    }
    return;
  }
  const a = g.angle ?? 0, c = Math.cos(a / 2), t = Math.sin(a / 2), h = Math.SQRT1_2;
  if (!Number.isFinite(a)) throw new InputError('Gate angles must be finite.');
  for (let i = 0; i < s.re.length; i++) if (!(i & (1 << g.target))) {
    const j = i | (1 << g.target), ar = s.re[i], ai = s.im[i], br = s.re[j], bi = s.im[j];
    if (g.type === 'H') {
      s.re[i] = h * (ar + br); s.im[i] = h * (ai + bi);
      s.re[j] = h * (ar - br); s.im[j] = h * (ai - bi);
    } else if (g.type === 'RY') {
      s.re[i] = c * ar - t * br; s.im[i] = c * ai - t * bi;
      s.re[j] = t * ar + c * br; s.im[j] = t * ai + c * bi;
    } else if (g.type === 'RZ') {
      s.re[i] = c * ar + t * ai; s.im[i] = c * ai - t * ar;
      s.re[j] = c * br - t * bi; s.im[j] = c * bi + t * br;
    } else throw new InputError('Unsupported gate.');
  }
}
export function probabilities(s: State, noise = 0) {
  return s.re.map((r, i) => (1 - noise) * (r * r + s.im[i] ** 2) + noise / s.re.length);
}
export function expectations(s: State, q: number, noise = 0) {
  const p = probabilities(s, noise);
  return Array.from({ length: q }, (_, j) => p.reduce((v, x, i) => v + (i & (1 << j) ? -x : x), 0));
}
export function simulate(q: number, gates: Gate[], noise = 0) {
  evaluations++;
  if (!Number.isFinite(noise) || noise < 0 || noise > 1) throw new InputError('Noise must be finite and in [0,1].');
  const s = zeroState(q), last = Array(q).fill(0);
  for (const g of gates) {
    applyGate(s, g, q);
    const control = g.type === 'CNOT' ? g.control : undefined;
    const depth = 1 + Math.max(last[g.target], control === undefined ? 0 : last[control]);
    last[g.target] = depth; if (control !== undefined) last[control] = depth;
  }
  return { state: s, probabilities: probabilities(s, noise), expectations: expectations(s, q, noise),
    norm: s.re.reduce((v, r, i) => v + r * r + s.im[i] ** 2, 0), depth: Math.max(0, ...last),
    noiseModel: 'One global depolarizing channel after the complete circuit: ρ → (1−p)ρ + p I/2ⁿ. Amplitudes describe the ideal pure state; noisy probabilities describe the mixed state. No shot noise or hardware calibration.' };
}
export function circuit(q: number, angles: number[], theta: number[], layers: number): Gate[] {
  const gates: Gate[] = [];
  for (let j = 0; j < q; j++) gates.push({ type: 'RY', target: j, angle: angles[j] }, { type: 'RZ', target: j, angle: angles[q + j] });
  for (let l = 0; l < layers; l++) {
    for (let j = 0; j < q; j++) gates.push({ type: 'RY', target: j, angle: theta[l * q * 2 + j * 2] }, { type: 'RZ', target: j, angle: theta[l * q * 2 + j * 2 + 1] });
    for (let j = 0; j < q - 1; j++) gates.push({ type: 'CNOT', control: j, target: j + 1 });
  }
  return gates;
}
export const encodeAngles = (x: number[], q: number) => Array.from({ length: q * 2 }, (_, i) => 2 * Math.atan(x[i % x.length]));
export function featureState(x: number[], q: number) {
  return simulate(q, circuit(q, encodeAngles(x, q), Array(q * 2).fill(0), 1)).state;
}
export function fidelity(a: State, b: State) {
  let re = 0, im = 0;
  for (let i = 0; i < a.re.length; i++) { re += a.re[i] * b.re[i] + a.im[i] * b.im[i]; im += a.re[i] * b.im[i] - a.im[i] * b.re[i]; }
  return re * re + im * im;
}
