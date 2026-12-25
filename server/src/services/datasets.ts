import { createHash } from 'node:crypto';
import { parse } from 'csv-parse/sync';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { registry } from '../datasets/registry.js';
import type { Store } from '../database/store.js';
import type { Dataset } from '../types.js';
import { HttpError } from '../middleware/errors.js';

const downloads = new Map<string, Promise<Dataset>>();
export async function loadDataset(store: Store, id: string): Promise<Dataset> {
  const cached = store.dataset(id); if (cached) return cached;
  const entry = registry.find(d => d.id === id);
  if (!entry) throw new HttpError(404, 'Dataset not found.');
  const existing = downloads.get(id); if (existing) return existing;
  const pending = (async () => {
    let text: string;
    const path = resolve(process.env.DATASET_CACHE ?? '../datasets/cache', `${id}.csv`);
    try { text = await readFile(path, 'utf8'); }
    catch {
      const response = await fetch(entry.raw, { signal: AbortSignal.timeout(25000) })
        .catch(() => { throw new HttpError(502, 'Public dataset source is unavailable or timed out. Retry later or upload an anonymized CSV.'); });
      if (!response.ok) throw new HttpError(502, `Dataset source returned ${response.status}. Try again later or upload an anonymized CSV.`);
      text = await response.text();
      await mkdir(resolve(path, '..'), { recursive: true }); await writeFile(path, text);
    }
    let raw: string[][];
    try { raw = parse(text, { skip_empty_lines: true, trim: true }); }
    catch { throw new HttpError(502, 'Public dataset source did not contain a valid CSV. Retry later or upload an anonymized CSV.'); }
    const X = raw.map(r => {
      const values = id === 'wdbc' ? r.slice(2) : r.slice(0, -1);
      return values.map((v, j) => v === '?' || (id === 'pima' && [1,2,3,4,5].includes(j) && Number(v) === 0) ? null : Number(v));
    });
    const y = raw.map(r => id === 'wdbc' ? Number(r[1] === 'M') : Number(Number(r.at(-1)) > 0));
    if (X.length < 30 || X.some(r => r.length !== entry.features.length || r.some(v => v !== null && !Number.isFinite(v)))
      || raw.some(r => id === 'wdbc' ? !['B','M'].includes(r[1]) : !Number.isFinite(Number(r.at(-1))))
      || [0,1].some(c => y.filter(v => v === c).length < 10)) throw new HttpError(502, 'Public dataset format failed validation.');
    const d: Dataset = { id, name: entry.name, source: entry.source, license: entry.license, features: entry.features, X, y, labels: entry.labels,
      version: createHash('sha256').update(text).digest('hex') };
    store.saveDataset(d); return d;
  })();
  downloads.set(id, pending);
  try { return await pending; } finally { downloads.delete(id); }
}
