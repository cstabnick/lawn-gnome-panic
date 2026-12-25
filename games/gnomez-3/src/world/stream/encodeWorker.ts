// Module worker (E7): delta encoding for chunk evictions during a visit. Protocol used only by src/sim/deltaEncoder.ts.
import { runEncodeJob, type EncodeJob } from './encodeJob';
import type { ChunkDelta } from './types';

interface WorkerScopeLike {
  onmessage: ((ev: MessageEvent<{ seq: number; job: EncodeJob }>) => void) | null;
  postMessage(msg: { seq: number; delta: ChunkDelta }): void;
}

const scope = globalThis as unknown as WorkerScopeLike;

scope.onmessage = (ev: MessageEvent<{ seq: number; job: EncodeJob }>) => {
  const { seq, job } = ev.data;
  scope.postMessage({ seq, delta: runEncodeJob(job) });
};
