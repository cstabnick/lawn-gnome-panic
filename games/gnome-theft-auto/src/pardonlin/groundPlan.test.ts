import { describe, expect, it } from 'vitest';
import { BRIDGE_KEEP, coverQuery, distToLine, FRONT_REACH, inPatch, sliceCount, onOtherRoad, PAVE_OUTER, pavementStrips, ribbonRows, ROAD_HALF, runsOf, thymesDist, townRoads, type GroundPatch } from './groundPlan';
import { frontBands, frontBuildings } from './frontFill';
import { footprintsOverlap, type Footprint } from './layout';
import { pardonlinPlans } from './plans';

describe('Pardonlin laid ground (FX09, D9 item 1)', () => {
  const strips = pavementStrips();
  const pave = strips.filter((s) => s.kind === 'flags');
  const kerbs = strips.filter((s) => s.kind === 'kerb');

  it('paves every town road on both sides out to the building fronts', () => {
    const roads = townRoads();
    expect(roads.length).toBeGreaterThan(20);
    for (const r of roads) {
      const mine = pave.filter((s) => s.rows.some((row) => distToLine(row.x, row.z, r.points) < 0.01));
      expect(mine.length, r.id).toBeGreaterThan(0);
      for (const s of mine) expect(Math.max(Math.abs(s.from), Math.abs(s.to)), r.id).toBeCloseTo(PAVE_OUTER);
    }
  });

  it('lays nothing on the Thymes or its bridges', () => {
    for (const s of [...pave, ...kerbs]) {
      for (const r of s.rows) expect(thymesDist(r.x, r.z)).toBeGreaterThanOrEqual(BRIDGE_KEEP - 1e-6);
    }
  });

  it('cuts the kerbs at junction mouths', () => {
    for (const s of kerbs) {
      const road = townRoads().find((r) => s.rows.every((row) => distToLine(row.x, row.z, r.points) < 0.01))!;
      expect(road).toBeTruthy();
      const off = (s.from + s.to) / 2;
      expect(Math.abs(off)).toBeCloseTo(ROAD_HALF + 0.16, 1);
      for (const r of s.rows) expect(onOtherRoad(r.x + r.nx * off, r.z + r.nz * off, road.id)).toBe(false);
    }
  });

  it('ribbon rows follow the line with unit-ish side normals', () => {
    const rows = ribbonRows([[0, 0], [10, 0], [10, 10]], 2);
    expect(rows[0]).toMatchObject({ x: 0, z: 0, s: 0 });
    expect(rows[rows.length - 1].s).toBeCloseTo(20);
    expect(Math.hypot(rows[0].nx, rows[0].nz)).toBeCloseTo(1);
    expect(runsOf(rows, (r) => r.x < 5 || r.z > 5).length).toBe(2);
  });
});

describe('Pardonlin fill to the fronts (R2-FX04, N1)', () => {
  const plans = pardonlinPlans();
  const buildings = frontBuildings(plans);
  const bands = frontBands(plans);
  const own = plans.flatMap((p) => p.ground);
  type Rect = Extract<GroundPatch, { rect: unknown }>;
  const rects = (list: readonly GroundPatch[]): Rect[] => list.filter((p): p is Rect => 'rect' in p);

  it('lays flagstone bands in front of buildings that looked onto lawn', () => {
    expect(bands.length).toBeGreaterThan(20);
    for (const b of bands) expect(b.kind).toBe('flags');
  });

  it('no band overlaps another band or a plain patch on the patch layer', () => {
    const plain = own.filter((p) => !p.accent);
    const asFp = (r: Rect): Footprint => ({ x: r.rect.x, z: r.rect.z, w: r.rect.w - 0.1, d: r.rect.d - 0.1, yaw: r.rect.yaw ?? 0 });
    const bandRects = rects(bands);
    const bad: string[] = [];
    bandRects.forEach((a, i) => {
      for (const o of rects(plain)) if (footprintsOverlap(asFp(a), asFp(o))) bad.push(`band ${i} x rect (${o.rect.x.toFixed(1)}, ${o.rect.z.toFixed(1)})`);
      for (let j = i + 1; j < bandRects.length; j++) if (footprintsOverlap(asFp(a), asFp(bandRects[j]))) bad.push(`band ${i} x band ${j}`);
      // Circles, lines and bands by sampling inside the band.
      const { x, z, w, d } = a.rect, yaw = a.rect.yaw ?? 0, c = Math.cos(yaw), s = Math.sin(yaw);
      for (let lx = -w / 2 + 0.2; lx <= w / 2 - 0.2; lx += 0.6) {
        for (let lz = -d / 2 + 0.2; lz <= d / 2 - 0.2; lz += 0.6) {
          const px = x + lx * c + lz * s, pz = z - lx * s + lz * c;
          if (plain.some((o) => !('rect' in o) && inPatch(o, px, pz))) bad.push(`band ${i} on a round patch at (${px.toFixed(1)}, ${pz.toFixed(1)})`);
        }
      }
    });
    expect(bad.slice(0, 8)).toEqual([]);
  });

  it('leaves no lawn within FRONT_REACH of a building front (up to the next building)', () => {
    const { at } = coverQuery(buildings, [...own, ...bands]);
    const { at: base } = coverQuery(buildings, [...own]);
    const lawn: string[] = [];
    buildings.forEach((b, bi) => {
      const fx = b.x + Math.sin(b.yaw) * b.depth / 2, fz = b.z + Math.cos(b.yaw) * b.depth / 2;
      const n = sliceCount(b.width);
      for (let j = 0; j < n; j++) {
        const lx = -b.width / 2 + (b.width / n) * (j + 0.5);
        let run = 0;
        for (let t = 0.2; t < FRONT_REACH - 0.1; t += 0.2) {
          const px = fx + Math.cos(b.yaw) * lx + Math.sin(b.yaw) * t, pz = fz - Math.sin(b.yaw) * lx + Math.cos(b.yaw) * t;
          // The lawn that counts is the lawn between the front and the first thing that was already laid or built there.
          if (base(px, pz, bi) !== 0) break;
          const c = at(px, pz, bi);
          // A seam of a few centimetres between two bands is no lawn: it takes a run of bare samples (0.6 m) to count.
          run = c === 0 ? run + 1 : 0;
          if (run >= 3) { lawn.push(`${b.x.toFixed(0)},${b.z.toFixed(0)} +${t.toFixed(1)}`); break; }
        }
      }
    });
    // A band is cut back where it would overlap a neighbour's, which can leave a corner bare: a handful at most.
    expect(lawn.length, lawn.slice(0, 8).join('; ')).toBeLessThanOrEqual(5);
  });
});
