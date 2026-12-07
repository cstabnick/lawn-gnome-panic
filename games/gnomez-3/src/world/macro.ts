// Macro world: settlement nodes (Poisson-disk placement), per-region biome map and the road graph.
// Pure and deterministic: every random draw comes from one seeded rng.
import { makeRng, mixSeed, type Rng } from './rng';
import { shapeInfo, shapedField, type TileRect } from './shape';
import { placeSites, siteFootprint } from './sitePlacement';
import { SITE_PACKS } from '../sites/packs';
import { buildRoadGraph, routeSiteRoads } from './roads';
import { Biome, REGION_SIZE } from './tiles';
import { buildNodeGrid, gridAdd, nodesNearPoint, type NodeGrid } from './spatial';
import type { PlacedSite } from '../game/types';
import type { MacroWorld, SettlementKind, SettlementNode, WorldSpec } from './types';

const EDGE_MARGIN = 160; // tiles (2 m each), same physical margin as before
const ATTEMPTS = 60;

const RADIUS: Record<SettlementKind, [number, number]> = {
  city: [80, 140],
  military: [40, 60],
  industrial: [36, 56],
  town: [32, 56],
  hamlet: [16, 28],
};

function circleAllowed(info: ReturnType<typeof shapeInfo>, avoid: TileRect[] | undefined, x: number, y: number, radius: number): boolean {
  if (avoid) {
    const r = radius + 32;
    for (const a of avoid) {
      const nx = Math.max(a.x0, Math.min(x, a.x1));
      const ny = Math.max(a.y0, Math.min(y, a.y1));
      if ((nx - x) * (nx - x) + (ny - y) * (ny - y) <= r * r) return false;
    }
  }
  if (info) {
    const r = radius + 24;
    const i = info.interior;
    if (x - r < i.x0 || x + r > i.x1 || y - r < i.y0 || y + r > i.y1) return false;
    const g = info.gateLand;
    const nx = Math.max(g.x0, Math.min(x, g.x1));
    const ny = Math.max(g.y0, Math.min(y, g.y1));
    if ((nx - x) * (nx - x) + (ny - y) * (ny - y) <= r * r) return false;
  }
  return true;
}

function placeNode(
  spec: WorldSpec,
  size: number,
  grid: NodeGrid,
  radius: number,
  rng: Rng,
  avoid?: TileRect[],
): { x: number; y: number } | null {
  const info = shapeInfo(spec);
  for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
    const x = Math.floor(rng.range(EDGE_MARGIN, size - EDGE_MARGIN));
    const y = Math.floor(rng.range(EDGE_MARGIN, size - EDGE_MARGIN));
    const f = shapedField(spec, x, y);
    if (f.elev < f.waterLevel + 0.06) continue;
    if (!circleAllowed(info, avoid, x, y, radius)) continue;
    let ok = true;
    // Any node that could conflict lies within this centre distance; the exact test below decides.
    const reach = Math.ceil((grid.maxRadius + radius) * 1.6 + 48);
    for (const id of nodesNearPoint(grid, x, y, reach)) {
      const n = grid.nodes[id];
      const need = (n.radius + radius) * 1.6 + 48;
      const dx = n.x - x;
      const dy = n.y - y;
      if (dx * dx + dy * dy < need * need) {
        ok = false;
        break;
      }
    }
    if (ok) return { x, y };
  }
  return null;
}

/** Settlement node placement (Poisson-disk style). Draws only from `rng`. */
export function placeSettlementNodes(spec: WorldSpec, rng: Rng, avoid?: TileRect[]): SettlementNode[] {
  const R = spec.regions;
  const size = R * REGION_SIZE;

  // Largest kinds first, so they get room before the small ones fill in.
  const counts: Array<[SettlementKind, number]> = [
    ['city', Math.max(3, Math.floor((R * R) / 16))],
    ['military', Math.max(1, Math.floor((R * R) / 32))],
    ['industrial', Math.max(1, Math.floor((R * R) / 32))],
    ['town', Math.floor((R * R) / 4)],
    ['hamlet', Math.floor((R * R) / 2)],
  ];

  const nodes: SettlementNode[] = [];
  const grid = buildNodeGrid(nodes);
  for (const [kind, count] of counts) {
    const [lo, hi] = RADIUS[kind];
    for (let i = 0; i < count; i++) {
      const radius = Math.round(rng.range(lo, hi));
      const p = placeNode(spec, size, grid, radius, rng, avoid);
      if (p) gridAdd(grid, { id: nodes.length, x: p.x, y: p.y, kind, radius });
    }
  }
  return nodes;
}

function classifyBiome(elev: number, moisture: number, waterLevel: number): number {
  if (elev < waterLevel) return Biome.WATER;
  if (elev > 0.79) return Biome.MOUNTAIN;
  if (elev > 0.65) return Biome.HILLS;
  if (moisture > 0.58 && elev < waterLevel + 0.1) return Biome.SWAMP;
  if (moisture > 0.54) return Biome.FOREST;
  return Biome.GRASS;
}

export function buildMacroWorld(spec: WorldSpec): MacroWorld {
  const R = spec.regions;
  const rng = makeRng(mixSeed(spec.seed, 0xa11ce));
  let sites: PlacedSite[] = [];
  let avoid: TileRect[] | undefined;
  if (spec.shape) {
    sites = placeSites(spec, SITE_PACKS, makeRng(mixSeed(spec.seed, 0x51735))).placed;
    avoid = [];
    for (const site of sites) {
      const pack = SITE_PACKS.find((p) => p.id === site.id);
      if (!pack) continue;
      const f = siteFootprint(site, pack);
      avoid.push({ x0: f.x0 - 24, y0: f.y0 - 24, x1: f.x1 + 24, y1: f.y1 + 24 });
    }
  }
  const nodes = placeSettlementNodes(spec, rng, avoid);

  const regionBiome = new Uint8Array(R * R);
  const offsets: Array<[number, number]> = [
    [0, 0],
    [512, 0],
    [-512, 0],
    [0, 512],
    [0, -512],
  ];
  for (let ry = 0; ry < R; ry++) {
    for (let rx = 0; rx < R; rx++) {
      const cx = rx * REGION_SIZE + REGION_SIZE / 2;
      const cy = ry * REGION_SIZE + REGION_SIZE / 2;
      let elev = 0;
      let moisture = 0;
      let waterLevel = 0;
      for (const [dx, dy] of offsets) {
        const f = shapedField(spec, cx + dx, cy + dy);
        elev += f.elev;
        moisture += f.moisture;
        if (dx === 0 && dy === 0) waterLevel = f.waterLevel;
      }
      elev /= offsets.length;
      moisture /= offsets.length;
      regionBiome[ry * R + rx] = classifyBiome(elev, moisture, waterLevel);
    }
  }

  const roads = buildRoadGraph(nodes, spec, rng);
  if (spec.shape) roads.push(...routeSiteRoads(nodes, sites, SITE_PACKS, spec, makeRng(mixSeed(spec.seed, 0x5707))));
  return { spec, nodes, roads, regionBiome, sites };
}
