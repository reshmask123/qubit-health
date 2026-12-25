export function random(seed: number) {
  return () => {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
export function shuffle<T>(items: T[], rng: () => number): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
export const mean = (x: number[]) => x.reduce((a, b) => a + b, 0) / (x.length || 1);
export const sigmoid = (x: number) => 1 / (1 + Math.exp(-Math.max(-35, Math.min(35, x))));
export const dot = (a: number[], b: number[]) => a.reduce((s, v, i) => s + v * b[i], 0);
export function stratified(y: number[], fraction: number, seed: number) {
  const rng = random(seed), train: number[] = [], test: number[] = [];
  for (const c of [0, 1]) {
    const ids = shuffle(y.flatMap((v, i) => v === c ? [i] : []), rng);
    const n = Math.max(1, Math.min(ids.length - 1, Math.round(ids.length * fraction)));
    test.push(...ids.slice(0, n)); train.push(...ids.slice(n));
  }
  return { train: shuffle(train, rng), test: shuffle(test, rng) };
}
export function folds(y: number[], k: number, seed: number) {
  const result: number[][] = Array.from({ length: k }, () => []);
  const rng = random(seed);
  for (const c of [0, 1]) {
    shuffle(y.flatMap((v, i) => v === c ? [i] : []), rng).forEach((id, i) => result[i % k].push(id));
  }
  return result;
}
