import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import { timingSafeEqual } from 'node:crypto';
import { ZodError } from 'zod';
import { MulterError } from 'multer';
import { Store } from './database/store.js';
import { api } from './routes/api.js';
import { HttpError } from './middleware/errors.js';
import { Experiments } from './controllers/experiments.js';
export function createApp(store: Store) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(helmet());
  const origins = (process.env.CORS_ORIGINS || 'http://localhost:5173').split(',').map(s => s.trim());
  app.use(cors({ origin: (origin, done) => done(null, !origin || origins.includes(origin)), methods: ['GET','POST','DELETE'], allowedHeaders: ['Content-Type','X-Workspace-Key'] }));
  app.use(express.json({ limit: '128kb' }));
  app.use('/api', rateLimit({ windowMs: 60000, limit: 180, standardHeaders: 'draft-8', legacyHeaders: false }));
  app.use('/api', (req, res, next) => {
    if (req.path === '/health' || !process.env.WORKSPACE_KEY) return next();
    const actual = Buffer.from(req.get('X-Workspace-Key') || ''), expected = Buffer.from(process.env.WORKSPACE_KEY);
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return res.status(401).json({ error: 'Workspace access key required. Use the Access key control in the sidebar.' });
    next();
  });
  const experiments = new Experiments(store);
  app.locals.experiments = experiments;
  app.use('/api', api(store, experiments));
  app.use((_req, res) => res.status(404).json({ error: 'Endpoint not found' }));
  app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    if (err instanceof ZodError) return res.status(400).json({ error: err.issues.map(i => `${i.path.join('.')}: ${i.message}`).join('; ') });
    if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
    if (err instanceof MulterError) return res.status(err.code === 'LIMIT_FILE_SIZE' ? 413 : 400).json({ error: err.code === 'LIMIT_FILE_SIZE' ? 'Maximum upload size is 2 MB.' : 'Invalid multipart upload. Send one CSV file.' });
    if (err.type === 'entity.too.large') return res.status(413).json({ error: 'JSON body exceeds the 128 KB limit.' });
    if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON request body.' });
    console.error('QubitHealth request failed:', err instanceof Error ? err.stack : 'Unknown error');
    res.status(500).json({ error: 'Unexpected server error. Consult the backend logs; no experiment result has been fabricated.' });
  });
  return app;
}
