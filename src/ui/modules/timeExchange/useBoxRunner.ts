/**
 * Runs box-model jobs in a Web Worker (created on first use, terminated on cancel or unmount) with progress, elapsed
 * time and cancellation. If a worker cannot be created or fails to load, jobs run on the main thread one sub-run at a
 * time with a yield to the browser between sub-runs (the state says which mode was used).
 *
 * The previous outcome stays available while a new job runs (so the page does not jump); it is replaced when the
 * new job finishes and cleared if it fails.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import type { WorkerRequest, WorkerResponse } from './protocol';
import { describeJobError, jobSize, runSingle, runSweepItem, type JobOutcome, type JobProgress, type RunJob, type SweepItem } from './runner';

export type RunStatus = 'idle' | 'running' | 'done' | 'error' | 'cancelled';

export interface RunnerState<M> {
  status: RunStatus;
  progress: JobProgress | null;
  startedAt: number | null;
  elapsedMs: number;
  /** last finished outcome (kept while a new job runs) */
  outcome: JobOutcome | null;
  /** caller's metadata for the job that produced `outcome` */
  outcomeMeta: M | null;
  error: string | null;
  mode: 'worker' | 'main thread' | null;
}

function initialState<M>(): RunnerState<M> {
  return { status: 'idle', progress: null, startedAt: null, elapsedMs: 0, outcome: null, outcomeMeta: null, error: null, mode: null };
}

const yieldToBrowser = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

export function useBoxRunner<M = unknown>() {
  const [state, setState] = useState<RunnerState<M>>(initialState);
  const workerRef = useRef<Worker | null>(null);
  const workerBroken = useRef(false);
  const jobId = useRef(0);
  const jobMeta = useRef<M | null>(null);
  const timer = useRef<number | null>(null);
  /** the job in progress, so it can be re-dispatched if an unmount/remount cycle (StrictMode) interrupts it */
  const inFlight = useRef<{ job: RunJob; meta: M } | null>(null);

  const stopTimer = useCallback(() => {
    if (timer.current !== null) {
      window.clearInterval(timer.current);
      timer.current = null;
    }
  }, []);

  const finishDone = useCallback(
    (id: number, outcome: JobOutcome, mode: RunnerState<M>['mode']) => {
      if (id !== jobId.current) return;
      stopTimer();
      inFlight.current = null;
      const meta = jobMeta.current;
      setState((s) => ({
        ...s,
        status: 'done',
        outcome,
        outcomeMeta: meta,
        error: null,
        mode,
        progress: null,
        elapsedMs: s.startedAt !== null ? performance.now() - s.startedAt : s.elapsedMs,
      }));
    },
    [stopTimer],
  );

  const finishError = useCallback(
    (id: number, error: string, mode: RunnerState<M>['mode']) => {
      if (id !== jobId.current) return;
      stopTimer();
      inFlight.current = null;
      setState((s) => ({
        ...s,
        status: 'error',
        outcome: null,
        outcomeMeta: null,
        error,
        mode,
        progress: null,
        elapsedMs: s.startedAt !== null ? performance.now() - s.startedAt : s.elapsedMs,
      }));
    },
    [stopTimer],
  );

  const runOnMainThread = useCallback(
    async (id: number, job: RunJob) => {
      const mode = 'main thread' as const;
      setState((s) => ({ ...s, mode }));
      try {
        await yieldToBrowser();
        if (id !== jobId.current) return;
        if (job.kind === 'single') {
          setState((s) => ({ ...s, progress: { done: 0, total: 1, label: 'Run and counterfactual twin' } }));
          await yieldToBrowser();
          if (id !== jobId.current) return;
          finishDone(id, runSingle(job.config), mode);
          return;
        }
        const items: SweepItem[] = [];
        for (let i = 0; i < job.residenceTimes.length; i++) {
          if (id !== jobId.current) return;
          setState((s) => ({ ...s, progress: { done: i, total: job.residenceTimes.length, label: `τ_res = ${job.residenceTimes[i]} d` } }));
          await yieldToBrowser();
          if (id !== jobId.current) return;
          items.push(runSweepItem(job, i));
        }
        finishDone(id, { kind: 'sweep', base: job.config, items }, mode);
      } catch (e) {
        finishError(id, describeJobError(e), mode);
      }
    },
    [finishDone, finishError],
  );

  const getWorker = useCallback((): Worker | null => {
    if (workerBroken.current) return null;
    if (workerRef.current) return workerRef.current;
    if (typeof Worker === 'undefined') {
      workerBroken.current = true;
      return null;
    }
    try {
      workerRef.current = new Worker(new URL('./box.worker.ts', import.meta.url), { type: 'module' });
      return workerRef.current;
    } catch {
      workerBroken.current = true;
      return null;
    }
  }, []);

  const killWorker = useCallback(() => {
    if (workerRef.current) {
      workerRef.current.terminate();
      workerRef.current = null;
    }
  }, []);

  const run = useCallback(
    (job: RunJob, meta: M) => {
      // a new job supersedes a running one (its worker may be busy: replace it)
      if (jobMeta.current !== null && timer.current !== null) killWorker();
      const id = ++jobId.current;
      jobMeta.current = meta;
      inFlight.current = { job, meta };
      const startedAt = performance.now();
      stopTimer();
      setState((s) => ({
        ...s,
        status: 'running',
        progress: { done: 0, total: jobSize(job), label: 'Starting' },
        startedAt,
        elapsedMs: 0,
        error: null,
        mode: null,
      }));
      timer.current = window.setInterval(() => {
        setState((s) => (s.status === 'running' && s.startedAt !== null ? { ...s, elapsedMs: performance.now() - s.startedAt } : s));
      }, 250);

      const worker = getWorker();
      if (!worker) {
        void runOnMainThread(id, job);
        return;
      }
      let heard = false;
      worker.onmessage = (e: MessageEvent<WorkerResponse>) => {
        const msg = e.data;
        if (msg.id !== jobId.current) return;
        heard = true;
        if (msg.type === 'progress') setState((s) => ({ ...s, progress: msg.progress, mode: 'worker' }));
        else if (msg.type === 'done') finishDone(msg.id, msg.outcome, 'worker');
        else finishError(msg.id, msg.message, 'worker');
      };
      worker.onerror = (e: ErrorEvent) => {
        e.preventDefault();
        worker.terminate();
        if (workerRef.current === worker) workerRef.current = null;
        if (!heard && id === jobId.current) {
          // the worker script could not run here: use the main thread for this and later jobs
          workerBroken.current = true;
          void runOnMainThread(id, job);
        } else {
          finishError(id, e.message || 'The background worker failed.', 'worker');
        }
      };
      const req: WorkerRequest = { id, job };
      try {
        worker.postMessage(req);
      } catch (e) {
        finishError(id, `Could not send the job to the worker: ${describeJobError(e)}`, 'worker');
      }
    },
    [finishDone, finishError, getWorker, killWorker, runOnMainThread, stopTimer],
  );

  const cancel = useCallback(() => {
    jobId.current++;
    inFlight.current = null;
    stopTimer();
    killWorker();
    setState((s) => (s.status === 'running' ? { ...s, status: 'cancelled', progress: null } : s));
  }, [killWorker, stopTimer]);

  /** Cancel anything running and forget the last outcome. */
  const reset = useCallback(() => {
    jobId.current++;
    inFlight.current = null;
    stopTimer();
    killWorker();
    setState(initialState<M>());
  }, [killWorker, stopTimer]);

  useEffect(() => {
    // React StrictMode (development builds) unmounts and remounts every component once. The cleanup below then kills
    // a job started during the first mount (e.g. the tab's auto-run), which would stay 'running' forever: send it
    // again. After a real unmount there is no remount, so nothing is re-sent.
    const pending = inFlight.current;
    if (pending && workerRef.current === null && timer.current === null) run(pending.job, pending.meta);
    return () => {
      stopTimer();
      jobId.current++; // stops a main-thread job between sub-runs; late worker messages are ignored
      workerRef.current?.terminate();
      workerRef.current = null;
    };
  }, [run, stopTimer]);

  return { state, run, cancel, reset };
}
