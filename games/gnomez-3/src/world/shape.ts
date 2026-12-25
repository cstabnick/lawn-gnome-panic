// Shape presets and the Long Fence (GnomeZ 3 E3.1).
// Pure functions of (spec, tile). No shape (spec.shape undefined) = the plain Dead Grid world.
import { terrainField } from './noise';
import { REGION_SIZE } from './tiles';
import type { WorldSpec } from './types';

/** Inclusive world-tile rectangle. */
export interface TileRect { x0: number; y0: number; x1: number; y1: number }
export type Side = 'n' | 'e' | 's' | 'w';
export interface GateInfo {
  /** Centre tile of the gap. */
  x: number; y: number;
  /** The gap tiles (inclusive). 8 tiles along the Fence, 2 deep (the Fence thickness). */
  rect: TileRect;
  /** The side of the interior the Fence runs along. The interior lies on the opposite side of the gap. */
  side: Side;
}
export interface ShapeInfo {
  preset: NonNullable<WorldSpec['shape']>;
  /** World side length in tiles (regions * 2048). */
  size: number;
  /** The playable area: tiles inside the Fence (and the sea). Everything outside is "Beyond the Fence". */
  interior: TileRect;
  /** The Fence: 2-tile-wide axis-aligned strips with even-aligned coordinates, the gate gap already removed (pieces). */
  fence: TileRect[];
  gate: GateInfo;
  /** Land is forced here (the Fence Gate site stands on it). */
  gateLand: TileRect;
  /** Where "spawn distance" is measured from: a land tile near the interior centre. */
  start: { x: number; y: number };
}

/** Numbers behind shapedField (kept next to the public info so the per-tile path allocates nothing). */
interface Internal {
  info: ShapeInfo;
  seed: number; regions: number; shape: string; waterStyle: number;
  S: number; F: number; hard: number; soft: number;
  extra: number;      // peninsula: extra west/east sea at the far south
  basinBand: number;  // fenced-basin: hill band width
}

const FENCE_INSET = 256;
const SEA_ELEV = 0.02;
const GATE_HALF = 4;     // gap is 8 tiles
const GATE_LAND_HALF = 160;

const even = (n: number): number => 2 * Math.round(n / 2);
const smooth = (t: number): number => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

let memo: Internal | null = null;
const cache = new Map<string, Internal>();

function clipRect(r: TileRect, S: number): TileRect {
  return { x0: Math.max(0, r.x0), y0: Math.max(0, r.y0), x1: Math.min(S - 1, r.x1), y1: Math.min(S - 1, r.y1) };
}

function build(spec: WorldSpec): Internal {
  const preset = spec.shape!;
  const S = spec.regions * REGION_SIZE;
  const F = FENCE_INSET;
  const hard = Math.max(160, even(0.04 * S));
  const soft = even(0.08 * S);
  const half = S / 2;
  let interior: TileRect;
  let fence: TileRect[];
  let gate: GateInfo;
  let gateLand: TileRect;

  // Horizontal gap on an 'n' Fence strip at row y0 (rows y0..y0+1), centred on S/2.
  const northGap = (y0: number): TileRect => ({ x0: half - GATE_HALF, x1: half + GATE_HALF - 1, y0, y1: y0 + 1 });
  const northGate = (y0: number): GateInfo => ({ x: half, y: y0, rect: northGap(y0), side: 'n' });

  switch (preset) {
    case 'peninsula': {
      gate = northGate(F);
      fence = [
        { x0: 0, x1: gate.rect.x0 - 1, y0: F, y1: F + 1 },
        { x0: gate.rect.x1 + 1, x1: S - 1, y0: F, y1: F + 1 },
      ];
      interior = { x0: 0, y0: F + 2, x1: S - 1, y1: S - 1 };
      gateLand = clipRect({ x0: half - GATE_LAND_HALF, x1: half + GATE_LAND_HALF, y0: F - GATE_LAND_HALF, y1: F + GATE_LAND_HALF }, S);
      break;
    }
    case 'fenced-basin': {
      gate = northGate(F);
      fence = [
        { x0: F, x1: gate.rect.x0 - 1, y0: F, y1: F + 1 },
        { x0: gate.rect.x1 + 1, x1: S - F - 1, y0: F, y1: F + 1 },
        { x0: F, x1: S - F - 1, y0: S - F - 2, y1: S - F - 1 },
        { x0: F, x1: F + 1, y0: F, y1: S - F - 1 },
        { x0: S - F - 2, x1: S - F - 1, y0: F, y1: S - F - 1 },
      ];
      interior = { x0: F + 2, y0: F + 2, x1: S - F - 3, y1: S - F - 3 };
      gateLand = clipRect({ x0: half - GATE_LAND_HALF, x1: half + GATE_LAND_HALF, y0: F - GATE_LAND_HALF, y1: F + GATE_LAND_HALF }, S);
      break;
    }
    case 'island': {
      const yH = even(S - hard - 200);
      const r = even(0.15 * S);
      const x0 = half - r;
      const x1 = half + r - 1;
      const rect: TileRect = { x0: half - GATE_HALF, x1: half + GATE_HALF - 1, y0: yH, y1: yH + 1 };
      gate = { x: half, y: yH, rect, side: 's' };
      fence = [
        { x0, x1: rect.x0 - 1, y0: yH, y1: yH + 1 },
        { x0: rect.x1 + 1, x1, y0: yH, y1: yH + 1 },
      ];
      interior = { x0: 0, y0: 0, x1: S - 1, y1: S - 1 };
      gateLand = clipRect({ x0, x1, y0: yH - GATE_LAND_HALF, y1: yH + GATE_LAND_HALF }, S);
      // Never inside the hard sea band (yH + 160 = S - hard - 40 already clears it).
      gateLand.y1 = Math.min(gateLand.y1, S - hard - 1);
      break;
    }
    default: { // coast-and-fence
      gate = northGate(F);
      fence = [
        { x0: F, x1: gate.rect.x0 - 1, y0: F, y1: F + 1 },
        { x0: gate.rect.x1 + 1, x1: S - F - 1, y0: F, y1: F + 1 },
        { x0: F, x1: F + 1, y0: F, y1: S - 1 },
        { x0: S - F - 2, x1: S - F - 1, y0: F, y1: S - 1 },
      ];
      interior = { x0: F + 2, y0: F + 2, x1: S - F - 3, y1: S - 1 };
      gateLand = clipRect({ x0: half - GATE_LAND_HALF, x1: half + GATE_LAND_HALF, y0: F - GATE_LAND_HALF, y1: F + GATE_LAND_HALF }, S);
    }
  }

  const info: ShapeInfo = { preset, size: S, interior, fence, gate, gateLand, start: { x: 0, y: 0 } };
  const it: Internal = {
    info, seed: spec.seed, regions: spec.regions, shape: preset, waterStyle: spec.waterStyle,
    S, F, hard, soft,
    extra: Math.round(0.2 * S),
    basinBand: Math.round(0.06 * S),
  };
  // Set memo first so shapedField (used by the start search) can find the internal.
  memo = it;
  info.start = findStart(spec, it);
  return it;
}

function findStart(spec: WorldSpec, it: Internal): { x: number; y: number } {
  const { interior } = it.info;
  const cx = Math.floor((interior.x0 + interior.x1) / 2);
  const cy = Math.floor((interior.y0 + interior.y1) / 2);
  const maxR = it.S;
  const step = 4;
  for (let r = 0; r <= maxR; r += step) {
    for (let dy = -r; dy <= r; dy += step) {
      const edgeRow = dy === -r || dy === r;
      const dxStep = edgeRow ? step : 2 * r || step;
      for (let dx = -r; dx <= r; dx += dxStep) {
        const x = cx + dx;
        const y = cy + dy;
        if (x < interior.x0 || x > interior.x1 || y < interior.y0 || y > interior.y1) continue;
        const f = shapedField(spec, x, y);
        if (f.elev >= f.waterLevel + 0.05 && f.elev < 0.65) return { x, y };
      }
    }
  }
  return { x: cx, y: cy };
}

function lookup(spec: WorldSpec): Internal | null {
  if (spec.shape === undefined) return null;
  const m = memo;
  if (m !== null && m.seed === spec.seed && m.regions === spec.regions && m.shape === spec.shape && m.waterStyle === spec.waterStyle) return m;
  const key = `${spec.seed}|${spec.regions}|${spec.shape}|${spec.waterStyle}`;
  let it = cache.get(key);
  if (it === undefined) {
    it = build(spec);
    if (cache.size > 16) cache.clear();
    cache.set(key, it);
  }
  memo = it;
  return it;
}

/** Cached per (seed, regions, shape, waterStyle). null when spec.shape is undefined. */
export function shapeInfo(spec: WorldSpec): ShapeInfo | null {
  const it = lookup(spec);
  return it === null ? null : it.info;
}

/** terrainField plus the shape: hard sea bands, coast noise, basin hills, forced gate land. Equals terrainField when no shape. */
export function shapedField(spec: WorldSpec, wx: number, wy: number): { elev: number; moisture: number; waterLevel: number } {
  const f = terrainField(spec, wx, wy);
  const it = lookup(spec);
  if (it === null) return f;
  const { S, hard, soft } = it;
  let elev = f.elev;
  let moisture = f.moisture;
  const wl = f.waterLevel;

  // Distance past the hard sea band (negative = inside it). Infinity = no sea.
  let d = Infinity;
  switch (it.shape) {
    case 'peninsula': {
      const t = smooth((wy - it.F) / (S - it.F));
      const m = hard + it.extra * t;
      d = Math.min(wx - m, S - 1 - wx - m, S - 1 - wy - hard);
      break;
    }
    case 'island':
      d = Math.min(wx, S - 1 - wx, wy, S - 1 - wy) - hard;
      break;
    case 'coast-and-fence':
      d = S - 1 - wy - hard;
      break;
    default:
      break;
  }
  if (d < soft) {
    const t = d < 0 ? 0 : smooth(d / soft);
    elev = SEA_ELEV + (elev - SEA_ELEV) * t;
  }

  if (it.shape === 'island') {
    const h = S / 2;
    const u = Math.sqrt((wx - h) * (wx - h) + (wy - h) * (wy - h)) / h;
    const s = smooth((u - 0.85) / 0.15);
    if (s > 0) elev = elev * (1 - s) + SEA_ELEV * s;
  } else if (it.shape === 'fenced-basin') {
    const { interior } = it.info;
    const dist = Math.min(wx - interior.x0, interior.x1 - wx, wy - interior.y0, interior.y1 - wy);
    if (dist >= 0 && dist < it.basinBand) {
      const boost = 0.3 * smooth(1 - dist / it.basinBand);
      elev = Math.min(elev + boost, 0.78);
    }
  }

  const g = it.info.gateLand;
  if (wx >= g.x0 && wx <= g.x1 && wy >= g.y0 && wy <= g.y1) {
    elev = Math.min(0.6, Math.max(elev, wl + 0.12));
    if (moisture > 0.45) moisture = 0.45;
  }
  return { elev, moisture, waterLevel: wl };
}

function inRect(r: TileRect, x: number, y: number): boolean {
  return x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1;
}

/** True for a tile of the Fence (the gate gap is not a Fence tile). Always false when no shape. */
export function isFenceTile(spec: WorldSpec, wx: number, wy: number): boolean {
  const it = lookup(spec);
  if (it === null) return false;
  const fence = it.info.fence;
  for (let i = 0; i < fence.length; i++) if (inRect(fence[i], wx, wy)) return true;
  return false;
}

/** True for the gate gap tiles. */
export function isGateTile(spec: WorldSpec, wx: number, wy: number): boolean {
  const it = lookup(spec);
  return it !== null && inRect(it.info.gate.rect, wx, wy);
}

/** True when the tile is inside the playable interior (always true when no shape). */
export function insideFence(spec: WorldSpec, wx: number, wy: number): boolean {
  const it = lookup(spec);
  return it === null || inRect(it.info.interior, wx, wy);
}

/** The Fence pieces clipped to the inclusive rect (empty when no shape). */
export function fenceRectsInRect(spec: WorldSpec, x0: number, y0: number, x1: number, y1: number): TileRect[] {
  const it = lookup(spec);
  if (it === null) return [];
  const out: TileRect[] = [];
  for (const r of it.info.fence) {
    if (r.x1 < x0 || r.x0 > x1 || r.y1 < y0 || r.y0 > y1) continue;
    out.push({ x0: Math.max(r.x0, x0), y0: Math.max(r.y0, y0), x1: Math.min(r.x1, x1), y1: Math.min(r.y1, y1) });
  }
  return out;
}
