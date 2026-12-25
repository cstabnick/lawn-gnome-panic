// The east edge (FX14 B7): the field station sits inside its slot, has twelve plots with a stake each and exactly one
// sign; the Dust Flats' edge props keep off the roads and out of the campus site.
import { describe, expect, it, vi } from 'vitest';
import { HIGHWAYS, ROAD_WIDTH } from '../config';
import { planPieces } from '../homes/pieces';
import { siteRect } from '../worldBuild/sites';
import { EDGE_BAND, EDGE_SIGN, figwort, planEastEdge } from './eastEdge';
import { FIELD_STATION } from './types';

vi.mock('../engine/audio', () => ({ play: () => undefined }));

const plan = planEastEdge();
const site = FIELD_STATION.site;
const inSlot = (x: number, z: number): boolean => x >= site.minX && x <= site.maxX && z >= site.minZ && z <= site.maxZ;

const segs = HIGHWAYS.flatMap((h) => h.points.slice(0, -1).map((p, i) => ({ a: p, b: h.points[i + 1] })));
function roadDist(x: number, z: number): number {
  let best = Infinity;
  for (const { a, b } of segs) {
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
    best = Math.min(best, Math.hypot(x - (a[0] + dx * t), z - (a[1] + dz * t)));
  }
  return best;
}

const isEdge = (x: number): boolean => x >= EDGE_BAND.minX && x <= EDGE_BAND.maxX;

describe('Rootwell Field Station', () => {
  it('keeps every piece, plot, stake, box and the sleeper inside its slot', () => {
    const stationPieces = plan.pieces.filter((p) => !isEdge(p.x));
    expect(stationPieces.length).toBeGreaterThan(40);
    for (const p of stationPieces) expect(inSlot(p.x, p.z), `${p.prefab} at ${p.x},${p.z}`).toBe(true);
    for (const p of [...plan.plots, ...plan.sparePlots]) {
      expect(inSlot(p.x, p.z) && inSlot(p.x + p.w, p.z + p.d), p.name).toBe(true);
    }
    for (const b of planPieces(stationPieces).boxes) {
      expect(inSlot(b.minX, b.minZ) && inSlot(b.maxX, b.maxZ)).toBe(true);
    }
    const f = figwort();
    expect(inSlot(f.x, f.z)).toBe(true);
  });

  it('has twelve plots, each with a labelled stake at its south edge', () => {
    expect(plan.plots).toHaveLength(12);
    expect(plan.stakes).toHaveLength(12);
    plan.plots.forEach((p, i) => {
      const k = plan.stakes[i];
      expect(k.name).toBe(p.name);
      expect(k.x).toBeGreaterThanOrEqual(p.x);
      expect(k.x).toBeLessThanOrEqual(p.x + p.w);
      expect(k.z).toBeGreaterThan(p.z + p.d);
    });
    expect(new Set(plan.plots.map((p) => p.name)).size).toBe(12);
    expect(plan.pieces.filter((p) => p.prefab === 'plot-stake').length).toBe(12 + plan.sparePlots.length + plan.transect.length);
  });

  it('places the hut, the mast and the two bee boxes with colliders and nothing else solid', () => {
    const solid = plan.pieces.filter((p) => p.solid).map((p) => p.prefab).sort();
    expect(solid).toEqual(['bee-hive', 'bee-hive', 'field-station-hut']);
    expect(plan.boxes).toHaveLength(1);
  });

  it('has exactly one field-station sign', () => {
    expect(plan.signs.filter((s) => /FIELD STATION/.test(s.front))).toHaveLength(1);
    const s = plan.signs.find((x) => /FIELD STATION/.test(x.front));
    expect(inSlot(s?.x ?? 0, s?.z ?? 0)).toBe(true);
  });
});

describe("the Dust Flats' edge", () => {
  const edge = plan.pieces.filter((p) => isEdge(p.x));
  const campus = siteRect('campus');

  it('has dry grass, cacti and hedges, and they stay in the band', () => {
    const ids = new Set(edge.map((p) => p.prefab));
    expect(ids.has('marram-grass')).toBe(true);
    expect(ids.has('barrel-cactus')).toBe(true);
    for (const p of edge) {
      expect(p.x).toBeGreaterThanOrEqual(EDGE_BAND.minX);
      expect(p.x).toBeLessThanOrEqual(EDGE_BAND.maxX);
      expect(p.z).toBeGreaterThanOrEqual(EDGE_BAND.minZ - 3);
      expect(p.z).toBeLessThanOrEqual(EDGE_BAND.maxZ + 3);
    }
  });

  it('keeps every prop off every road (6 m) and out of the campus site', () => {
    const clear = ROAD_WIDTH / 2 + 1;
    for (const p of [...edge, EDGE_SIGN]) {
      const prefab = 'prefab' in p ? p.prefab : 'sign';
      expect(roadDist(p.x, p.z), `${prefab} at ${p.x.toFixed(1)},${p.z.toFixed(1)}`).toBeGreaterThanOrEqual(clear);
      expect(p.x < campus.minX, `${prefab} outside the campus`).toBe(true);
    }
  });

  it('is the same every time', () => {
    const again = planEastEdge().pieces.filter((p) => isEdge(p.x));
    expect(again).toEqual(edge);
  });

  it('has the one irrigation sign by the road', () => {
    const signs = plan.signs.filter((s) => /IRRIGATED/.test(s.front));
    expect(signs).toHaveLength(1);
    expect(signs[0].back).toMatch(/NEVER/);
  });
});
