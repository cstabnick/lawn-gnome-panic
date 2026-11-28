import { createSim, type DeadGridSim, type SimParams, type SimStats } from './bridge';
import type { WorkerEvalRequest, WorkerEvalResponse } from './optimizerWorker';

export interface SimEvalJob {
  seed: number;
  params: SimParams;
  ticks: number;
}

export interface SimEvalRunner {
  readonly workers: number;
  readonly mode: 'workers' | 'single';
  runBatch(
    jobs: SimEvalJob[],
    onJobDone?: (jobIdx: number, stats: SimStats) => void,
    shouldStop?: () => boolean,
  ): Promise<(SimStats | null)[]>;
  dispose(): void;
}

export function getDefaultWorkerCount(): number {
  if (typeof Worker === 'undefined') return 1;
  const cores = typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 4 : 4;
  return Math.max(1, Math.min(cores, 16));
}

const yieldTick = (): Promise<void> => new Promise((r) => setTimeout(r, 0));

function createSingleThreadRunner(existingSim?: DeadGridSim): SimEvalRunner {
  let sim: DeadGridSim | null = existingSim ?? null;
  const ownsSim = !existingSim;

  return {
    workers: 1,
    mode: 'single',
    async runBatch(jobs, onJobDone, shouldStop) {
      const results: (SimStats | null)[] = new Array(jobs.length).fill(null);
      if (jobs.length === 0) return results;
      if (!sim) {
        sim = await createSim(jobs[0].seed, jobs[0].params);
      }
      for (let i = 0; i < jobs.length; i++) {
        if (shouldStop?.()) break;
        const job = jobs[i];
        sim.reset(job.seed, job.params);
        sim.step(job.ticks);
        const stats = sim.readStats();
        results[i] = stats;
        onJobDone?.(i, stats);
        await yieldTick();
      }
      return results;
    },
    dispose() {
      if (ownsSim) sim = null;
    },
  };
}

export function createWorkerPool(workerCount?: number, fallbackSim?: DeadGridSim): SimEvalRunner {
  const count = Math.max(1, Math.min(16, Math.round(workerCount ?? getDefaultWorkerCount())));
  if (typeof Worker === 'undefined' || count <= 1 || fallbackSim) {
    return createSingleThreadRunner(fallbackSim);
  }

  let workers: Worker[] = [];
  try {
    for (let i = 0; i < count; i++) {
      workers.push(new Worker(new URL('./optimizerWorker.ts', import.meta.url), { type: 'module' }));
    }
  } catch {
    for (const w of workers) w.terminate();
    workers = [];
    return createSingleThreadRunner();
  }

  return {
    workers: workers.length,
    mode: 'workers',
    runBatch(jobs, onJobDone, shouldStop) {
      const results: (SimStats | null)[] = new Array(jobs.length).fill(null);
      if (jobs.length === 0) return Promise.resolve(results);

      return new Promise((resolve, reject) => {
        let nextJob = 0;
        let inFlight = 0;
        let settled = false;
        const activeJobByWorker = new Map<Worker, number>();

        const cleanupHandlers = () => {
          for (const w of workers) {
            w.onmessage = null;
            w.onerror = null;
          }
        };

        const finishIfDone = () => {
          if (!settled && inFlight === 0 && (nextJob >= jobs.length || shouldStop?.())) {
            settled = true;
            cleanupHandlers();
            resolve(results);
          }
        };

        const dispatch = (w: Worker) => {
          if (settled || shouldStop?.() || nextJob >= jobs.length) {
            finishIfDone();
            return;
          }
          const jobIdx = nextJob++;
          const job = jobs[jobIdx];
          inFlight++;
          activeJobByWorker.set(w, jobIdx);
          const msg: WorkerEvalRequest = {
            id: jobIdx,
            seed: job.seed,
            params: job.params,
            ticks: job.ticks,
          };
          w.postMessage(msg);
        };

        for (const w of workers) {
          w.onmessage = (ev: MessageEvent<WorkerEvalResponse>) => {
            if (settled) return;
            const { id, stats, error } = ev.data;
            inFlight--;
            activeJobByWorker.delete(w);
            if (error) {
              settled = true;
              cleanupHandlers();
              reject(new Error(`Worker evaluation failed: ${error}`));
              return;
            }
            if (stats) {
              results[id] = stats;
              onJobDone?.(id, stats);
            }
            dispatch(w);
          };

          w.onerror = (ev) => {
            if (settled) return;
            settled = true;
            cleanupHandlers();
            reject(new Error(ev.message || 'Optimizer worker error'));
          };

          dispatch(w);
        }
      });
    },
    dispose() {
      for (const w of workers) w.terminate();
      workers = [];
    },
  };
}
