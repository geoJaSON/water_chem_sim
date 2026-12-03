/**
 * Web Worker running the reef Monte Carlo off the main thread (message protocol documented in ./index.ts).
 * It calls exactly the functions the tests call synchronously (montecarlo.ts, sensitivity.ts), in chunks, yielding
 * between chunks so a 'cancel' message can arrive. Results are identical to runMonteCarlo for the same request.
 */
import { createMonteCarloRun } from './montecarlo';
import type { ReefWorkerRequest, ReefWorkerResponse } from './protocol';
import { signFlipTable, spearmanSensitivity, tornado, type SignFlipRow, type SpearmanRow, type TornadoResult } from './sensitivity';

interface WorkerScope {
  onmessage: ((e: MessageEvent<ReefWorkerRequest>) => void) | null;
  postMessage(message: ReefWorkerResponse, transfer?: Transferable[]): void;
}

const ctx = self as unknown as WorkerScope;
const cancelled = new Set<string>();

const yieldToEvents = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

async function run(req: Extract<ReefWorkerRequest, { type: 'run' }>): Promise<void> {
  const { id } = req;
  try {
    const mc = createMonteCarloRun(req.request);
    const chunk = Math.max(1, Math.floor(req.chunkSize ?? 50));
    while (mc.done < mc.total) {
      if (cancelled.has(id)) {
        cancelled.delete(id);
        ctx.postMessage({ type: 'cancelled', id, done: mc.done });
        return;
      }
      mc.step(chunk);
      ctx.postMessage({ type: 'progress', id, done: mc.done, total: mc.total });
      await yieldToEvents();
    }
    const result = mc.result();
    const targets = req.sensitivity?.targets ?? ['L4'];
    const spearman: Record<string, SpearmanRow[]> = {};
    const signFlip: Record<string, SignFlipRow[]> = {};
    const tornadoes: Record<string, TornadoResult> = {};
    for (const t of targets) {
      spearman[t] = spearmanSensitivity(result, t, req.request.scenario);
      signFlip[t] = signFlipTable(result, t, req.request.scenario);
      if (req.sensitivity?.tornado ?? true) {
        if (cancelled.has(id)) break;
        tornadoes[t] = tornado(
          { scenario: req.request.scenario, options: req.request.options, atmosphere: req.request.atmosphere, psiOverride: req.request.psiOverride },
          t,
        );
        await yieldToEvents();
      }
    }
    if (cancelled.has(id)) {
      cancelled.delete(id);
      ctx.postMessage({ type: 'cancelled', id, done: mc.done });
      return;
    }
    const transfer: Transferable[] = [];
    for (const a of Object.values(result.inputs)) transfer.push(a.buffer as ArrayBuffer);
    for (const a of Object.values(result.outputs)) transfer.push(a.buffer as ArrayBuffer);
    ctx.postMessage({ type: 'result', id, result, spearman, signFlip, tornado: tornadoes }, transfer);
  } catch (e) {
    ctx.postMessage({ type: 'error', id, message: e instanceof Error ? e.message : String(e) });
  }
}

ctx.onmessage = (e: MessageEvent<ReefWorkerRequest>) => {
  const msg = e.data;
  if (msg.type === 'cancel') cancelled.add(msg.id);
  else if (msg.type === 'run') void run(msg);
};
