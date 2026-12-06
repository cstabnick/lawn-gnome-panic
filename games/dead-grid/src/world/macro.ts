// Macro world: settlement nodes (Poisson-disk placement), per-region biome map and the road graph.
// Pure and deterministic: every random draw comes from one seeded rng.
import { makeRng, mixSeed, type Rng } from './rng';
import { terrainField } from './noise';
import { buildRoadGraph } from './roads';
import { Biome, REGION_SIZE } from './tiles';
import { buildNodeGrid, gridAdd, nodesNearPoint, type NodeGrid } from './spatial';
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

function placeNode(
  spec: WorldSpec,
  size: number,
  grid: NodeGrid,
  radius: number,
  rng: Rng,
): { x: number; y: number } | null {
  for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
    const x = Math.floor(rng.range(EDGE_MARGIN, size - EDGE_MARGIN));
    const y = Math.floor(rng.range(EDGE_MARGIN, size - EDGE_MARGIN));
    const f = terrainField(spec, x, y);
    if (f.elev < f.waterLevel + 0.06) continue;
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
export function placeSettlementNodes(spec: WorldSpec, rng: Rng): SettlementNode[] {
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
      const p = placeNode(spec, size, grid, radius, rng);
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
  const nodes = placeSettlementNodes(spec, rng);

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
        const f = terrainField(spec, cx + dx, cy + dy);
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
  return { spec, nodes, roads, regionBiome };
}
