// The play session: one macro world, one kernel, its window streamer. E1 stub; E4.8 fills createSession.
import type { DeadGridSim } from '../sim/bridge';
import type { WindowStreamer } from '../sim/streamer';
import type { PlayerState, ShapePreset, WorldClock } from '../game/types';

export interface Session {
  sim: DeadGridSim;
  streamer: WindowStreamer;
  clock(): WorldClock;
  player: PlayerState | null;
}

export async function createSession(seed: number, preset: ShapePreset): Promise<Session> {
  throw new Error(`createSession(${seed}, ${preset}): not implemented (E4.8)`);
}
