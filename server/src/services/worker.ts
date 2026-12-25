import { benchmark } from './benchmark.js';

// Large benchmark records can exceed the IPC pipe buffer. Disconnecting before
// this callback fires can drop the terminal message on fast Linux workers.
function sendTerminal(message: unknown) {
  return new Promise<void>((resolve, reject) => {
    if (!process.connected || !process.send) return reject(new Error('Parent IPC channel closed.'));
    process.send(message, (error: Error | null) => error ? reject(error) : resolve());
  });
}
process.on('message', async (message: any) => {
  try {
    const result = await benchmark(message.dataset, message.config, (text, fraction) => process.send?.({ type: 'progress', text, fraction }));
    await sendTerminal({ type: 'done', result });
  } catch (error) {
    await sendTerminal({ type: 'error', message: error instanceof Error ? error.message : 'Training failed' })
      .catch(() => { process.exitCode = 1; });
  } finally { if (process.connected) process.disconnect(); }
});
