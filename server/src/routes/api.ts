import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import type { Store } from '../database/store.js';
import { Experiments } from '../controllers/experiments.js';
import { registry } from '../datasets/registry.js';
import { parseCSV, Preprocessor, summarize } from '../datasets/processing.js';
import { loadDataset } from '../services/datasets.js';
import { configSchema, simulationSchema } from '../middleware/validation.js';
import { simulate } from '../quantum/simulator.js';
import { stratified } from '../utils.js';
import { InputError } from '../middleware/errors.js';
export function api(store: Store, experiments = new Experiments(store)) {
  const router = Router();
  const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 2 * 1024 * 1024, files: 1 } });
  router.get('/health', (_, res) => res.json({ status: 'ok', service: 'QubitHealth', simulator: true, researchOnly: true }));
  router.get('/datasets', (_, res) => res.json([
    ...registry.map(d => ({ id: d.id, name: d.name, source: d.source, license: d.license, loaded: !!store.dataset(d.id) })),
    ...store.datasets().filter(d => !registry.some(r => r.id === d.id)).map(d => ({ id: d.id, name: d.name, source: d.source, license: d.license, loaded: true })),
  ]));
  router.get('/datasets/:id', async (req, res) => res.json(summarize(await loadDataset(store, String(req.params.id)))));
  router.post('/datasets/upload', upload.single('file'), (req, res) => {
    if (!req.file || !req.file.originalname.toLowerCase().endsWith('.csv')) throw new InputError('Upload one .csv file (maximum 2 MB).');
    if (req.body.anonymized !== 'true') throw new InputError('Confirm this file contains public/anonymized research data and no patient identifiers.');
    const target = z.string().min(1).max(100).parse(req.body.target);
    const d = parseCSV(req.file.buffer.toString('utf8'), target, req.body.name || 'Custom research dataset');
    store.saveDataset(d); res.status(201).json(summarize(d));
  });
  router.post('/preprocess', async (req, res) => {
    const cfg = configSchema.parse({ models: ['logistic'], ...req.body }), d = await loadDataset(store, cfg.datasetId);
    const split = stratified(d.y, cfg.testFraction, cfg.seed), X = split.train.map(i => d.X[i]), y = split.train.map(i => d.y[i]);
    const p = new Preprocessor().fit(X, y, cfg.features, cfg.pca);
    res.json({ ...p.describe(), trainingRows: X.length, testRows: split.test.length, preview: p.transform(split.test.slice(0, 10).map(i => d.X[i])), note: 'Fit only on training partition. Benchmarks refit independently in every CV fold.' });
  });
  for (const path of ['/benchmark','/models/train']) router.post(path, async (req, res) => {
    const config = configSchema.parse(req.body), dataset = await loadDataset(store, config.datasetId);
    if (req.body.datasetVersion && req.body.datasetVersion !== dataset.version) throw new InputError('Dataset version changed; exact reproduction is not possible.');
    res.status(202).json(experiments.start(dataset, config));
  });
  router.post('/quantum/simulate', (req, res) => { const c = simulationSchema.parse(req.body); res.json(simulate(c.qubits, c.gates, c.noise)); });
  router.post('/quantum/noise', (req, res) => {
    const c = simulationSchema.parse(req.body);
    res.json({ model: 'Single global depolarizing channel after the entire circuit', results: [0,0.05,0.1,0.2,0.4,0.8,1].map(noise => ({ noise, ...simulate(c.qubits, c.gates, noise) })) });
  });
  router.get('/experiments', (_, res) => res.json(store.experiments().map(({ results, journey, ...e }) => ({
    ...e, results: results?.map(({ samples, details, importance, featureJourney, ...r }: any) => r),
  }))));
  router.get('/experiments/:id', (req, res) => {
    const e = store.experiment(String(req.params.id)); if (!e) return res.status(404).json({ error: 'Experiment not found' }); res.json(e);
  });
  router.delete('/experiments/:id', (req, res) => {
    if (store.experiment(String(req.params.id))?.status === 'running') return res.status(409).json({ error: 'Cannot delete a running experiment.' });
    res.status(store.delete(String(req.params.id)) ? 204 : 404).end();
  });
  for (const path of ['/research/predict', '/explain']) router.post(path, (req, res) => {
    const q = z.object({ experimentId: z.string().uuid(), sampleIndex: z.number().int().min(0) }).parse(req.body);
    const e = store.experiment(q.experimentId);
    if (!e || e.status !== 'completed') return res.status(404).json({ error: 'Select a completed experiment.' });
    const outputs = e.results.map((r: any) => ({ model: r.name, sample: r.samples.find((s: any) => s.index === q.sampleIndex), importance: r.importance, linearShapImportance: r.linearShapImportance ?? null }));
    if (outputs.some((r: any) => !r.sample)) return res.status(400).json({ error: 'Only held-out anonymized benchmark samples may be inspected.' });
    res.json({ outputs, disclaimer: 'Research classification estimates only; not diagnosis or validated patient risk.',
      method: 'Training-mean replacement and held-out permutation importance are NOT SHAP. When present, linearShap is exact interventional SHAP of logistic regression log-odds, NOT probability-scale SHAP.' });
  });
  router.get('/reports/:id', (req, res) => {
    const e = store.experiment(String(req.params.id));
    if (!e || e.status !== 'completed') return res.status(404).json({ error: 'Completed experiment not found' });
    if (req.query.format === 'csv') {
      const cols = ['name','accuracy','precision','sensitivity','specificity','f1','auc','trainingMs','inferenceMs','cvMean','cvStd'];
      const csv = [cols.join(','), ...e.results.map((r: any) => cols.map(k => r[k] ?? r.metrics[k] ?? '').join(','))].join('\r\n');
      res.setHeader('Content-Disposition', `attachment; filename="qubithealth-${e.id}.csv"`);
      return res.type('text/csv').send(csv);
    }
    res.setHeader('Content-Disposition', `attachment; filename="qubithealth-${e.id}.json"`); res.json(e);
  });
  return router;
}
