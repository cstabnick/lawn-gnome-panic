// Rumours shrink the fuzzy circles round sites and ink areas of the crude map (E9.5 fills it).
import type { PlacedSite, SiteId } from '../game/types';
import { SITE_PACKS } from '../sites/packs';
import { makeRng, mixSeed } from '../world/rng';
import { shapeInfo } from '../world/shape';
import type { MacroWorld } from '../world/types';

export interface MapKnowledge {
  /** World size in tiles, and chunks per side (chunk = 1024 tiles). */
  size: number;
  side: number;
  /** Per chunk, index cy * side + cx: 0 unknown, 1..255 better inked. */
  inked: Uint8Array;
  /** The fuzzy circle where a site is rumoured to be (world tiles). The centre is NOT the true site until the radius is tiny. */
  sites: { id: SiteId; x: number; y: number; radius: number }[];
}

const CHUNK = 1024;
/** Chunks this close to the world start are inked when the map is made. */
const START_INK_TILES = 1500;
/** A rumour at or above this quality also inks the area its circle covers. */
const RUMOUR_INK_MIN_QUALITY = 0.5;
const MIN_RADIUS = 40;

/** World side length in tiles: regions * regionSize (2048 in the current spec). */
function worldSize(world: MacroWorld): number {
  return world.spec.regions * world.spec.regionSize;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}

/** Fuzzy circle radius for a world of `size` tiles. */
function circleRadius(size: number): number {
  return clamp(size / 12, 800, 3000);
}

/** A fresh crude map: every site as a big offset circle (seeded by world seed and site id), the Fence region and start inked. */
export function createMapKnowledge(world: MacroWorld): MapKnowledge {
  const size = worldSize(world);
  const side = Math.max(1, Math.round(size / CHUNK));
  const k: MapKnowledge = { size, side, inked: new Uint8Array(side * side), sites: [] };

  // Start area: inked from the first frame.
  const info = shapeInfo(world.spec);
  const start = info ? info.start : { x: size / 2, y: size / 2 };
  inkAround(k, start.x, start.y, START_INK_TILES);

  // Each key site: a circle that holds the true tile, offset from it by a seeded amount.
  const radius = circleRadius(size);
  (world.sites ?? []).forEach((site: PlacedSite, siteIndex: number) => {
    const rng = makeRng(mixSeed(world.spec.seed, siteIndex, 0x6d61));
    const angle = rng.next() * Math.PI * 2;
    const dist = rng.next() * 0.6 * radius;
    let x = site.tileX + Math.cos(angle) * dist;
    let y = site.tileY + Math.sin(angle) * dist;
    x = clamp(x, 0, size - 1);
    y = clamp(y, 0, size - 1);
    // Clamping must not push the centre out of the circle: pull it back toward the true tile (a point inside the world).
    const dx = x - site.tileX, dy = y - site.tileY;
    const d = Math.hypot(dx, dy);
    const maxD = radius * 0.95;
    if (d > maxD) {
      x = site.tileX + (dx * maxD) / d;
      y = site.tileY + (dy * maxD) / d;
    }
    k.sites.push({ id: site.id, x, y, radius });
  });
  return k;
}

/** Chunk indices whose centre lies within `radiusTiles` of (tileX, tileY). */
function chunksWithin(k: MapKnowledge, tileX: number, tileY: number, radiusTiles: number): number[] {
  const out: number[] = [];
  const r2 = radiusTiles * radiusTiles;
  const cx0 = clamp(Math.floor((tileX - radiusTiles) / CHUNK), 0, k.side - 1);
  const cx1 = clamp(Math.floor((tileX + radiusTiles) / CHUNK), 0, k.side - 1);
  const cy0 = clamp(Math.floor((tileY - radiusTiles) / CHUNK), 0, k.side - 1);
  const cy1 = clamp(Math.floor((tileY + radiusTiles) / CHUNK), 0, k.side - 1);
  for (let cy = cy0; cy <= cy1; cy++) {
    for (let cx = cx0; cx <= cx1; cx++) {
      const ox = cx * CHUNK + CHUNK / 2 - tileX;
      const oy = cy * CHUNK + CHUNK / 2 - tileY;
      if (ox * ox + oy * oy <= r2) out.push(cy * k.side + cx);
    }
  }
  return out;
}

/** Inks the chunks within `radiusTiles` of a world tile (walking about: radius 600). Returns true if anything new was inked. */
export function inkAround(k: MapKnowledge, tileX: number, tileY: number, radiusTiles: number): boolean {
  if (k.side <= 0 || !(radiusTiles >= 0)) return false;
  let changed = false;
  for (const idx of chunksWithin(k, tileX, tileY, radiusTiles)) {
    const old = k.inked[idx];
    if (old >= 255) continue;
    // First touch lands at 128; each later touch adds 64, capped at 255.
    const next = Math.min(255, Math.max(128, old + 64));
    if (next !== old) {
      k.inked[idx] = next;
      changed = true;
    }
  }
  return changed;
}

/** A rumour of `site` with quality 0..1: shrinks its circle and moves the centre toward the truth, never below 40 tiles. */
export function hearRumour(k: MapKnowledge, site: PlacedSite, quality: number, rng: () => number): void {
  const entry = k.sites.find((s) => s.id === site.id);
  if (!entry) return;
  const q = clamp(Number.isFinite(quality) ? quality : 0, 0, 1);

  entry.radius = Math.max(MIN_RADIUS, entry.radius * (1 - 0.6 * q));

  // Move toward the truth by 70% of the remaining distance at full quality, plus a tiny jitter (at most 4% of radius).
  const pull = q * 0.7;
  const jitterX = (rng() * 2 - 1) * 0.04 * entry.radius;
  const jitterY = (rng() * 2 - 1) * 0.04 * entry.radius;
  entry.x = entry.x + (site.tileX - entry.x) * pull + jitterX;
  entry.y = entry.y + (site.tileY - entry.y) * pull + jitterY;
  const size = k.size;
  entry.x = clamp(entry.x, 0, size - 1);
  entry.y = clamp(entry.y, 0, size - 1);

  if (q >= RUMOUR_INK_MIN_QUALITY) inkAround(k, entry.x, entry.y, entry.radius * 1.5);
}

/** Plain JSON: { v, size, side, inked: number[], sites }. */
export function serializeKnowledge(k: MapKnowledge): string {
  return JSON.stringify({
    v: 1,
    size: k.size,
    side: k.side,
    inked: Array.from(k.inked),
    sites: k.sites.map((s) => ({ id: s.id, x: s.x, y: s.y, radius: s.radius })),
  });
}

function isNum(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

/** Rebuilds knowledge from serializeKnowledge output. Falls back to a fresh map when the text is empty, malformed or for another world size. */
export function deserializeKnowledge(world: MacroWorld, text: string): MapKnowledge {
  const fresh = (): MapKnowledge => createMapKnowledge(world);
  if (!text) return fresh();
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return fresh();
  }
  if (!data || typeof data !== 'object') return fresh();
  const d = data as Record<string, unknown>;
  const size = worldSize(world);
  const side = Math.max(1, Math.round(size / CHUNK));
  if (d.size !== size || d.side !== side) return fresh();
  if (!Array.isArray(d.inked) || d.inked.length !== side * side) return fresh();
  if (!d.inked.every((v) => isNum(v) && Number.isInteger(v) && v >= 0 && v <= 255)) return fresh();
  if (!Array.isArray(d.sites)) return fresh();
  const sites: MapKnowledge['sites'] = [];
  for (const s of d.sites as unknown[]) {
    if (!s || typeof s !== 'object') return fresh();
    const e = s as Record<string, unknown>;
    if (typeof e.id !== 'string' || !isNum(e.x) || !isNum(e.y) || !isNum(e.radius)) return fresh();
    sites.push({ id: e.id as SiteId, x: e.x, y: e.y, radius: e.radius });
  }
  return { size, side, inked: Uint8Array.from(d.inked as number[]), sites };
}

/** One rumour line for a site, picked with the caller's rng from the pack's `rumours` list. '' when the pack has none. */
export function rumourLine(siteId: SiteId, rng: () => number): string {
  const pack = SITE_PACKS.find((p) => p.id === siteId);
  if (!pack || pack.rumours.length === 0) return '';
  const i = clamp(Math.floor(rng() * pack.rumours.length), 0, pack.rumours.length - 1);
  return pack.rumours[i];
}
