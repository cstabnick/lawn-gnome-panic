// Pardonlin filled up (W4-14): the shop-front bike racks and the planting that closes every open area.
//
// The planting is generated, not hand-placed: generateFill() walks the audit field (openAreas.ts) from the widest
// empty circle down, and puts a piece on each circle centre while that circle is still wider than the limit. The
// result is committed as data (fill.data.ts), so the town costs nothing to build; regenerate with
//   GEN_FILL=1 npx vitest run src/pardonlin/fill.gen.test.ts
// from games/gnome-theft-auto whenever a district plan changes. Style is continental, not an English lawn: plane
// trees on gravel, box-hedge parterres with geranium beds, fountain squares with benches, bike courts.
import { euroBuilding } from '../eurokit/catalog';
import { marker } from '../worldBuild/levels';
import { MEETS } from '../streetRace/meets';
import { boundsOf, fillDistrictAt, footprintProblem, type Rect } from './layout';
import { ClearanceField, openCells, OPEN_AREA_LIMIT, wetAt } from './openAreas';
import { propFootprint, type DistrictPlan, type PlanProp } from './plan';

const PI = Math.PI;

/** The buildings that are a shop front: each gets a bike rack beside its door. */
export const SHOPFRONT_IDS: ReadonlySet<string> = new Set([
  'euro-shopfront-cheese', 'euro-shopfront-chemist', 'euro-shopfront-antiques', 'euro-bakery', 'euro-bistro', 'euro-corner-cafe',
]);

export type FillKind = 'grove' | 'bed' | 'parterre' | 'square' | 'bikes';
/** One planted piece: what, where, and a 0..15 variant (low two bits turn it a quarter turn, the rest pick the extras and the flower colour). */
export type FillPiece = readonly [kind: FillKind, x: number, z: number, variant: number];

/** Flower-bed colours: geranium red, buttercup, cream, lavender. */
const FLOWERS = [0xd8342c, 0xf2c230, 0xe9e3d5, 0x8a4fb3] as const;
const BENCH = { w: 1.8, d: 0.7, h: 0.9 } as const;
const HEDGE = { w: 1.96, d: 0.6, h: 0.8 } as const;
const RACK = { w: 1.8, d: 0.9, h: 1 } as const;

const rot = (x: number, z: number, yaw: number): [number, number] => [x * Math.cos(yaw) + z * Math.sin(yaw), -x * Math.sin(yaw) + z * Math.cos(yaw)];

/** The props of one piece (world positions). Pure. */
export function expandPiece(piece: FillPiece): PlanProp[] {
  const [kind, cx, cz, variant] = piece;
  const yaw = (variant & 3) * (PI / 2);
  const out: PlanProp[] = [];
  const put = (id: string, lx: number, lz: number, o: Partial<PlanProp> = {}): void => {
    const [dx, dz] = rot(lx, lz, yaw);
    out.push({ ...o, id, x: cx + dx, z: cz + dz, yaw: (o.yaw ?? 0) + yaw });
  };
  switch (kind) {
    case 'grove': {
      put('euro-plane-tree', 0, 0, { solid: { r: 0.45, h: 9 } });
      // A bench under the crown, facing the trunk, on two groves in three.
      if (variant >> 2 < 2) put('park-bench', 0, 2.3, { yaw: PI, solid: BENCH });
      break;
    }
    case 'bed': {
      // Two flower beds side by side, a spiral topiary between their ends and a bench facing them.
      const tint = FLOWERS[variant >> 2];
      put('flower-bed', 0, -1.2, { tint, solid: { w: 3, d: 1.4, h: 0.4 } });
      put('flower-bed', 0, 1.2, { tint, solid: { w: 3, d: 1.4, h: 0.4 } });
      put('euro-topiary-spiral', 2.4, 0, { solid: { r: 0.4, h: 1.8 } });
      put('park-bench', 0, 3.4, { yaw: PI, solid: BENCH });
      break;
    }
    case 'parterre': {
      // A 6 m box-hedge square with a gate in the south side, a spiral topiary and two geranium beds inside.
      for (const s of [-2, 0, 2]) {
        put('euro-box-hedge', s, -3, { solid: HEDGE });
        if (s !== 0) put('euro-box-hedge', s, 3, { solid: HEDGE });
        put('euro-box-hedge', -3, s, { yaw: PI / 2, solid: HEDGE });
        put('euro-box-hedge', 3, s, { yaw: PI / 2, solid: HEDGE });
      }
      put('euro-topiary-spiral', 0, 0, { solid: { r: 0.4, h: 1.8 } });
      put('euro-geranium-bed', -1.5, -1.4, { solid: { w: 1.6, d: 0.8, h: 0.35 } });
      put('euro-geranium-bed', 1.5, 1.4, { solid: { w: 1.6, d: 0.8, h: 0.35 } });
      break;
    }
    case 'square': {
      // A fountain with four benches round it and a topiary at each diagonal.
      put('euro-fountain', 0, 0, { solid: { r: 2.05, h: 1.2 } });
      for (let i = 0; i < 4; i++) {
        const a = (i * PI) / 2;
        put('park-bench', Math.sin(a) * 3.4, Math.cos(a) * 3.4, { yaw: a + PI, solid: BENCH });
        const d = a + PI / 4;
        put('euro-topiary-spiral', Math.sin(d) * 4.4, Math.cos(d) * 4.4, { solid: { r: 0.4, h: 1.8 } });
      }
      break;
    }
    case 'bikes': {
      // A bike court under a plane tree: three racks in a row and a bench.
      put('euro-plane-tree', 0, -2.4, { solid: { r: 0.45, h: 9 } });
      for (const s of [-2, 0, 2]) put('euro-bike-rack', s, 1.2, { solid: RACK });
      put('park-bench', 0, 3.4, { yaw: PI, solid: BENCH });
      break;
    }
  }
  return out;
}

/** A deterministic 0..1 from a cell. */
function hash01(x: number, z: number): number {
  let h = Math.imul(Math.round(x * 7) ^ 0x9e3779b1, 0x85ebca6b) ^ Math.imul(Math.round(z * 7) ^ 0x7f4a7c15, 0xc2b2ae35);
  h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12;
  return ((h >>> 0) % 100000) / 100000;
}

function kindFor(x: number, z: number): FillKind {
  const h = hash01(x, z);
  if (h < 0.62) return 'grove';
  if (h < 0.84) return 'bed';
  if (h < 0.9) return 'bikes';
  if (h < 0.94) return 'square';
  return 'parterre';
}

/** The plan that owns a point (props are checked against their district's rectangles). */
function planAt(plans: readonly DistrictPlan[], x: number, z: number): DistrictPlan | undefined {
  const id = fillDistrictAt(x, z);
  return id ? plans.find((p) => p.id === id) : undefined;
}

/** The Quai de la Boucle street meet places its people and signs by hand: planting keeps this far off each of them (the giver needs room for its 0.8 m body). */
const MEET_KEEP = 3.2;
/** The vignette test wants no collider within 3.5 m of a vignette (a prop reaches about 0.6 m past its centre). */
const VIGNETTE_KEEP = 4.2;
const MEET_SPOTS = (() => {
  const m = MEETS.pardonlin;
  return [m.organiser, m.bookie, m.flagger, ...m.crowd, ...m.residents, ...m.vignettes, ...m.signs, marker('giver', 'giver/street-pardonlin')];
})();
const nearMeet = (x: number, z: number): boolean => MEET_SPOTS.some((s) => Math.hypot(s.x - x, s.z - z) < MEET_KEEP) || MEETS.pardonlin.vignettes.some((s) => Math.hypot(s.x - x, s.z - z) < VIGNETTE_KEEP);

/** Every prop of a piece fits where it stands: in a district and clear of roads, paths and the river. */
function pieceFits(plans: readonly DistrictPlan[], props: readonly PlanProp[], avoid: readonly Rect[]): boolean {
  for (const p of props) {
    if (nearMeet(p.x, p.z)) return false;
    if (!planAt(plans, p.x, p.z)) return false;
    const f = propFootprint(p);
    if (f && footprintProblem(f, 0.3)) return false;
    if (f && hitsAny(boundsOf(f), avoid)) return false;
  }
  return true;
}

/**
 * Walk the open areas from the widest empty circle down and plant a piece at each circle's centre while it is still
 * open. `plans` is read, not changed. Returns the pieces in the order placed.
 */
export function generateFill(plans: readonly DistrictPlan[], limit = OPEN_AREA_LIMIT, avoid: readonly Rect[] = []): FillPiece[] {
  const field = new ClearanceField(plans);
  const need = limit / 2;
  const cells = openCells(field, limit).sort((a, b) => b.r - a.r || a.x - b.x || a.z - b.z);
  const pieces: FillPiece[] = [];
  const tried = new Set<string>();
  for (const c of cells) {
    if (field.clearanceAt(c.x, c.z, 24) <= need) continue;
    // Kinds in order of preference for this cell; the first that fits stands. A grove always fits an open cell.
    const first = kindFor(c.x, c.z);
    const order: FillKind[] = [first, 'grove'];
    for (const kind of order) {
      const variant = Math.floor(hash01(c.z, c.x) * 16);
      const piece: FillPiece = [kind, c.x, c.z, variant];
      const props = expandPiece(piece);
      const key = `${c.x},${c.z},${kind}`;
      if (tried.has(key)) continue;
      tried.add(key);
      if (!pieceFits(plans, props, avoid) || wetAt(c.x, c.z, 1)) continue;
      // The piece must also stand in clear ground: its own parts must not sit inside something already there.
      if (props.some((p) => field.clearanceAt(p.x, p.z, 3) < 0.6)) continue;
      for (const p of props) field.addProp(p);
      pieces.push(piece);
      break;
    }
  }
  return pieces;
}

/** Put the pieces into the plans (each prop into the district it stands in). */
export function applyFill(plans: readonly DistrictPlan[], pieces: readonly FillPiece[]): void {
  for (const piece of pieces) {
    for (const p of expandPiece(piece)) planAt(plans, p.x, p.z)?.props.push(p);
  }
}

/**
 * A parked-bike rack at every shop front: on the pavement just outside the apron, beside the door, parallel to the
 * front. Tries the right of the door, then the left; a front with no room on either side gets none (the test names it).
 */
export function addShopRacks(plans: readonly DistrictPlan[]): void {
  for (const plan of plans) {
    for (const b of plan.buildings) {
      if (!SHOPFRONT_IDS.has(b.id)) continue;
      const def = euroBuilding(b.id);
      if (!def) continue;
      const s = b.scale ?? 1;
      // Beside the door first, then in front of the next building along, a little further out each time.
      const spots: [number, number, number][] = [];
      for (const out of [0.6, 1.5, 2.4]) {
        for (const lx of [def.width / 2 - 0.1, -(def.width / 2 - 0.1), def.width / 2 + 1.3, -(def.width / 2 + 1.3), 0]) spots.push([lx, def.depth / 2 + def.apron + out, 0]);
      }
      // No room in front (a footpath runs past): against the side wall, by the front corner, turned to run along it.
      for (const out of [1.0, 2.2]) for (const sd of [1, -1]) spots.push([sd * (def.width / 2 + out), def.depth / 2 - 0.2, PI / 2]);
      for (const [lx, lz, turn] of spots) {
        const [dx, dz] = rot(lx * s, lz * s, b.yaw);
        const rack: PlanProp = { id: 'euro-bike-rack', x: b.x + dx, z: b.z + dz, yaw: b.yaw + turn, solid: RACK };
        const f = propFootprint(rack);
        const owner = planAt(plans, rack.x, rack.z);
        if (f && owner && !footprintProblem(f, 0.3) && !crowded(plans, rack)) {
          owner.props.push(rack);
          break;
        }
      }
    }
  }
}

/** Another solid prop already stands within 1 m of the rack's centre. */
function crowded(plans: readonly DistrictPlan[], rack: PlanProp): boolean {
  return plans.some((pl) => pl.props.some((p) => p.solid && Math.hypot(p.x - rack.x, p.z - rack.z) < 1.0));
}

/** The rectangle overlaps one of `rects` (a hair of slack: the planting never stands on a scattered plant's collider). */
function hitsAny(r: Rect, rects: readonly Rect[]): boolean {
  return rects.some((o) => r.maxX > o.minX - 0.05 && r.minX < o.maxX + 0.05 && r.maxZ > o.minZ - 0.05 && r.minZ < o.maxZ + 0.05);
}
