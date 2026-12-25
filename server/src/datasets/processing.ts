import { parse } from 'csv-parse/sync';
import { createHash } from 'node:crypto';
import { Matrix, EigenvalueDecomposition } from 'ml-matrix';
import type { Dataset } from '../types.js';
import { mean } from '../utils.js';
import { InputError } from '../middleware/errors.js';

export function parseCSV(text: string, target: string, name = 'Custom anonymized dataset'): Dataset {
  let rows: Record<string, string>[];
  try {
    const headers: string[] = parse(text, { to: 1, trim: true, bom: true })[0] || [];
    if (headers.length !== new Set(headers).size || headers.some(h => !h || ['__proto__','prototype','constructor'].includes(h))) throw new Error('Invalid header');
    rows = parse(text, { columns: true, skip_empty_lines: true, trim: true, bom: true });
  }
  catch { throw new InputError('Invalid CSV: use a consistent header and column count.'); }
  if (rows.length < 30 || rows.length > 5000) throw new InputError('CSV must contain 30–5,000 rows.');
  const cols = Object.keys(rows[0]);
  if (new Set(cols).size !== cols.length || !cols.includes(target)) throw new InputError('A unique header and existing target column are required.');
  const features = cols.filter(c => c !== target);
  if (!features.length || features.length > 64) throw new InputError('Provide 1–64 numeric features, without identifiers.');
  const labels = [...new Set(rows.map(r => r[target]))].sort();
  if (labels.length !== 2 || labels.some(v => !v)) throw new InputError('Target must have exactly two non-empty classes.');
  const y = rows.map(r => labels.indexOf(r[target]));
  if (labels.some((_, c) => y.filter(v => v === c).length < 10)) throw new InputError('Each class requires at least 10 samples.');
  const X = rows.map(r => features.map(f => {
    if (['', '?', 'NA', 'NaN', 'null'].includes(r[f])) return null;
    const n = Number(r[f]);
    if (!Number.isFinite(n) || Math.abs(n) > 1e12) throw new InputError(`Feature "${f}" must contain finite numeric values.`);
    return n;
  }));
  if (features.some((_, j) => X.every(r => r[j] === null))) throw new InputError('Entirely missing feature columns are not supported.');
  const version = createHash('sha256').update(text).digest('hex');
  return { id: `custom-${version.slice(0, 12)}`, name: name.slice(0, 100), version, source: 'User-uploaded anonymized research CSV', license: 'User is responsible for data rights and anonymization', features, X, y, labels };
}

export class Preprocessor {
  means: number[] = [];
  scales: number[] = [];
  selected: number[] = [];
  components: number[][] = [];
  fit(X: (number | null)[][], y: number[], count: number, pca: number) {
    // Reusing a pipeline with PCA switched off must not retain old loadings.
    this.components = [];
    this.means = X[0].map((_, j) => mean(X.map(r => r[j]).filter(v => v !== null) as number[]));
    this.scales = this.means.map((m, j) => Math.sqrt(mean(X.map(r => ((r[j] ?? m) - m) ** 2))) || 1);
    const z = X.map(r => r.map((v, j) => ((v ?? this.means[j]) - this.means[j]) / this.scales[j]));
    const ym = mean(y);
    // Supervised univariate correlation ranking is fit on this training partition only.
    this.selected = this.means.map((_, j) => ({ j, score: Math.abs(mean(z.map((r, i) => r[j] * (y[i] - ym)))) }))
      .sort((a, b) => b.score - a.score || a.j - b.j).slice(0, count).map(v => v.j);
    if (pca > 0) {
      const a = new Matrix(z.map(r => this.selected.map(j => r[j])));
      const cov = a.transpose().mmul(a).div(Math.max(1, X.length - 1));
      const eig = new EigenvalueDecomposition(cov, { assumeSymmetric: true });
      const order = eig.realEigenvalues.map((v, j) => ({ v, j })).sort((a, b) => b.v - a.v);
      this.components = order.slice(0, Math.min(pca, this.selected.length)).map(({ j }) => eig.eigenvectorMatrix.getColumn(j));
    }
    return this;
  }
  transform(X: (number | null)[][]) {
    return X.map(r => {
      const z = this.selected.map(j => ((r[j] ?? this.means[j]) - this.means[j]) / this.scales[j]);
      return this.components.length ? this.components.map(c => c.reduce((s, v, j) => s + v * z[j], 0)) : z;
    });
  }
  describe() { return { means: this.means, scales: this.scales, selected: this.selected, components: this.components }; }
}

export function summarize(d: Dataset) {
  const correlation = d.features.map((_, j) => d.features.map((_, k) => {
    const pairs = d.X.filter(r => r[j] !== null && r[k] !== null);
    const a = pairs.map(r => r[j]!), b = pairs.map(r => r[k]!);
    const ma = mean(a), mb = mean(b);
    const numerator = a.reduce((s, v, i) => s + (v - ma) * (b[i] - mb), 0);
    const den = Math.sqrt(a.reduce((s, v) => s + (v - ma) ** 2, 0) * b.reduce((s, v) => s + (v - mb) ** 2, 0));
    return den ? numerator / den : 0;
  }));
  return { id: d.id, name: d.name, version: d.version, source: d.source, license: d.license,
    features: d.features, labels: d.labels, rows: d.X.length,
    classCounts: [0, 1].map(c => d.y.filter(v => v === c).length),
    missing: d.features.map((_, j) => d.X.filter(r => r[j] === null).length),
    correlation, preview: d.X.slice(0, 20).map((r, i) => ({ values: r, label: d.labels[d.y[i]] })) };
}
