// Module worker (E5): materializes 512x512 chunks off the main thread.
// Protocol is defined here and used only by chunkSource.ts.
import { buildMacroWorld } from '../macro';
import { materializeChunk } from '../materialize';
import type { MacroWorld, RegionTiles, WorldSpec } from '../types';

export type ToWorker = { t: 'init'; spec: WorldSpec } | { t: 'chunk'; cx: number; cy: number };
export type FromWorker =
  | { t: 'ready' }
  | { t: 'chunk'; cx: number; cy: number; tiles: RegionTiles }
  | { t: 'error'; cx: number; cy: number; message: string };

interface WorkerScopeLike {
  onmessage: ((ev: MessageEvent<ToWorker>) => void) | null;
  postMessage(msg: FromWorker, transfer?: Transferable[]): void;
}

const scope = globalThis as unknown as WorkerScopeLike;
let world: MacroWorld | null = null;

function errorText(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

scope.onmessage = (ev: MessageEvent<ToWorker>) => {
  const msg = ev.data;
  if (msg.t === 'init') {
    try {
      world = buildMacroWorld(msg.spec);
      scope.postMessage({ t: 'ready' });
    } catch (err) {
      scope.postMessage({ t: 'error', cx: -1, cy: -1, message: errorText(err) });
    }
    return;
  }
  const { cx, cy } = msg;
  try {
    if (!world) throw new Error('chunk worker received a chunk before init');
    const tiles = materializeChunk(world, cx, cy);
    scope.postMessage({ t: 'chunk', cx, cy, tiles }, [
      tiles.tile.buffer,
      tiles.elevation.buffer,
      tiles.water.buffer,
      tiles.roadCond.buffer,
    ]);
  } catch (err) {
    scope.postMessage({ t: 'error', cx, cy, message: errorText(err) });
  }
};
