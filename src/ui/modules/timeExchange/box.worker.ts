/**
 * Web Worker for the Time & exchange tab: runs box-model jobs (./runner.ts) off the main thread so the page never
 * freezes, posting progress before every sub-run. Message protocol: ./protocol.ts.
 */
import type { WorkerRequest, WorkerResponse } from './protocol';
import { describeJobError, executeJob } from './runner';

const scope = self as unknown as DedicatedWorkerGlobalScope;

scope.onmessage = (e: MessageEvent<WorkerRequest>) => {
  const { id, job } = e.data;
  const post = (msg: WorkerResponse) => scope.postMessage(msg);
  try {
    const outcome = executeJob(job, (progress) => post({ id, type: 'progress', progress }));
    post({ id, type: 'done', outcome });
  } catch (err) {
    post({ id, type: 'error', message: describeJobError(err) });
  }
};
