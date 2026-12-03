/**
 * Message protocol between the UI (main thread) and the reef Monte Carlo worker (worker.ts). Plain structured-clone
 * data: the scenario (including Infinity values) and the request go in unchanged; result arrays come back as
 * transferred Float64Array buffers.
 *
 * main → worker
 *   { type: 'run', id, request: MonteCarloRequest, chunkSize?, sensitivity?: { targets?: string[], tornado?: boolean } }
 *   { type: 'cancel', id }
 * worker → main
 *   { type: 'progress', id, done, total }                         after every chunk (default 50 draws)
 *   { type: 'result', id, result, spearman, signFlip, tornado }   per sensitivity target (default ['L4'])
 *   { type: 'cancelled', id, done }
 *   { type: 'error', id, message }
 */
import type { MonteCarloRequest, MonteCarloResult } from './montecarlo';
import type { SignFlipRow, SpearmanRow, TornadoResult } from './sensitivity';

export type ReefWorkerRequest =
  | {
      type: 'run';
      id: string;
      request: MonteCarloRequest;
      /** draws per chunk between progress messages (default 50) */
      chunkSize?: number;
      /** sensitivity analyses to compute in the worker after the draws (default: targets ['L4'], tornado true) */
      sensitivity?: { targets?: string[]; tornado?: boolean };
    }
  | { type: 'cancel'; id: string };

export type ReefWorkerResponse =
  | { type: 'progress'; id: string; done: number; total: number }
  | {
      type: 'result';
      id: string;
      result: MonteCarloResult;
      spearman: Record<string, SpearmanRow[]>;
      signFlip: Record<string, SignFlipRow[]>;
      tornado: Record<string, TornadoResult>;
    }
  | { type: 'cancelled'; id: string; done: number }
  | { type: 'error'; id: string; message: string };

export type ReefWorkerResult = Extract<ReefWorkerResponse, { type: 'result' }>;
