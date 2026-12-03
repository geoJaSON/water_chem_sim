/**
 * Browser helper: run the reef Monte Carlo in a dedicated Web Worker (worker.ts) and get a promise of the result.
 * Each call starts its own worker and terminates it when done, cancelled or failed. Importing this module is safe in
 * Node (tests): the Worker is only created when the function is called.
 */
import type { MonteCarloRequest } from './montecarlo';
import type { ReefWorkerRequest, ReefWorkerResponse, ReefWorkerResult } from './protocol';

export interface ReefWorkerHandle {
  /** resolves with the result message; rejects on error or cancellation (Error message "cancelled") */
  promise: Promise<ReefWorkerResult>;
  cancel(): void;
}

let counter = 0;

export function runMonteCarloInWorker(
  request: MonteCarloRequest,
  opts: { onProgress?: (done: number, total: number) => void; chunkSize?: number; sensitivity?: { targets?: string[]; tornado?: boolean } } = {},
): ReefWorkerHandle {
  const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
  const id = `reef-mc-${Date.now()}-${++counter}`;
  let settled = false;
  const promise = new Promise<ReefWorkerResult>((resolve, reject) => {
    worker.onmessage = (e: MessageEvent<ReefWorkerResponse>) => {
      const msg = e.data;
      if (msg.id !== id) return;
      if (msg.type === 'progress') opts.onProgress?.(msg.done, msg.total);
      else {
        settled = true;
        worker.terminate();
        if (msg.type === 'result') resolve(msg);
        else if (msg.type === 'cancelled') reject(new Error('cancelled'));
        else reject(new Error(msg.message));
      }
    };
    worker.onerror = (e: ErrorEvent) => {
      if (settled) return;
      settled = true;
      worker.terminate();
      reject(new Error(e.message || 'Reef Monte Carlo worker failed.'));
    };
  });
  const msg: ReefWorkerRequest = { type: 'run', id, request, chunkSize: opts.chunkSize, sensitivity: opts.sensitivity };
  worker.postMessage(msg);
  return {
    promise,
    cancel() {
      if (!settled) worker.postMessage({ type: 'cancel', id } satisfies ReefWorkerRequest);
    },
  };
}
