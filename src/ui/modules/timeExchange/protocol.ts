/** Messages between the Time & exchange tab and its worker (./box.worker.ts). */
import type { JobOutcome, JobProgress, RunJob } from './runner';

export interface WorkerRequest {
  id: number;
  job: RunJob;
}

export type WorkerResponse =
  | { id: number; type: 'progress'; progress: JobProgress }
  | { id: number; type: 'done'; outcome: JobOutcome }
  | { id: number; type: 'error'; message: string };
