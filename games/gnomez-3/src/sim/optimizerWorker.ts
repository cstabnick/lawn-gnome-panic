import { createSim, type DeadGridSim, type SimParams, type SimStats } from './bridge';

export interface WorkerEvalRequest {
  id: number;
  seed: number;
  params: SimParams;
  ticks: number;
}

export interface WorkerEvalResponse {
  id: number;
  stats?: SimStats;
  error?: string;
}

interface WorkerScopeLike {
  onmessage: ((ev: MessageEvent<WorkerEvalRequest>) => void) | null;
  postMessage(msg: WorkerEvalResponse): void;
}

const scope = globalThis as unknown as WorkerScopeLike;
let simPromise: Promise<DeadGridSim> | null = null;

scope.onmessage = async (ev: MessageEvent<WorkerEvalRequest>) => {
  const { id, seed, params, ticks } = ev.data;
  try {
    if (!simPromise) {
      simPromise = createSim(seed, params);
    }
    const sim = await simPromise;
    sim.reset(seed, params);
    sim.step(ticks);
    scope.postMessage({ id, stats: sim.readStats() });
  } catch (err) {
    scope.postMessage({ id, error: err instanceof Error ? err.message : String(err) });
  }
};
