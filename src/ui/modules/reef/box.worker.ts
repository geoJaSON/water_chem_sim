/**
 * Web Worker of the Reef model tab: runs the reef-vs-control box-model time course (./jobs.ts) off the main thread.
 * Messages: ./jobs.ts (JobRequest → JobResponse). The Monte Carlo has its own worker in src/models/reef/worker.ts.
 */
import { describeJobError, executeBoxJob, type JobRequest, type JobResponse } from './jobs';

const scope = self as unknown as DedicatedWorkerGlobalScope;

scope.onmessage = (e: MessageEvent<JobRequest>) => {
  const { id, job } = e.data;
  const post = (msg: JobResponse) => scope.postMessage(msg);
  try {
    post({ id, type: 'done', timeCourse: executeBoxJob(job) });
  } catch (err) {
    post({ id, type: 'error', message: describeJobError(err) });
  }
};
