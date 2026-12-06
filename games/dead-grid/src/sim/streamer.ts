// STUB (E0). Real implementation: E6b (WindowStreamer). Signatures are final.
import type { MacroWorld } from '../world/types';
import type { ChunkDelta, ChunkSource, ChunkStore, PopulationDensity, StreamCommand, StreamStats, WindowState, WindowView } from '../world/stream/types';
import type { DeadGridSim } from './bridge';

export class WindowStreamer {
  private win: WindowState = { originX: 0, originY: 0 };
  private log: StreamCommand[] = [];
  constructor(_deps: { sim: DeadGridSim; world: MacroWorld; source: ChunkSource; store: ChunkStore; density: PopulationDensity }) {}
  update(_camWx: number, _camWy: number): 'idle' | 'prefetch' | 'waiting' | 'shifted' {
    return 'idle';
  }
  onTicks(_tick: number): void {}
  get window(): WindowState {
    return this.win;
  }
  windowView(): WindowView {
    return { originX: this.win.originX, originY: this.win.originY, worldSize: 0, lots: [] };
  }
  stats(): StreamStats {
    return { originX: 0, originY: 0, shifts: 0, pending: false, storeBytes: 0, touchedChunks: 0, warmChunks: 0, awakeChunks: 0, farHumans: 0, farZombies: 0, farAnimals: 0 };
  }
  commandLog(): readonly StreamCommand[] {
    return this.log;
  }
}
