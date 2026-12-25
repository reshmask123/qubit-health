export function evaluate(y: number[], probabilities: number[]) {
  let tp = 0, tn = 0, fp = 0, fn = 0;
  y.forEach((v, i) => { const p = probabilities[i] >= 0.5; if (v) { if (p) tp++; else fn++; } else { if (p) fp++; else tn++; } });
  const ratio = (a: number, b: number) => b ? a / b : 0;
  // Grouped thresholds give ties half-credit and exact trapezoidal empirical ROC-AUC.
  const thresholds = [...new Set(probabilities)].sort((a, b) => b - a);
  const positive = y.filter(Boolean).length, negative = y.length - positive;
  const roc = [{ fpr: 0, tpr: 0, threshold: 1.000001 }];
  for (const t of thresholds) {
    let p = 0, n = 0;
    y.forEach((v, i) => { if (probabilities[i] >= t) { if (v) p++; else n++; } });
    roc.push({ fpr: ratio(n, negative), tpr: ratio(p, positive), threshold: t });
  }
  let auc = 0;
  for (let i = 1; i < roc.length; i++) auc += (roc[i].fpr - roc[i - 1].fpr) * (roc[i].tpr + roc[i - 1].tpr) / 2;
  return { accuracy: ratio(tp + tn, y.length), precision: ratio(tp, tp + fp), sensitivity: ratio(tp, tp + fn),
    specificity: ratio(tn, tn + fp), f1: ratio(2 * tp, 2 * tp + fp + fn), auc: positive && negative ? auc : null,
    falsePositiveRate: ratio(fp, fp + tn), falseNegativeRate: ratio(fn, tp + fn),
    confusion: [[tn, fp], [fn, tp]], roc, samples: y.length };
}
