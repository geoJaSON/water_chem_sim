/**
 * Web Worker for the Validation tab: runs every validation target off the main thread, posting each result as soon
 * as its target finishes so the page never freezes. Message protocol: ./useTargetsRunner.ts.
 */
import { runTargetAt, targetCount } from './targetsRunner';
import type { WorkerRequest, WorkerResponse } from './useTargetsRunner';

const scope = self as unknown as DedicatedWorkerGlobalScope;

scope.onmessage = (e: MessageEvent<WorkerRequest>) => {
  const { id } = e.data;
  const post = (msg: WorkerResponse) => scope.postMessage(msg);
  try {
    const total = targetCount();
    for (let i = 0; i < total; i++) {
      post({ id, type: 'progress', done: i, total });
      post({ id, type: 'result', result: runTargetAt(i) });
    }
    post({ id, type: 'done' });
  } catch (err) {
    post({ id, type: 'error', message: err instanceof Error ? err.message : String(err) });
  }
};
