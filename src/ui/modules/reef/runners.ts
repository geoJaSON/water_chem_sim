/**
 * React hooks that run the heavy reef computations off the main thread, with progress, elapsed time and cancel:
 *  - useMonteCarlo: the science core's Monte Carlo worker (runMonteCarloInWorker, src/models/reef/workerClient.ts),
 *    which also returns the Spearman ranks, sign-flip tables and tornadoes for SENSITIVITY_TARGETS;
 *  - useBoxRun: the box-model time course in this tab's worker (./box.worker.ts).
 * If a worker cannot start, the same functions run on the main thread in small chunks with a yield to the browser
 * between chunks (the state says which mode was used). The last finished outcome stays visible while a new job runs.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  createMonteCarloRun,
  runMonteCarloInWorker,
  signFlipTable,
  spearmanSensitivity,
  tornado,
  type MonteCarloRequest,
  type MonteCarloResult,
  type ReefScenario,
  type ReefWorkerHandle,
  type SignFlipRow,
  type SpearmanRow,
  type TornadoResult,
} from '../../../models/reef';
import { describeJobError, executeBoxJob, type BoxJob, type JobRequest, type JobResponse, type TimeCourse } from './jobs';

export type RunStatus = 'idle' | 'running' | 'done' | 'error' | 'cancelled';
export type RunMode = 'worker' | 'main thread' | null;

/** Outputs the sensitivity analyses are computed for (worker and fallback alike). */
export const SENSITIVITY_TARGETS = ['L4', 'L3', 'L7'] as const;
export type SensitivityTarget = (typeof SENSITIVITY_TARGETS)[number];

const yieldToBrowser = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

function useElapsed() {
  const timer = useRef<number | null>(null);
  const stop = useCallback(() => {
    if (timer.current !== null) {
      window.clearInterval(timer.current);
      timer.current = null;
    }
  }, []);
  const start = useCallback(
    (tick: () => void) => {
      stop();
      timer.current = window.setInterval(tick, 250);
    },
    [stop],
  );
  useEffect(() => stop, [stop]);
  return { start, stop };
}

// ---------------------------------------------------------------------------------------------------------------
// Monte Carlo
// ---------------------------------------------------------------------------------------------------------------

/**
 * The main-thread fallback: the same functions as the worker (createMonteCarloRun in chunks, then the Spearman ranks,
 * sign-flip tables and tornadoes of SENSITIVITY_TARGETS), yielding to the browser between chunks. Returns null when
 * cancelled. Same request and seed → the same numbers as the worker and as runMonteCarlo.
 */
export async function runMonteCarloChunked(
  req: MonteCarloRequest,
  hooks: { cancelled?: () => boolean; onProgress?: (done: number, total: number) => void; chunk?: number } = {},
): Promise<Pick<McOutcome, 'result' | 'spearman' | 'signFlip' | 'tornado'> | null> {
  const cancelled = hooks.cancelled ?? (() => false);
  const mc = createMonteCarloRun(req);
  while (mc.done < mc.total) {
    await yieldToBrowser();
    if (cancelled()) return null;
    const done = mc.step(hooks.chunk ?? 25);
    hooks.onProgress?.(done, mc.total);
  }
  const result = mc.result();
  const spearman: Record<string, SpearmanRow[]> = {};
  const signFlip: Record<string, SignFlipRow[]> = {};
  const tornadoes: Record<string, TornadoResult> = {};
  for (const t of SENSITIVITY_TARGETS) {
    await yieldToBrowser();
    if (cancelled()) return null;
    spearman[t] = spearmanSensitivity(result, t, req.scenario);
    signFlip[t] = signFlipTable(result, t, req.scenario);
    tornadoes[t] = tornado({ scenario: req.scenario, options: req.options, atmosphere: req.atmosphere, psiOverride: req.psiOverride }, t);
  }
  return { result, spearman, signFlip, tornado: tornadoes };
}

export interface McOutcome {
  result: MonteCarloResult;
  spearman: Record<string, SpearmanRow[]>;
  signFlip: Record<string, SignFlipRow[]>;
  tornado: Record<string, TornadoResult>;
  /** the scenario the draws were made for (labels and statuses of the sampled parameters) */
  scenario: ReefScenario;
  /** identity of the inputs (staleness check) */
  key: string;
  mode: RunMode;
}

export interface McState {
  status: RunStatus;
  done: number;
  total: number;
  startedAt: number | null;
  elapsedMs: number;
  outcome: McOutcome | null;
  error: string | null;
  mode: RunMode;
}

const MC_IDLE: McState = { status: 'idle', done: 0, total: 0, startedAt: null, elapsedMs: 0, outcome: null, error: null, mode: null };

export function useMonteCarlo() {
  const [state, setState] = useState<McState>(MC_IDLE);
  const jobId = useRef(0);
  const handle = useRef<ReefWorkerHandle | null>(null);
  const workerBroken = useRef(false);
  const elapsed = useElapsed();

  const finish = useCallback(
    (id: number, patch: Partial<McState>) => {
      if (id !== jobId.current) return;
      elapsed.stop();
      handle.current = null;
      setState((s) => ({ ...s, ...patch, elapsedMs: s.startedAt !== null ? performance.now() - s.startedAt : s.elapsedMs }));
    },
    [elapsed],
  );

  const runMain = useCallback(
    async (id: number, req: MonteCarloRequest, key: string, afterWorkerFailure: boolean) => {
      setState((s) => (id === jobId.current ? { ...s, mode: 'main thread' } : s));
      try {
        const out = await runMonteCarloChunked(req, {
          cancelled: () => id !== jobId.current,
          onProgress: (done, total) => setState((s) => (id === jobId.current ? { ...s, done, total } : s)),
        });
        if (!out) return;
        finish(id, { status: 'done', outcome: { ...out, scenario: req.scenario, key, mode: 'main thread' }, error: null, mode: 'main thread' });
      } catch (e) {
        // the same failure on the main thread means the inputs, not the worker, are at fault
        if (afterWorkerFailure) workerBroken.current = false;
        finish(id, { status: 'error', outcome: null, error: describeJobError(e), mode: 'main thread' });
      }
    },
    [finish],
  );

  const run = useCallback(
    (req: MonteCarloRequest, key: string) => {
      handle.current?.cancel();
      handle.current = null;
      const id = ++jobId.current;
      const startedAt = performance.now();
      setState((s) => ({ ...s, status: 'running', done: 0, total: req.draws ?? 2000, startedAt, elapsedMs: 0, error: null, mode: null }));
      elapsed.start(() => setState((s) => (s.status === 'running' && s.startedAt !== null ? { ...s, elapsedMs: performance.now() - s.startedAt } : s)));
      if (!workerBroken.current && typeof Worker !== 'undefined') {
        let heard = false;
        try {
          const h = runMonteCarloInWorker(req, {
            chunkSize: 50,
            sensitivity: { targets: [...SENSITIVITY_TARGETS], tornado: true },
            onProgress: (done, total) => {
              heard = true;
              setState((s) => (id === jobId.current ? { ...s, done, total, mode: 'worker' } : s));
            },
          });
          handle.current = h;
          h.promise.then(
            (msg) =>
              finish(id, {
                status: 'done',
                outcome: { result: msg.result, spearman: msg.spearman, signFlip: msg.signFlip, tornado: msg.tornado, scenario: req.scenario, key, mode: 'worker' },
                error: null,
                mode: 'worker',
              }),
            (err: unknown) => {
              if (id !== jobId.current) return;
              const message = describeJobError(err);
              if (message === 'cancelled') finish(id, { status: 'cancelled' });
              else if (!heard) {
                // the worker never reported: it may not load here; run on the main thread instead
                workerBroken.current = true;
                handle.current = null;
                void runMain(id, req, key, true);
              } else finish(id, { status: 'error', outcome: null, error: message, mode: 'worker' });
            },
          );
          return;
        } catch {
          workerBroken.current = true;
        }
      }
      void runMain(id, req, key, false);
    },
    [elapsed, finish, runMain],
  );

  const cancel = useCallback(() => {
    handle.current?.cancel();
    handle.current = null;
    jobId.current++;
    elapsed.stop();
    setState((s) => (s.status === 'running' ? { ...s, status: 'cancelled' } : s));
  }, [elapsed]);

  useEffect(
    () => () => {
      handle.current?.cancel();
      jobId.current++;
    },
    [],
  );

  return { state, run, cancel };
}

// ---------------------------------------------------------------------------------------------------------------
// Box-model time course
// ---------------------------------------------------------------------------------------------------------------

export interface BoxRunState {
  status: RunStatus;
  startedAt: number | null;
  elapsedMs: number;
  result: TimeCourse | null;
  key: string | null;
  error: string | null;
  mode: RunMode;
}

const BOX_IDLE: BoxRunState = { status: 'idle', startedAt: null, elapsedMs: 0, result: null, key: null, error: null, mode: null };

export function useBoxRun() {
  const [state, setState] = useState<BoxRunState>(BOX_IDLE);
  const workerRef = useRef<Worker | null>(null);
  const workerBroken = useRef(false);
  const jobId = useRef(0);
  const busy = useRef(false);
  const elapsed = useElapsed();

  const finish = useCallback(
    (id: number, patch: Partial<BoxRunState>) => {
      if (id !== jobId.current) return;
      busy.current = false;
      elapsed.stop();
      setState((s) => ({ ...s, ...patch, elapsedMs: s.startedAt !== null ? performance.now() - s.startedAt : s.elapsedMs }));
    },
    [elapsed],
  );

  const killWorker = useCallback(() => {
    workerRef.current?.terminate();
    workerRef.current = null;
  }, []);

  const runMain = useCallback(
    async (id: number, job: BoxJob, key: string) => {
      setState((s) => (id === jobId.current ? { ...s, mode: 'main thread' } : s));
      await yieldToBrowser();
      if (id !== jobId.current) return;
      try {
        finish(id, { status: 'done', result: executeBoxJob(job), key, error: null, mode: 'main thread' });
      } catch (e) {
        finish(id, { status: 'error', result: null, key: null, error: describeJobError(e), mode: 'main thread' });
      }
    },
    [finish],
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

  const run = useCallback(
    (job: BoxJob, key: string) => {
      // a new job supersedes a running one (its worker may be busy: replace it)
      if (busy.current) killWorker();
      busy.current = true;
      const id = ++jobId.current;
      const startedAt = performance.now();
      setState((s) => ({ ...s, status: 'running', startedAt, elapsedMs: 0, error: null, mode: null }));
      elapsed.start(() => setState((s) => (s.status === 'running' && s.startedAt !== null ? { ...s, elapsedMs: performance.now() - s.startedAt } : s)));
      const worker = getWorker();
      if (!worker) {
        void runMain(id, job, key);
        return;
      }
      let heard = false;
      worker.onmessage = (e: MessageEvent<JobResponse>) => {
        const msg = e.data;
        if (msg.id !== jobId.current) return;
        heard = true;
        if (msg.type === 'done') finish(msg.id, { status: 'done', result: msg.timeCourse, key, error: null, mode: 'worker' });
        else finish(msg.id, { status: 'error', result: null, key: null, error: msg.message, mode: 'worker' });
      };
      worker.onerror = (e: ErrorEvent) => {
        e.preventDefault();
        worker.terminate();
        if (workerRef.current === worker) workerRef.current = null;
        if (!heard && id === jobId.current) {
          workerBroken.current = true;
          void runMain(id, job, key);
        } else finish(id, { status: 'error', result: null, key: null, error: e.message || 'The background worker failed.', mode: 'worker' });
      };
      const req: JobRequest = { id, job };
      try {
        worker.postMessage(req);
      } catch (e) {
        finish(id, { status: 'error', result: null, key: null, error: `Could not send the job to the worker: ${describeJobError(e)}`, mode: 'worker' });
      }
    },
    [elapsed, finish, getWorker, killWorker, runMain],
  );

  const cancel = useCallback(() => {
    jobId.current++;
    busy.current = false;
    elapsed.stop();
    killWorker();
    setState((s) => (s.status === 'running' ? { ...s, status: 'cancelled' } : s));
  }, [elapsed, killWorker]);

  useEffect(
    () => () => {
      jobId.current++;
      workerRef.current?.terminate();
      workerRef.current = null;
    },
    [],
  );

  return { state, run, cancel };
}
