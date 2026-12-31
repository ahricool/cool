import type { ToonBatch } from './toon';

// Run in parallel with the world import and mountain construction. A blocked
// worker, failed download or stale asset falls back to local generation.
export function loadGarden(signal: AbortSignal) {
  return new Promise<ToonBatch[] | undefined>((resolve) => {
    if (signal.aborted) return resolve(undefined);
    let worker: Worker;
    try {
      worker = new Worker(new URL('./garden.worker.ts', import.meta.url), {
        type: 'module',
      });
    } catch {
      return resolve(undefined);
    }
    const cancel = () => finish(undefined);
    const timeout = setTimeout(cancel, 5000);
    function finish(batches: ToonBatch[] | undefined) {
      clearTimeout(timeout);
      signal.removeEventListener('abort', cancel);
      worker.terminate();
      resolve(batches);
    }
    signal.addEventListener('abort', cancel);
    worker.onmessage = (event: MessageEvent<ToonBatch[]>) => finish(event.data);
    worker.onmessageerror = cancel;
    worker.onerror = (event) => {
      event.preventDefault();
      cancel();
    };
  });
}
