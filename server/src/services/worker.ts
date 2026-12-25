import { benchmark } from './benchmark.js';
process.on('message', async (message: any) => {
  try {
    const result = await benchmark(message.dataset, message.config, (text, fraction) => process.send?.({ type: 'progress', text, fraction }));
    process.send?.({ type: 'done', result });
  } catch (error) { process.send?.({ type: 'error', message: error instanceof Error ? error.message : 'Training failed' }); }
  finally { process.disconnect(); }
});
