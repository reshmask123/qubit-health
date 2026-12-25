import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import type { Dataset } from '../types.js';

export class Store {
  db: DatabaseSync;
  constructor(path: string) {
    if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
    this.db = new DatabaseSync(path);
    this.db.exec(`PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;
      CREATE TABLE IF NOT EXISTS datasets (id TEXT PRIMARY KEY, data TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS experiments (id TEXT PRIMARY KEY, created TEXT NOT NULL, status TEXT NOT NULL, data TEXT NOT NULL);`);
  }
  dataset(id: string): Dataset | undefined {
    const row = this.db.prepare('SELECT data FROM datasets WHERE id=?').get(id);
    return row ? JSON.parse(row.data as string) : undefined;
  }
  datasets(): Dataset[] { return this.db.prepare('SELECT data FROM datasets').all().map(r => JSON.parse(r.data as string)); }
  saveDataset(d: Dataset) { this.db.prepare('INSERT OR REPLACE INTO datasets VALUES (?,?)').run(d.id, JSON.stringify(d)); }
  saveExperiment(e: { id: string; created: string; status: string; [k: string]: unknown }) {
    this.db.prepare('INSERT OR REPLACE INTO experiments VALUES (?,?,?,?)').run(e.id, e.created, e.status, JSON.stringify(e));
  }
  experiment(id: string): any {
    const r = this.db.prepare('SELECT data FROM experiments WHERE id=?').get(id);
    return r ? JSON.parse(r.data as string) : undefined;
  }
  experiments(): any[] {
    return this.db.prepare('SELECT data FROM experiments ORDER BY created DESC LIMIT 100').all().map(r => JSON.parse(r.data as string));
  }
  delete(id: string) { return Number(this.db.prepare('DELETE FROM experiments WHERE id=?').run(id).changes) > 0; }
  close() { this.db.close(); }
}
