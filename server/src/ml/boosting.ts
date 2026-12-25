import type { Config, Predictor } from '../types.js';
import { mean, sigmoid } from '../utils.js';

export type BoostTree = {
  value: number; feature?: number; threshold?: number; left?: BoostTree; right?: BoostTree;
};
export function treeValue(tree: BoostTree, x: number[]): number {
  if (tree.feature === undefined) return tree.value;
  return treeValue(x[tree.feature] <= tree.threshold! ? tree.left! : tree.right!, x);
}

/**
 * Binary logistic gradient boosting, not bagging: every tree fits the current
 * negative loss gradients using regularized Newton gains and leaf updates.
 * Fixed depth 2, minimum 3 rows per leaf, L2=1, shrinkage=learningRate.
 */
export function boosting(X: number[][], y: number[], config: Config): Predictor {
  const prevalence = Math.max(1e-6, Math.min(1 - 1e-6, mean(y)));
  const intercept = Math.log(prevalence / (1 - prevalence));
  const scores = Array(X.length).fill(intercept), trees: BoostTree[] = [], losses: number[] = [];
  const loss = () => mean(scores.map((s, i) => Math.max(s, 0) - y[i] * s + Math.log1p(Math.exp(-Math.abs(s)))));
  losses.push(loss());
  for (let iteration = 0; iteration < config.trees; iteration++) {
    const p = scores.map(sigmoid), gradients = p.map((v, i) => y[i] - v), hessians = p.map(v => v * (1 - v));
    const build = (ids: number[], depth: number): BoostTree => {
      const g = ids.reduce((s, i) => s + gradients[i], 0), h = ids.reduce((s, i) => s + hessians[i], 0);
      const node: BoostTree = { value: Math.max(-5, Math.min(5, g / (h + 1))) };
      if (depth === 2 || ids.length < 6) return node;
      let bestGain = 1e-10, best: { feature: number; threshold: number; order: number[]; position: number } | undefined;
      for (let feature = 0; feature < X[0].length; feature++) {
        const order = [...ids].sort((a, b) => X[a][feature] - X[b][feature] || a - b);
        let leftG = 0, leftH = 0;
        for (let k = 0; k < order.length - 1; k++) {
          leftG += gradients[order[k]]; leftH += hessians[order[k]];
          if (k + 1 < 3 || order.length - k - 1 < 3 || X[order[k]][feature] === X[order[k + 1]][feature]) continue;
          const gain = leftG ** 2 / (leftH + 1) + (g - leftG) ** 2 / (h - leftH + 1) - g ** 2 / (h + 1);
          if (gain > bestGain) {
            bestGain = gain;
            best = { feature, threshold: (X[order[k]][feature] + X[order[k + 1]][feature]) / 2, order, position: k + 1 };
          }
        }
      }
      if (best) Object.assign(node, {
        feature: best.feature, threshold: best.threshold,
        left: build(best.order.slice(0, best.position), depth + 1), right: build(best.order.slice(best.position), depth + 1),
      });
      return node;
    };
    const tree = build(X.map((_, i) => i), 0);
    trees.push(tree);
    X.forEach((x, i) => { scores[i] += config.learningRate * treeValue(tree, x); });
    losses.push(loss());
  }
  return {
    predict: rows => rows.map(x => sigmoid(intercept + config.learningRate * trees.reduce((s, tree) => s + treeValue(tree, x), 0))),
    details: { implementation: 'Logistic gradient-boosted regression trees with regularized Newton leaf updates',
      intercept, shrinkage: config.learningRate, treeCount: trees.length, maxDepth: 2, minLeaf: 3, l2: 1, trees, losses },
  };
}
