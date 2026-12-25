import { dot, mean, sigmoid } from '../utils.js';

/**
 * Exact interventional Shapley values for the LINEAR LOG-ODDS function.
 * With v(S)=E[b+w·(x_S,X_¬S)] each marginal is w_j(x_j-E[X_j]),
 * independent of S. This is not SHAP of sigmoid probabilities.
 */
export function linearShap(X: number[][], background: number[][], weights: number[], bias: number, features: string[]) {
  if (!background.length || weights.length !== features.length || [...X,...background].some(x => x.length !== weights.length)) {
    throw new Error('Linear SHAP requires consistent fitted feature dimensions and training background.');
  }
  const means = weights.map((_, j) => mean(background.map(x => x[j])));
  const baseScore = bias + dot(weights, means);
  return X.map(x => {
    const values = x.map((value, j) => ({ feature: features[j], value,
      backgroundMean: means[j], contribution: weights[j] * (value - means[j]) }));
    const score = bias + dot(weights, x), sum = values.reduce((s, v) => s + v.contribution, 0);
    return { method: 'Exact interventional linear SHAP', scale: 'log-odds', baseScore, score,
      sumContributions: sum, additivityResidual: score - baseScore - sum, probability: sigmoid(score),
      values, note: 'Exact Shapley values for the fitted linear log-odds function, using training-set feature means. Not probability-scale SHAP or conditional/causal attribution. PCA labels denote components, not original biomedical features.' };
  });
}
