// Runs chunk delta encodes in a module worker so a visit does not stall the frame on encoding.
// Falls back to the main thread when Worker is missing (tests, old browsers) or the worker fails.
import type { ChunkDelta } from '../world/stream/types';
import { runEncodeJob, type EncodeJob } from '../world/stream/encodeJob';

interface Pending {
  job: EncodeJob;
  resolve: (d: ChunkDelta) => void;
  reject: (err: unknown) => void;
}

export class DeltaEncoder {
  private worker: Worker | null = null;
  private seq = 0;
  private readonly pending = new Map<number, Pending>();

  constructor() {
    if (typeof Worker === 'undefined') return;
    try {
      const w = new Worker(new URL('../world/stream/encodeWorker.ts', import.meta.url), { type: 'module' });
      w.onmessage = (ev: MessageEvent<{ seq: number; delta: ChunkDelta }>) => {
        const p = this.pending.get(ev.data.seq);
        if (!p) return;
        this.pending.delete(ev.data.seq);
        p.resolve(ev.data.delta);
      };
      w.onerror = () => this.fallback();
      this.worker = w;
    } catch {
      this.worker = null;
    }
  }

  encode(job: EncodeJob): Promise<ChunkDelta> {
    if (this.worker === null) {
      try {
        return Promise.resolve(runEncodeJob(job));
      } catch (err) {
        return Promise.reject(err);
      }
    }
    const seq = this.seq++;
    return new Promise<ChunkDelta>((resolve, reject) => {
      this.pending.set(seq, { job, resolve, reject });
      this.worker?.postMessage({ seq, job });
    });
  }

  /** The worker failed: stop using it and finish every queued job on the main thread. */
  private fallback(): void {
    const w = this.worker;
    this.worker = null;
    w?.terminate();
    const queued = [...this.pending.values()];
    this.pending.clear();
    for (const p of queued) {
      try {
        p.resolve(runEncodeJob(p.job));
      } catch (err) {
        p.reject(err);
      }
    }
  }
}
