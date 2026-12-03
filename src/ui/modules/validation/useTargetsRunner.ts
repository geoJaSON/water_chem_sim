/**
 * Runs the validation targets in a Web Worker (created per run, terminated on cancel, rerun or unmount), streaming
 * one result per target. If a worker cannot be created or its script fails to load, the targets run on the main
 * thread one at a time with a yield to the browser between targets (the state says which mode was used).
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import type { TargetRun } from './logic/results';
import { runTargetAt, targetCount } from './targetsRunner';

export interface WorkerRequest {
  id: number;
  type: 'run';
}

export type WorkerResponse =
  | { id: number; type: 'progress'; done: number; total: number }
  | { id: number; type: 'result'; result: TargetRun }
  | { id: number; type: 'done' }
  | { id: number; type: 'error'; message: string };

export type RunStatus = 'idle' | 'running' | 'done' | 'error' | 'cancelled';

export interface RunnerState {
  status: RunStatus;
  done: number;
  total: number;
  /** one slot per target index; undefined = not run (in this run) */
  results: (TargetRun | undefined)[];
  startedAt: number | null;
  elapsedMs: number;
  finishedAt: string | null;
  mode: 'worker' | 'main thread' | null;
  error: string | null;
}

function initialState(): RunnerState {
  return { status: 'idle', done: 0, total: targetCount(), results: [], startedAt: null, elapsedMs: 0, finishedAt: null, mode: null, error: null };
}

const yieldToBrowser = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

export function useTargetsRunner() {
  const [state, setState] = useState<RunnerState>(initialState);
  const workerRef = useRef<Worker | null>(null);
  const runId = useRef(0);
  const timer = useRef<number | null>(null);

  const stopTimer = useCallback(() => {
    if (timer.current !== null) {
      window.clearInterval(timer.current);
      timer.current = null;
    }
  }, []);

  const stopWorker = useCallback(() => {
    workerRef.current?.terminate();
    workerRef.current = null;
  }, []);

  const finish = useCallback(
    (id: number, patch: Partial<RunnerState>) => {
      if (id !== runId.current) return;
      stopTimer();
      stopWorker();
      setState((s) => ({
        ...s,
        ...patch,
        elapsedMs: s.startedAt !== null ? performance.now() - s.startedAt : s.elapsedMs,
        finishedAt: new Date().toISOString(),
      }));
    },
    [stopTimer, stopWorker],
  );

  const addResult = useCallback((id: number, result: TargetRun) => {
    if (id !== runId.current) return;
    setState((s) => {
      const results = s.results.slice();
      results[result.index] = result;
      return { ...s, results, done: Math.max(s.done, result.index + 1) };
    });
  }, []);

  const runOnMainThread = useCallback(
    async (id: number) => {
      setState((s) => ({ ...s, mode: 'main thread' }));
      try {
        const total = targetCount();
        for (let i = 0; i < total; i++) {
          await yieldToBrowser();
          if (id !== runId.current) return;
          addResult(id, runTargetAt(i));
        }
        finish(id, { status: 'done' });
      } catch (e) {
        finish(id, { status: 'error', error: e instanceof Error ? e.message : String(e) });
      }
    },
    [addResult, finish],
  );

  const run = useCallback(() => {
    stopWorker();
    stopTimer();
    const id = ++runId.current;
    const startedAt = performance.now();
    setState({ ...initialState(), status: 'running', startedAt });
    timer.current = window.setInterval(() => {
      setState((s) => (s.status === 'running' && s.startedAt !== null ? { ...s, elapsedMs: performance.now() - s.startedAt } : s));
    }, 200);

    let worker: Worker | null = null;
    if (typeof Worker !== 'undefined') {
      try {
        worker = new Worker(new URL('./targets.worker.ts', import.meta.url), { type: 'module' });
      } catch {
        worker = null;
      }
    }
    if (!worker) {
      void runOnMainThread(id);
      return;
    }
    workerRef.current = worker;
    let heard = false;
    worker.onmessage = (e: MessageEvent<WorkerResponse>) => {
      const msg = e.data;
      if (msg.id !== runId.current) return;
      heard = true;
      if (msg.type === 'progress') setState((s) => ({ ...s, mode: 'worker', total: msg.total }));
      else if (msg.type === 'result') addResult(msg.id, msg.result);
      else if (msg.type === 'done') finish(msg.id, { status: 'done', mode: 'worker' });
      else finish(msg.id, { status: 'error', error: msg.message, mode: 'worker' });
    };
    worker.onerror = (e: ErrorEvent) => {
      e.preventDefault();
      if (id !== runId.current) return;
      stopWorker();
      if (!heard) void runOnMainThread(id);
      else finish(id, { status: 'error', error: e.message || 'The background worker failed.' });
    };
    const req: WorkerRequest = { id, type: 'run' };
    try {
      worker.postMessage(req);
    } catch (e) {
      finish(id, { status: 'error', error: `Could not start the worker: ${e instanceof Error ? e.message : String(e)}` });
    }
  }, [addResult, finish, runOnMainThread, stopTimer, stopWorker]);

  const cancel = useCallback(() => {
    runId.current++;
    stopTimer();
    stopWorker();
    setState((s) => (s.status === 'running' ? { ...s, status: 'cancelled', finishedAt: new Date().toISOString() } : s));
  }, [stopTimer, stopWorker]);

  useEffect(
    () => () => {
      runId.current++;
      stopTimer();
      stopWorker();
    },
    [stopTimer, stopWorker],
  );

  return { state, run, cancel };
}
