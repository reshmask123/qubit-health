import { fork } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import type { Store } from '../database/store.js';
import type { Dataset, Config } from '../types.js';
export class Experiments {
  active = new Map<string, ReturnType<typeof fork>>();
  constructor(public store: Store) {
    for (const e of store.experiments()) if (e.status === 'running') store.saveExperiment({ ...e, status: 'failed', error: 'Server restarted before completion. Rerun with saved configuration.' });
  }
  start(dataset: Dataset, config: Config) {
    if (this.active.size >= 1) throw new Error('Another experiment is running. Wait for it to finish.');
    const id = randomUUID(), created = new Date().toISOString();
    this.store.saveExperiment({ id, created, status: 'running', config, dataset: { id: dataset.id, name: dataset.name, version: dataset.version }, progress: 0, message: 'Starting isolated training process' });
    const worker = fork(new URL(import.meta.url.endsWith('.ts') ? '../services/worker.ts' : '../services/worker.js', import.meta.url),
      [], { execArgv: import.meta.url.endsWith('.ts') ? ['--import', 'tsx'] : [], stdio: ['ignore', 'ignore', 'pipe', 'ipc'] });
    this.active.set(id, worker);
    let stderr = '';
    worker.stderr?.on('data', d => { stderr = (stderr + d.toString()).slice(-1000); });
    const timeout = setTimeout(() => { worker.kill(); fail('Experiment exceeded the 10-minute execution limit. Reduce sample count, epochs or model count.'); }, 600000);
    const fail = (error: string) => {
      const e = this.store.experiment(id);
      if (e?.status === 'running') this.store.saveExperiment({ ...e, status: 'failed', error });
    };
    worker.on('message', (msg: any) => {
      const e = this.store.experiment(id);
      if (!e || e.status !== 'running') return;
      if (msg.type === 'progress') this.store.saveExperiment({ ...e, progress: msg.fraction, message: msg.text });
      if (msg.type === 'done') this.store.saveExperiment({ ...e, ...msg.result, status: 'completed', progress: 1, message: 'Completed' });
      if (msg.type === 'error') fail(msg.message);
    });
    worker.on('error', e => fail(e.message));
    worker.on('exit', code => { clearTimeout(timeout); this.active.delete(id); if (code !== 0) fail(`Training process exited (${code}). ${stderr}`); });
    worker.send({ dataset, config });
    return { id, status: 'running' };
  }
}
