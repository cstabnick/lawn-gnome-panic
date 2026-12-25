// Key-site placement (GnomeZ 3 E3.2). E3 foundation stub: E3.2 fills the bodies.
import type { PlacedSite, SiteId, SitePack } from '../game/types';
import { mixSeed, type Rng } from './rng';
import { insideFence, isFenceTile, shapeInfo, shapedField, type ShapeInfo, type TileRect } from './shape';
import type { MacroWorld, WorldSpec } from './types';

export interface PlaceResult { placed: PlacedSite[]; failed: SiteId[] }

const ATTEMPTS = 400;
const SAMPLE = 8;

interface Relax { band: boolean; halve: boolean; water: boolean }
const PASSES: Relax[] = [
  { band: false, halve: false, water: false },
  { band: true, halve: false, water: false },
  { band: true, halve: true, water: false },
  { band: true, halve: true, water: true },
];

/** Grid of sample points over the rect (stride ~step, all four corners included): rows of [x, y]. */
function sampleGrid(r: TileRect, step: number): number[][][] {
  const nx = Math.max(1, Math.ceil((r.x1 - r.x0) / step));
  const ny = Math.max(1, Math.ceil((r.y1 - r.y0) / step));
  const rows: number[][][] = [];
  for (let j = 0; j <= ny; j++) {
    const row: number[][] = [];
    for (let i = 0; i <= nx; i++) row.push([r.x0 + ((r.x1 - r.x0) * i) / nx, r.y0 + ((r.y1 - r.y0) * j) / ny]);
    rows.push(row);
  }
  return rows;
}

function entranceRot(cx: number, cy: number, start: { x: number; y: number }): 0 | 1 | 2 | 3 {
  const dx = start.x - cx;
  const dy = start.y - cy;
  if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? 1 : 3;
  return dy > 0 ? 2 : 0;
}

function rectDist(a: TileRect, grow: number, x: number, y: number): boolean {
  return x >= a.x0 - grow && x <= a.x1 + grow && y >= a.y0 - grow && y <= a.y1 + grow;
}

/**
 * Places every pack on the shaped terrain of `spec` (call only when spec.shape is set). `fence-gate` is not searched:
 * it goes at shapeInfo(spec).gate. A required pack that fails retries with relaxed bands, then throws an Error whose
 * message contains the seed. Deterministic in (spec, packs, rng).
 */
export function placeSites(spec: WorldSpec, packs: readonly SitePack[], rng: Rng): PlaceResult {
  const S = spec.regions * 2048;
  const scale = Math.min(1, S / 32768);
  const info = shapeInfo(spec);
  const interior: TileRect = info ? info.interior : { x0: 0, y0: 0, x1: S - 1, y1: S - 1 };
  const start = info ? info.start : { x: Math.floor(S / 2), y: Math.floor(S / 2) };
  const placed: PlacedSite[] = [];
  const centres: { x: number; y: number }[] = [];
  const failed: SiteId[] = [];

  const order = packs
    .map((pack, index) => ({ pack, index }))
    .sort((a, b) => {
      if (a.pack.required !== b.pack.required) return a.pack.required ? -1 : 1;
      const fa = a.pack.rules.footprint.w * a.pack.rules.footprint.h;
      const fb = b.pack.rules.footprint.w * b.pack.rules.footprint.h;
      return fb - fa || a.index - b.index;
    });

  for (const { pack, index } of order) {
    const seed = mixSeed(spec.seed, index, 0x517e);
    if (pack.id === 'fence-gate') {
      if (!info) continue;
      const g = info.gate;
      const rot = g.side === 'n' ? 2 : g.side === 'e' ? 3 : g.side === 's' ? 0 : 1;
      placed.push({ id: pack.id, tileX: g.x, tileY: g.y, rot, seed, faction: -1 });
      centres.push({ x: g.x, y: g.y });
      continue;
    }
    const rules = pack.rules;
    const { w, h } = rules.footprint;
    const margin = Math.ceil(Math.sqrt(w * w + h * h) / 2) + 32;
    let found: PlacedSite | null = null;
    for (const relax of PASSES) {
      const dMul = relax.halve ? 0.5 : 1;
      const minSpawn = rules.minSpawnDistTiles * scale * dMul;
      const minSite = rules.minSiteDistTiles * scale * dMul;
      const maxSlope = rules.maxSlope * (relax.halve ? 2 : 1);
      const waterTiles = relax.water ? 0 : rules.nearWaterTiles ?? 0;
      const iw = interior.x1 - interior.x0 + 1;
      const ih = interior.y1 - interior.y0 + 1;
      const band = rules.band && !relax.band ? rules.band : { x0: 0, y0: 0, x1: 1, y1: 1 };
      const bx0 = Math.max(interior.x0 + margin, interior.x0 + band.x0 * iw);
      const bx1 = Math.min(interior.x1 - margin, interior.x0 + band.x1 * iw);
      const by0 = Math.max(interior.y0 + margin, interior.y0 + band.y0 * ih);
      const by1 = Math.min(interior.y1 - margin, interior.y0 + band.y1 * ih);
      if (bx1 < bx0 || by1 < by0) continue;
      for (let attempt = 0; attempt < ATTEMPTS && !found; attempt++) {
        const cx = Math.floor(rng.range(bx0, bx1 + 1));
        const cy = Math.floor(rng.range(by0, by1 + 1));
        if (Math.hypot(cx - start.x, cy - start.y) < minSpawn) continue;
        let far = true;
        for (const c of centres) {
          if (Math.hypot(cx - c.x, cy - c.y) < minSite) { far = false; break; }
        }
        if (!far) continue;
        const rot = entranceRot(cx, cy, start);
        const cand: PlacedSite = { id: pack.id, tileX: cx, tileY: cy, rot, seed, faction: -1 };
        const rect = siteFootprint(cand, pack);
        if (!terrainOk(spec, info, rect, maxSlope, waterTiles)) continue;
        found = cand;
      }
      if (found) break;
    }
    if (found) {
      placed.push(found);
      centres.push({ x: found.tileX, y: found.tileY });
    } else if (pack.required) {
      throw new Error(`site ${pack.id} could not be placed (seed ${spec.seed}, shape ${spec.shape})`);
    } else {
      failed.push(pack.id);
    }
  }
  return { placed, failed };
}

function terrainOk(spec: WorldSpec, info: ShapeInfo | null, rect: TileRect, maxSlope: number, waterTiles: number): boolean {
  const grid = sampleGrid(rect, SAMPLE);
  const elev: number[][] = [];
  for (const row of grid) {
    const er: number[] = [];
    for (const [x0, y0] of row) {
      const x = Math.round(x0);
      const y = Math.round(y0);
      const f = shapedField(spec, x, y);
      if (f.elev < f.waterLevel + 0.05 || f.elev > 0.79) return false;
      if (info) {
        if (rectDist(info.gateLand, 16, x, y)) return false;
        if (isFenceTile(spec, x, y) || !insideFence(spec, x, y)) return false;
      }
      er.push(f.elev);
    }
    elev.push(er);
  }
  for (let j = 0; j < grid.length; j++) {
    for (let i = 0; i < grid[j].length; i++) {
      const [x, y] = grid[j][i];
      if (i + 1 < grid[j].length) {
        const d = Math.hypot(grid[j][i + 1][0] - x, grid[j][i + 1][1] - y) || 1;
        if ((Math.abs(elev[j][i + 1] - elev[j][i]) * 255) / d > maxSlope) return false;
      }
      if (j + 1 < grid.length) {
        const d = Math.hypot(grid[j + 1][i][0] - x, grid[j + 1][i][1] - y) || 1;
        if ((Math.abs(elev[j + 1][i] - elev[j][i]) * 255) / d > maxSlope) return false;
      }
    }
  }
  if (waterTiles > 0) {
    const ring: TileRect = { x0: rect.x0 - waterTiles, y0: rect.y0 - waterTiles, x1: rect.x1 + waterTiles, y1: rect.y1 + waterTiles };
    let wet = false;
    for (const row of sampleGrid(ring, 16)) {
      for (const [x, y] of row) {
        const f = shapedField(spec, Math.round(x), Math.round(y));
        if (f.elev < f.waterLevel) { wet = true; break; }
      }
      if (wet) break;
    }
    if (!wet) return false;
  }
  return true;
}

/** World-tile rect of a placed site. PlacedSite.tileX/tileY is the footprint CENTRE; w,h swap for odd rot. */
export function siteFootprint(site: PlacedSite, pack: SitePack): TileRect {
  const odd = site.rot % 2 === 1;
  const w = odd ? pack.rules.footprint.h : pack.rules.footprint.w;
  const h = odd ? pack.rules.footprint.w : pack.rules.footprint.h;
  const x0 = site.tileX - Math.floor(w / 2);
  const y0 = site.tileY - Math.floor(h / 2);
  return { x0, y0, x1: x0 + w - 1, y1: y0 + h - 1 };
}

/** The tile just outside the footprint, on the side the entrance faces (rot 0 north, 1 east, 2 south, 3 west). Roads end here. */
export function siteEntrance(site: PlacedSite, pack: SitePack): { x: number; y: number } {
  const r = siteFootprint(site, pack);
  const cx = site.tileX;
  const cy = site.tileY;
  if (site.rot === 0) return { x: cx, y: r.y0 - 1 };
  if (site.rot === 1) return { x: r.x1 + 1, y: cy };
  if (site.rot === 2) return { x: cx, y: r.y1 + 1 };
  return { x: r.x0 - 1, y: cy };
}

/** Footprints of w.sites (empty when none), pairing each site with its pack from `packs`. */
export function siteRects(w: MacroWorld, packs: readonly SitePack[]): { site: PlacedSite; pack: SitePack; rect: TileRect }[] {
  const out: { site: PlacedSite; pack: SitePack; rect: TileRect }[] = [];
  for (const site of w.sites ?? []) {
    const pack = packs.find((p) => p.id === site.id);
    if (pack) out.push({ site, pack, rect: siteFootprint(site, pack) });
  }
  return out;
}
