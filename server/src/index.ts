import { createApp } from './app.js';
import { Store } from './database/store.js';
if (process.env.NODE_ENV === 'production' && (!process.env.WORKSPACE_KEY || !process.env.CORS_ORIGINS)) {
  throw new Error('Production requires WORKSPACE_KEY and an explicit CORS_ORIGINS allowlist.');
}
const store = new Store(process.env.DATABASE_PATH || './storage/qubithealth.sqlite');
const server = createApp(store).listen(Number(process.env.PORT || 4000), process.env.HOST || '127.0.0.1', () => console.log(`QubitHealth API listening on ${process.env.PORT || 4000}`));
const stop = () => server.close(() => { store.close(); process.exit(0); });
process.on('SIGINT', stop); process.on('SIGTERM', stop);
