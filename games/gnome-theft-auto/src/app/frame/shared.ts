// Frame state that more than one step of the frame reads or writes (epic 4 wave D, app/frame/*): once module-level `let`s
// in app.ts. Made once by app/frame/loop.ts; each value has one writer.
import type { BiomeId, HudRoute } from '../../types';

export interface FrameShared {
  /** Seconds of critter and bird time (advanced by the simulate step, or by the cutscene steps under a scene). */
  critterTime: number;
  /** The biome at the sim position (simulate writes it; the HUD shows its name). */
  biome: BiomeId;
  visitedBiomes: Set<BiomeId>;
  /** The route to the waypoint along the roads (simulate re-plans it; the HUD and ?debug read it). */
  route: HudRoute | null;
}
