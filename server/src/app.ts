import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import { timingSafeEqual } from 'node:crypto';
import { ZodError } from 'zod';
import { Store } from './database/store.js';
import { api } from './routes/api.js';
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
  app.use('/api', api(store));
  app.use((_req, res) => res.status(404).json({ error: 'Endpoint not found' }));
  app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    const status = err instanceof ZodError || err.code === 'LIMIT_FILE_SIZE' || err.message ? 400 : 500;
    res.status(status).json({ error: err instanceof ZodError ? err.issues.map(i => `${i.path.join('.')}: ${i.message}`).join('; ') : err.code === 'LIMIT_FILE_SIZE' ? 'Maximum upload size is 2 MB.' : err.message || 'Unexpected server error.' });
  });
  return app;
}
