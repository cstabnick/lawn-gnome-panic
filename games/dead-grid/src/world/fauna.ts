// Fauna: chooses up to 64 herd spots (deer, wolves, boars) on 16x16-tile cells of a region.
// Pure function of (w.spec.seed, out.originX, out.originY, out.tile). Does not modify out.tile.
import type { HerdHint, MacroWorld, RegionTiles } from './types';
import { T } from './tiles';
import { hash2, makeRng, mixSeed } from './rng';

const CELL = 32; // tiles per herd cell (2 m tiles)
/** Herd cap and quotas are for a 1024-tile region; they scale with the chunk's area. */
const REF_AREA = 2048 * 2048; // one region, in tiles
const MIN_GAP = 3; // cells that must lie between two chosen herds

const SPECIES_DEER = 0;
const SPECIES_WOLF = 1;
const SPECIES_BOAR = 2;

/** Quota of herds per species (roughly 45 / 30 / 25 percent of 64). */
const QUOTA: Record<0 | 1 | 2, number> = { 0: 29, 1: 16, 2: 19 };
/** Count range per species, inclusive. */
const COUNT: Record<0 | 1 | 2, [number, number]> = { 0: [3, 8], 1: [3, 6], 2: [2, 5] };

interface Candidate { cx: number; cy: number; species: 0 | 1 | 2; score: number; }

export function placeHerds(w: MacroWorld, out: RegionTiles): void {
  const size = out.size;
  const tiles = out.tile;
  const herds: HerdHint[] = [];
  out.herds = herds;
  const cells = Math.floor(size / CELL);
  const base = mixSeed(w.spec.seed, out.originX, out.originY, 11);

  // Count tile classes per cell and collect candidate (cell, species) pairs.
  const candidates: Candidate[] = [];
  const area = CELL * CELL;
  for (let cy = 0; cy < cells; cy++) {
    for (let cx = 0; cx < cells; cx++) {
      let grass = 0, forest = 0, swamp = 0;
      for (let y = cy * CELL; y < cy * CELL + CELL; y++) {
        for (let x = cx * CELL; x < cx * CELL + CELL; x++) {
          const t = tiles[y * size + x];
          if (t === T.GRASS) grass++;
          else if (t === T.FOREST || t === T.TREE) forest++;
          else if (t === T.SWAMP) swamp++;
        }
      }
      const g = grass / area, f = forest / area, s = swamp / area;
      const allowed: Array<0 | 1 | 2> = [];
      if (g >= 0.3 && f >= 0.15) allowed.push(SPECIES_DEER);
      if (f >= 0.7) allowed.push(SPECIES_WOLF);
      if (f >= 0.4 || s >= 0.25) allowed.push(SPECIES_BOAR);
      for (const sp of allowed) {
        candidates.push({ cx, cy, species: sp, score: hash2(cx, cy, mixSeed(base, sp, 1)) });
      }
    }
  }

  // Stable pseudo-random order: by score, ties broken by position and species.
  candidates.sort((a, b) => a.score - b.score || a.cy - b.cy || a.cx - b.cx || a.species - b.species);

  const scale = (size * size) / REF_AREA;
  const maxHerds = Math.max(1, Math.round(64 * scale));
  const quota: Record<0 | 1 | 2, number> = {
    0: Math.max(1, Math.round(QUOTA[0] * scale)),
    1: Math.max(1, Math.round(QUOTA[1] * scale)),
    2: Math.max(1, Math.round(QUOTA[2] * scale)),
  };
  // Rounding can push the quota sum above the cap: trim the largest quota until it fits.
  while (quota[0] + quota[1] + quota[2] > maxHerds) {
    let big: 0 | 1 | 2 = 0;
    if (quota[1] > quota[big]) big = 1;
    if (quota[2] > quota[big]) big = 2;
    quota[big]--;
  }
  const chosen: Candidate[] = [];
  const gapOk = (c: Candidate): boolean => {
    for (const o of chosen) {
      if (Math.max(Math.abs(o.cx - c.cx), Math.abs(o.cy - c.cy)) <= MIN_GAP) return false;
    }
    return true;
  };

  // Pass 1 honours the species quotas; pass 2 fills any remaining slots with any allowed species.
  for (const enforceQuota of [true, false]) {
    for (const c of candidates) {
      if (chosen.length >= maxHerds) break;
      if (chosen.includes(c)) continue;
      if (enforceQuota && quota[c.species] <= 0) continue;
      if (!gapOk(c)) continue;
      chosen.push(c);
      quota[c.species]--;
    }
  }

  for (const c of chosen) {
    // Nearest passable tile of the cell to the cell's centre (not WATER, not MOUNTAIN).
    const ox = c.cx * CELL, oy = c.cy * CELL;
    const centre = CELL / 2;
    let bestX = -1, bestY = -1, bestD = Infinity;
    for (let y = oy; y < oy + CELL; y++) {
      for (let x = ox; x < ox + CELL; x++) {
        const t = tiles[y * size + x];
        if (t === T.WATER || t === T.MOUNTAIN) continue;
        const dx = x - ox - centre + 0.5, dy = y - oy - centre + 0.5;
        const d = dx * dx + dy * dy;
        if (d < bestD) { bestD = d; bestX = x; bestY = y; }
      }
    }
    if (bestX < 0) continue;
    const [lo, hi] = COUNT[c.species];
    const rng = makeRng(mixSeed(base, c.cx, c.cy, c.species, 2));
    herds.push({ x: bestX, y: bestY, species: c.species, count: lo + rng.int(hi - lo + 1) });
  }
}
