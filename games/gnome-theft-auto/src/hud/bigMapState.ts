// The big map's state, one object shared by the big-map modules (tiles, legend, input, draw). Moved from the createHud closure (epic 5).
import type { HudState, World } from '../types';
import type { MapView } from '../map/bigMapView';

export type LegendSpot = 'side' | 'below' | 'over';

/** The whole-world background picture, shared by the minimap and the big map. `half` is the world half it covers. */
export interface MapBackdrop {
  canvas: HTMLCanvasElement | null;
  half: number;
}

export interface BigMapState {
  bigOpen: boolean;
  /** The map's viewport, CSS px: a square on a desktop, the whole safe area on a phone (G9#13, `bigFull`). */
  bigW: number;
  bigH: number;
  bigFull: boolean;
  bigLast: HudState | null;
  /** Legend keys the player turned off (in memory only). */
  hiddenKinds: ReadonlySet<string>;
  flash: { x: number; z: number; until: number } | null;
  view: MapView;
  bgWorld: World | null;
  legendOn: boolean;
  legendSpot: LegendSpot;
  layoutKey: string;
  legendRoomSide: number;
  legendKey: string;
  tiles: Map<string, HTMLCanvasElement>;
  ptrs: Map<number, { x: number; y: number }>;
  tap: { t: number; x: number; y: number; moved: boolean } | null;
  lastTap: { t: number; x: number; y: number } | null;
}
