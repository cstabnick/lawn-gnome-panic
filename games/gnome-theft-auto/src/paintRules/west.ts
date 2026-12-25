// The west's ground rules (R2-FX01, issue W). See types.ts for the contract.
//   - The open fields of Trellisdown (G6#22, D16): west of x -1000 between the set pieces the ground is rough meadow with
//     tussock patches (straw overlay) and a few worn paths, not an evenly mown lawn. Gardens, the golf yard, the hamlet and
//     every reserved site keep their own ground.
//   - Windfall Croft (G6#23): long grass inside the fence (no furrow stripes), ragged at the fence line; the beds stay farm.
//   - Wader's Rest (G6#8): a wet reed bed round the camp, and the gravel spit broken up with damp patches, leaving a dry ring
//     round the ritual circle so that is the one dry patch.
import { BEDS, BED, CROFT } from '../farm/types';
import { distToPolyline, fbm, smoothstep, valueNoise } from '../landforms/noise';
import { regionAt } from '../worldBuild/levels';
import { reservedRects } from '../worldBuild/sites';
import { spitRadius } from '../societies/flock/spit';
import { WADERS_REST } from '../societies/config';
import { forCellsIn, paintCode, setOverlay, type PaintGrids } from './types';

/** The open fields start west of this x; the line is feathered over FIELD_FEATHER m with noise. */
export const FIELD_X = -1000;
const FIELD_FEATHER = 40;
/** Hedgeworth golf yard and the hamlet (stated here as in country/westCountry.ts, which pulls in three.js). */
const GOLF = { minX: -1360, maxX: -1000, minZ: 410, maxZ: 974 };
const HAMLET = { x: -1080, z: -420, r: 75 };
const WEST_BOX = { minX: -1400, maxX: FIELD_X + 10, minZ: -900, maxZ: 900 };
/** Radius round the ritual circle that stays dry gravel (no mud overlay). */
export const DRY_RING = 12;

/** Worn paths between set pieces: a straight line from (ax, az) to (bx, bz), then wandered by noise. */
const PATHS: readonly (readonly [number, number, number, number])[] = [
  [-1100, -348, -1140, -284],   // the hamlet's south edge to the vineyard's north fence
  [-1150, 94, -1205, 285],      // the manor's south side to the lone oak
  [-1205, 285, -1200, 408],     // the oak to the golf yard
  [-1272, -636, -1182, -640],   // the deer pond to Wader's Rest
  [-1130, -495, -1272, -655],   // the hamlet to the deer pond
];

/** The path polylines, each a dense list of points displaced sideways by noise (ends stay put). */
function pathLines(): [number, number][][] {
  return PATHS.map(([ax, az, bx, bz], n) => {
    const len = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / len, nz = (bx - ax) / len, pts: [number, number][] = [];
    const steps = Math.ceil(len / 4);
    for (let s = 0; s <= steps; s++) {
      const t = s / steps, d = t * len, edge = Math.min(1, (Math.min(t, 1 - t) * len) / 25);
      const off = edge * (9 * valueNoise(d / 60, n * 7.3, 5101) + 3 * valueNoise(d / 17, n * 3.1, 5102));
      pts.push([ax + (bx - ax) * t + nx * off, az + (bz - az) * t + nz * off]);
    }
    return pts;
  });
}

/** Distance outside an axis-aligned rectangle (negative inside). */
function rectOutside(x: number, z: number, r: { minX: number; maxX: number; minZ: number; maxZ: number }): number {
  const dx = Math.max(r.minX - x, x - r.maxX), dz = Math.max(r.minZ - z, z - r.maxZ);
  return dx > 0 || dz > 0 ? Math.hypot(Math.max(dx, 0), Math.max(dz, 0)) : Math.max(dx, dz);
}

export function westPaintRule(grids: PaintGrids): void {
  const { base, overlay, weight, trail, heights, C } = grids;
  const GRASS = paintCode('grass'), MEADOW = paintCode('meadow'), STRAW = paintCode('straw');
  const N = C + 1;
  const hAt = (x: number, z: number): number => heights[Math.floor((z + 1800) / 2) * N + Math.floor((x + 1800) / 2)];

  // 1. The open fields.
  {
    const keep = [...reservedRects().filter((r) => r.minX < -900), { ...GOLF }]
      .map((r) => ({ minX: r.minX, maxX: r.maxX, minZ: r.minZ, maxZ: r.maxZ }));
    forCellsIn(WEST_BOX, (_i, _j, idx, x, z) => {
      if (trail[idx] || (base[idx] !== 0 && base[idx] !== GRASS && base[idx] !== MEADOW)) return;
      if (regionAt(x, z) !== 'west-estates') return;
      // The field edge east at x -1000: a wavering line, feathered.
      const edgeT = (FIELD_X - x) / FIELD_FEATHER + 0.5 * valueNoise(x / 25, z / 25, 5110) + 0.25 * valueNoise(x / 9, z / 9, 5111);
      let f = smoothstep(0.05, 0.85, edgeT);
      if (f <= 0) return;
      // Kept ground: gardens, sites, golf yard, hamlet; their edge grows by a noisy 3-8 m so it is not ruler-straight.
      const grow = 3 + 5 * (0.5 + 0.5 * valueNoise(x / 21, z / 21, 5112));
      let nearest = Math.hypot(x - HAMLET.x, z - HAMLET.z) - HAMLET.r;
      for (const r of keep) nearest = Math.min(nearest, rectOutside(x, z, r));
      f *= smoothstep(grow, grow + 6, nearest);
      if (f <= 0) return;
      const big = 0.5 + 0.5 * fbm(x / 25, z / 25, 5120, 2), small = 0.5 + 0.5 * valueNoise(x / 8, z / 8, 5121);
      if (f > 0.5) base[idx] = MEADOW;
      // Tussock tone: big drifts of straw broken up by a smaller grain; thinner towards the field edge.
      const tussock = smoothstep(0.25, 0.75, 0.65 * big + 0.35 * small);
      setOverlay(grids, idx, 'straw', Math.min(0.72, f * ((0.3 + 0.4 * tussock) * (0.75 + 0.25 * small) + 0.12 * tussock)));
    });
    // Worn paths: thin dirt lines over the field ground only.
    for (const pts of pathLines()) {
      const xs = pts.map((p) => p[0]), zs = pts.map((p) => p[1]);
      const box = { minX: Math.min(...xs) - 3, maxX: Math.max(...xs) + 3, minZ: Math.min(...zs) - 3, maxZ: Math.max(...zs) + 3 };
      forCellsIn(box, (_i, _j, idx, x, z) => {
        if (trail[idx] || overlay[idx] !== STRAW) return;
        const d = distToPolyline(x, z, pts);
        if (d > 1.6) return;
        // Broken here and there, like a path that is only walked.
        const worn = 0.5 + 0.5 * valueNoise(x / 12, z / 12, 5130);
        const w = (0.62 - 0.22 * (d / 1.6)) * smoothstep(0.1, 0.5, worn);
        if (w > 0.12) setOverlay(grids, idx, 'dirt', w);
      });
    }
  }

  // 2. Windfall Croft: long grass inside the fence, ragged at the fence line; under and round the raised beds, worked
  // soil (the beds are their own meshes, so no furrow stripes are left anywhere inside the fence).
  {
    const s = CROFT.site, m = 0.6, SOIL = paintCode('dirt');
    const inBed = (x: number, z: number): boolean =>
      BEDS.some((b) => Math.abs(x - b.x) <= BED.w / 2 + m && Math.abs(z - b.z) <= BED.d / 2 + m);
    forCellsIn({ minX: s.minX - 6, maxX: s.maxX + 6, minZ: s.minZ - 6, maxZ: s.maxZ + 6 }, (_i, _j, idx, x, z) => {
      if (trail[idx]) return;
      const inside = -rectOutside(x, z, s); // metres inside the fence (negative outside)
      if (inside < -4) return;
      const patch = 0.5 + 0.5 * valueNoise(x / 6, z / 6, 5140), clump = 0.5 + 0.5 * valueNoise(x / 15, z / 15, 5141);
      if (inside > 0) {
        if (inBed(x, z)) { base[idx] = SOIL; return; }
        base[idx] = MEADOW;
        // Inside the fence: long grass, 0.6-0.9; over the last ~3 m it breaks into patches.
        const edge = smoothstep(0, 3, inside + 1.5 * (patch - 0.5));
        setOverlay(grids, idx, 'straw', (0.6 + 0.3 * clump) * (1 - (1 - edge) * (0.8 - 0.6 * patch)));
      } else {
        // Outside: a ragged fringe of straw on the farm ground for ~3 m.
        const reach = 3 * (0.3 + 0.7 * patch);
        const w = 0.75 * (1 + inside / reach) * (0.5 + 0.5 * clump);
        if (w > 0.1) setOverlay(grids, idx, 'straw', w);
      }
    });
  }

  // 3. Wader's Rest: a wet reed bed round the spit, damp patches on the spit, a dry ring round the circle.
  {
    const c = WADERS_REST.centre, ring = WADERS_REST.circle;
    const circleH = hAt(ring.x, ring.z);
    const MOSS = paintCode('moss'), GRAVEL = paintCode('gravel'), DIRT = paintCode('dirt');
    forCellsIn({ minX: c.x - 100, maxX: c.x + 100, minZ: c.z - 100, maxZ: c.z + 100 }, (_i, _j, idx, x, z) => {
      if (trail[idx]) return;
      const rel = Math.hypot(x - c.x, z - c.z) - spitRadius(Math.atan2(z - c.z, x - c.x)); // outside the spit (negative inside)
      const dRing = Math.hypot(x - ring.x, z - ring.z);
      const damp = 0.5 + 0.5 * fbm(x / 10, z / 10, 5150, 2), pools = 0.5 + 0.5 * valueNoise(x / 5, z / 5, 5151);
      if (rel <= 0) {
        // The spit: gravel, with damp mud patches (more of them, and darker, towards the rim and in the low ground).
        base[idx] = dRing < DRY_RING && valueNoise(x / 4, z / 4, 5152) > 0.35 ? DIRT : GRAVEL;
        overlay[idx] = 0; weight[idx] = 0;
        if (dRing < DRY_RING) return;
        const rim = smoothstep(14, 46, dRing), low = smoothstep(0, 0.7, circleH - hAt(x, z));
        const thr = 0.6 - 0.22 * rim - 0.15 * low;
        if (damp > thr) setOverlay(grids, idx, 'mud', Math.min(0.8, 0.5 + 0.5 * ((damp - thr) / 0.25) + 0.2 * (pools - 0.5)) * smoothstep(DRY_RING, DRY_RING + 6, dRing));
        return;
      }
      // Outside the spit: reed bed over ~25-40 m, thinning to ragged patches at its edge.
      const u = rel / (40 * (0.62 + 0.38 * (0.5 + 0.5 * valueNoise(x / 30, z / 30, 5153))));
      if (u >= 1) return;
      if (u < 0.7) {
        base[idx] = MOSS; overlay[idx] = 0; weight[idx] = 0;
        if (damp > 0.38) setOverlay(grids, idx, 'mud', Math.min(0.9, 0.4 + 0.5 * pools * (0.4 + damp)));
      } else {
        setOverlay(grids, idx, 'moss', Math.min(0.9, ((1 - u) / 0.3) * (0.5 + 0.5 * pools)));
      }
    });
  }
}
