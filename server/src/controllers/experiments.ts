import { fork, type ChildProcess } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import type { Store } from '../database/store.js';
import type { Dataset, Config } from '../types.js';
import { HttpError } from '../middleware/errors.js';

type Job = { worker: ChildProcess; cancel: (message: string) => void };
type Options = { spawn?: () => ChildProcess; timeoutMs?: number };
export class Experiments {
  active = new Map<string, Job>();
  private closed = false;
  constructor(public store: Store, private options: Options = {}) {
    for (const e of store.experiments()) if (e.status === 'running') {
      store.saveExperiment({ ...e, status: 'failed', error: 'Server restarted before completion. Rerun with saved configuration.' });
    }
  }
  start(dataset: Dataset, config: Config) {
    if (this.closed) throw new HttpError(503, 'The server is shutting down. Retry after it restarts.');
    if (this.active.size >= 1) throw new HttpError(409, 'Another experiment is running. Wait for it to finish.');
    const id = randomUUID(), created = new Date().toISOString();
    this.store.saveExperiment({ id, created, status: 'running', config,
      dataset: { id: dataset.id, name: dataset.name, version: dataset.version },
      progress: 0, message: 'Starting isolated training process' });
    let settled = false;
    let timeout: ReturnType<typeof setTimeout> | undefined;
    const finish = (patch: Record<string, unknown>) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      this.active.delete(id);
      const e = this.store.experiment(id);
      if (e?.status === 'running') this.store.saveExperiment({ ...e, ...patch });
    };
    const fail = (error: string) => finish({ status: 'failed', error, message: 'Experiment failed' });
    let worker: ChildProcess;
    try {
      worker = this.options.spawn?.() ?? fork(
        new URL(import.meta.url.endsWith('.ts') ? '../services/worker.ts' : '../services/worker.js', import.meta.url),
        [], { execArgv: import.meta.url.endsWith('.ts') ? ['--import','tsx'] : [], stdio: ['ignore','ignore','pipe','ipc'] });
    } catch {
      fail('Training process could not start. Check backend resources and retry.');
      throw new HttpError(500, 'Training process could not start.');
    }
    const cancel = (message: string) => { fail(message); worker.kill(); };
    this.active.set(id, { worker, cancel });
    timeout = setTimeout(() => cancel('Experiment exceeded the execution limit. Reduce sample count, epochs or model count.'), this.options.timeoutMs ?? 600000);
    worker.stderr?.on('data', data => { console.error(`[experiment ${id}] ${data.toString().trim()}`); });
    worker.on('message', (msg: any) => {
      if (settled) return;
      if (msg.type === 'done') return finish({ ...msg.result, status: 'completed', progress: 1, message: 'Completed' });
      if (msg.type === 'error') return cancel(msg.message || 'Training failed.');
      if (msg.type === 'progress') {
        const e = this.store.experiment(id);
        if (e) this.store.saveExperiment({ ...e, progress: msg.fraction, message: msg.text });
      }
    });
    worker.on('error', () => cancel('Training process failed to start or communicate. Check backend logs.'));
    // Exit can precede delivery of a buffered final IPC record. Only decide
    // that a result is missing after the process's channels have closed.
    worker.on('close', code => {
      if (!settled) fail(`Training process exited (${code ?? 'signal'}) without returning a result. Retry with a smaller budget.`);
    });
    worker.send({ dataset, config }, error => { if (error && !settled) cancel('Training process could not receive the experiment configuration.'); });
    return { id, status: 'running' };
  }
  shutdown() {
    this.closed = true;
    for (const job of [...this.active.values()]) job.cancel('Server stopped before completion. Rerun the saved configuration after restart.');
  }
}
