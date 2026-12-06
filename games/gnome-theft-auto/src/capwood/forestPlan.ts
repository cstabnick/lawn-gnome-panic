// Capwood's plan (E14): every placement, sign, vignette and resident of the toadstool forest as plain, seeded data.
// forest.ts turns it into meshes and colliders; forest.test.ts checks it (inside the site, clear of the Capwood Run,
// the hut, the Great Ring and the six cap-count spots, no two stems overlapping). No three.js here.
import type { AmbientGnomeDef } from '../npc/ambientGnomes';
import type { PlanProp, PlanSign, Vignette } from '../pardonlin/plan';
import { nearTrack } from '../raceTrack/tracks';
import { CAP_COUNT_SPOTS, GREAT_RING, WARDEN_HUT } from './spots';

/** The `toadstool-forest` site rectangle (x 100..400, z -1280..-1080). */
export const FOREST_RECT = { minX: 100, maxX: 400, minZ: -1280, maxZ: -1080 } as const;
/** The middle of the forest, where the toadstools stand thickest. */
export const FOREST_CENTRE = { x: 250, z: -1180 } as const;

/** Where the Warden stands to be talked to (the spot outside her door; nothing solid within 3 m of it). */
export const WARDEN_DOOR = { x: 360, z: -1249, yaw: Math.PI } as const;
/**
 * The hut's collider: a round box a little behind the cottage's middle, so the door-step stays 3 m clear of every
 * collider. (The cottage itself is r 3.)
 */
export const HUT_COLLIDER = { x: 360, z: -1243.5, r: 2.4, h: 5 } as const;

/** Keep-out radii used by the generator and checked by the test (metres). */
export const KEEP = { hut: 12, ringExtra: 4, spot: 6, track: 4, edge: 6 } as const;

/** Footprint radius each stem kind needs from its neighbours (cap overhang included for the tall ones). */
export const SPACING_R: Readonly<Record<string, number>> = {
  'capwood-toadstool-tall': 2.2,
  'capwood-toadstool-squat': 2.0,
  'capwood-toadstool-cluster': 1.7,
  'capwood-puffball': 1.1,
};

/** The fairy ring's toadstools: how many, and the radius they stand on (inside the dark-grass annulus, r 11.6-13.4). */
export const RING_TOADSTOOLS = 32;
export const RING_R = 12.5;

const CAP_TINTS = [0xc8382e, 0xd9622b, 0xb5652a, 0xa8442a, 0xe0842f, 0x8a4b2a, 0xcf4a2c];

export interface CapwoodPlan {
  props: PlanProp[];
  signs: PlanSign[];
  vignettes: Vignette[];
  residents: AmbientGnomeDef[];
}

/** One moss patch of the forest floor: the decal in forest.ts draws these (metres). */
export interface FloorPatch { x: number; z: number; r: number }
/** The moss and leaf-litter patches of the forest floor: one per clump plus joining patches (off the road, off the Great Ring). */
export const FOREST_FLOOR: FloorPatch[] = [];
/** Clearings left bare of stems and moss (bright meadow): the picnic glade and a glade in the south. The ring and the hut have their own keep-outs. */
export const CLEARINGS: readonly { x: number; z: number; r: number }[] = [
  { x: 231, z: -1100, r: 13 },
  { x: 275, z: -1235, r: 12 },
];

/** Props that were placed by hand (the keep-outs do not apply to them). */
export const HAND_PLACED = new Set<PlanProp>();

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Collider a stem gets (walk and drive under the caps: the box tops out below the cap). */
function stemSolid(id: string, s: number): PlanProp['solid'] {
  if (id === 'capwood-toadstool-tall') return { r: 0.8 * s, h: 5 * s };
  if (id === 'capwood-toadstool-squat') return { r: 1.0 * s, h: 2.2 * s };
  if (id === 'capwood-puffball') return { r: 1.0 * s, h: 2 * s };
  return undefined;
}

function buildPlan(): CapwoodPlan {
  const props: PlanProp[] = [];
  const signs: PlanSign[] = [];
  const vignettes: Vignette[] = [];
  const rng = mulberry32(0xcab400d);
  const stems: { x: number; z: number; r: number }[] = [];

  const hand = (p: PlanProp): PlanProp => { props.push(p); HAND_PLACED.add(p); return p; };
  const stem = (id: string, x: number, z: number, scale: number, tint?: number, yaw = 0): PlanProp => {
    const p = hand({ id, x, z, yaw, scale, tint, solid: stemSolid(id, scale) });
    stems.push({ x, z, r: SPACING_R[id] * (id === 'capwood-toadstool-tall' ? 1 : scale) });
    return p;
  };
  const faceYaw = (fx: number, fz: number, tx: number, tz: number): number => Math.atan2(tx - fx, tz - fz);
  /** A plaque on a wooden post (the post stands just behind it). */
  const sign = (text: string, x: number, z: number, yaw: number, opts: { y?: number; w?: number; h?: number } = {}): void => {
    signs.push({ kind: 'plaque', text, x, z, yaw, y: opts.y ?? 1.25, w: opts.w ?? 1.5, h: opts.h ?? 0.6 });
    hand({ id: 'wooden-post', x: x - Math.sin(yaw) * 0.12, z: z - Math.cos(yaw) * 0.12, yaw, scale: 0.9 });
  };

  // ---- The six cap-count spots: a cap each, a white ticket-flag stuck beside it ----
  CAP_COUNT_SPOTS.forEach((sp, i) => {
    const id = i % 2 === 0 ? 'capwood-toadstool-tall' : 'capwood-toadstool-squat';
    stem(id, sp.x, sp.z, id === 'capwood-toadstool-tall' ? 1.1 : 1.3, CAP_TINTS[i % CAP_TINTS.length], i * 1.3);
    hand({ id: 'capwood-stage-flag', x: sp.x + 1.7, z: sp.z + 0.9, scale: 0.5, tint: 0xffffff, yaw: i * 0.9 });
  });

  // ---- The Great Ring: a clear circle of small, uniform, pale-capped toadstools (the folk fairy ring) ----
  for (let k = 0; k < RING_TOADSTOOLS; k++) {
    const a = (k / RING_TOADSTOOLS) * Math.PI * 2;
    // The small squat cap (a tintable pale bolete) at one-fifth size: a uniform cream toadstool, no collider.
    hand({ id: 'capwood-toadstool-squat', x: GREAT_RING.x + Math.cos(a) * RING_R, z: GREAT_RING.z + Math.sin(a) * RING_R, scale: 0.22, tint: 0xf3e3d0, yaw: a });
  }

  // ---- Story vignettes ----
  // 1. The bruised cap: a mower nose-first in a bruised cap, a ticket under its wiper, a dropped pen.
  stem('capwood-toadstool-tall', 300, -1129, 1.1, 0x7a3a4a);
  const mowerYaw = faceYaw(302.3, -1127.4, 300, -1129);
  hand({ id: 'zero-turn-mower', x: 302.3, z: -1127.4, yaw: mowerYaw, solid: { r: 1.0, h: 1.1 } });
  hand({ id: 'ticket-stub', x: 302.3, z: -1127.4, y: 0.95, yaw: mowerYaw });
  hand({ id: 'dibber', x: 303.6, z: -1126.2, y: 0.06, rot: [Math.PI / 2, 0.8, 0], scale: 0.6 });
  vignettes.push({
    id: 'bruised-cap', name: 'The Bruised Cap', x: 301, z: -1128,
    story: 'A mower is nose-first in the stem of a cap gone purple. A ticket is stuck under its wiper and a pen lies in the moss: the Warden has been, and the driver has gone to find somewhere to be sorry.',
  });
  // 2. The picnic nobody finished, under a cap, with an umbrella open beneath it.
  stem('capwood-toadstool-tall', 231, -1103, 1.2, 0xd9622b);
  hand({ id: 'dayg-story-picnic', x: 231, z: -1099.6 });
  hand({ id: 'glaze-canopy-umbrella', x: 232.4, z: -1099, scale: 0.9 });
  hand({ id: 'wicker-basket', x: 229.5, z: -1098.6, y: 0.25, rot: [0, 0.5, Math.PI / 2] });
  vignettes.push({
    id: 'picnic', name: 'The Abandoned Picnic', x: 231, z: -1099.6,
    story: 'A picnic is laid out under a giant cap, the basket on its side and an umbrella open over the cloth. It was not raining. Something dripped from the cap, and nobody stayed to find out what.',
  });
  // 3. The half-dug hole by a stump: spade standing, spoil heaped, the "do not dig" sign knocked flat.
  hand({ id: 'tree-stump', x: 165, z: -1235, scale: 1.3, solid: { r: 0.6, h: 0.6 } });
  hand({ id: 'dibber', x: 166.6, z: -1234.2, scale: 2.6 });
  hand({ id: 'compost-heap', x: 167.6, z: -1236.8 });
  hand({ id: 'wooden-post', x: 163.2, z: -1233.4, y: 0.12, rot: [0, 0.6, Math.PI / 2], scale: 0.9 });
  signs.push({ kind: 'plaque', text: 'TALL-ONE WOOD\nDO NOT DIG', x: 163.2, z: -1233.4, yaw: 0.4, y: 0.32, w: 1.2, h: 0.5 });
  vignettes.push({
    id: 'half-dug-hole', name: 'The Half-Dug Hole', x: 165.5, z: -1235,
    story: 'Someone started a hole by a stump and left the spade standing in it. The Tall-One wood sign is flat on the moss, and the heap of spoil is a little too tidy to be the whole story.',
  });
  // 4. The Glow Jar: a spore-sweeper's broom against a cap by the Great Ring, and an open jar waiting on a stool.
  const ringYaw = faceYaw(172, -1106, GREAT_RING.x, GREAT_RING.z);
  stem('capwood-toadstool-tall', 176, -1099, 0.9, 0xa8442a, 0.7);
  hand({ id: 'broom', x: 176, z: -1100.15, rot: [0.3, 0, 0], scale: 1.1 });
  hand({ id: 'stool', x: 170.3, z: -1104.4, yaw: ringYaw, scale: 0.9 });
  hand({ id: 'specimen-jar', x: 170.3, z: -1104.4, y: 0.36, yaw: ringYaw, scale: 0.7 });
  vignettes.push({
    id: 'glow-jar', name: 'The Glow Jar', x: 172.5, z: -1103,
    story: 'A spore-sweeper\'s broom leans on a cap by the Great Ring, and on the stool beside it a jar with its lid off waits for the glow. The broom belongs to Bracken Pell. The jar belongs to Orris, who has been waiting for it to be worth closing.',
  });
  // 5. The Warden's fine board and the acorn sacks beside it.
  hand({ id: 'notice-board', x: 368, z: -1252, yaw: Math.PI, scale: 1.1 });
  signs.push({
    kind: 'plaque', text: 'FINES\nBruised cap: 11 acorns\nLicked cap: 4 acorns\nLoud spores: a warning',
    x: 368, z: -1252.15, yaw: Math.PI, y: 1.35, w: 1.2, h: 0.8,
  });
  hand({ id: 'sack', x: 366.4, z: -1254, scale: 0.9, yaw: 0.4 });
  hand({ id: 'sack', x: 369.8, z: -1254.3, scale: 0.9, yaw: -0.3 });
  vignettes.push({
    id: 'fine-board', name: "The Warden's Fine Board", x: 368, z: -1253,
    story: 'A notice board by the Warden\'s door lists the fines in the Warden\'s own hand, and two sacks of acorns beside it are the proof that people pay. The board has been corrected twice. Both times upward.',
  });

  // ---- Signs ----
  sign('CAPWOOD.\nSection Nine applies.', 305, -1090, Math.PI / 2);
  sign('DO NOT LICK THE CAPS.\n(Section Four)', 255, -1098, Math.PI / 3);
  sign('FINES PAYABLE IN ACORNS\nOR A SINCERE APOLOGY', 352, -1252, Math.PI);
  sign('BRUISE-FREE ZONE', 240, -1218, 0, { w: 1.6, h: 0.45 });
  sign('MIND THE ROOTS.\nThey were here first.', 140, -1210, Math.PI / 4);
  sign('THE GREAT RING\nLooking is allowed (Section Eleven)', 150, -1103, 0, { w: 1.7, h: 0.7 });

  // ---- Fixed keep-out stems: the hut and the ring join the spacing list ----
  stems.push({ x: WARDEN_HUT.x, z: WARDEN_HUT.z, r: 3.5 });
  stems.push({ x: GREAT_RING.x, z: GREAT_RING.z, r: GREAT_RING.r + KEEP.ringExtra });

  // ---- The forest itself: density highest round the centre, thinning at the edges ----
  const w = (FOREST_RECT.maxX - FOREST_RECT.minX) / 2;
  const d = (FOREST_RECT.maxZ - FOREST_RECT.minZ) / 2;
  const density = (x: number, z: number): number => {
    const u = (x - FOREST_CENTRE.x) / w, v = (z - FOREST_CENTRE.z) / d;
    return Math.max(0.1, 1 - (u * u + v * v) * 0.9);
  };
  const free = (x: number, z: number, r: number): boolean => {
    if (x < FOREST_RECT.minX + KEEP.edge || x > FOREST_RECT.maxX - KEEP.edge) return false;
    if (z < FOREST_RECT.minZ + KEEP.edge || z > FOREST_RECT.maxZ - KEEP.edge) return false;
    if (nearTrack(x, z, KEEP.track)) return false;
    if (Math.hypot(x - WARDEN_HUT.x, z - WARDEN_HUT.z) < KEEP.hut) return false;
    if (Math.hypot(x - GREAT_RING.x, z - GREAT_RING.z) < GREAT_RING.r + KEEP.ringExtra + r) return false;
    if (Math.hypot(x - WARDEN_DOOR.x, z - WARDEN_DOOR.z) < 6) return false;
    for (const s of CAP_COUNT_SPOTS) if (Math.hypot(x - s.x, z - s.z) < KEEP.spot + r) return false;
    for (const o of stems) if (Math.hypot(x - o.x, z - o.z) < o.r + r + 1) return false;
    return true;
  };
  // Stems come in clumps of 3-7 round a centre, one tint family per clump; a few clumps are giants (8-12 m caps that
  // close overhead). The clump centres are density-weighted, spaced apart, and keep out of the clearings.
  const inClearing = (x: number, z: number, pad: number): boolean => CLEARINGS.some((c) => Math.hypot(x - c.x, z - c.z) < c.r + pad);
  const handPts = props.map((p) => ({ x: p.x, z: p.z }));
  const centres: { x: number; z: number; giant: boolean }[] = [];
  const GIANT_CLUMPS = 5, CLUMPS = 50;
  for (let tries = 0; tries < 20000 && centres.length < CLUMPS; tries++) {
    const x = FOREST_RECT.minX + rng() * (FOREST_RECT.maxX - FOREST_RECT.minX);
    const z = FOREST_RECT.minZ + rng() * (FOREST_RECT.maxZ - FOREST_RECT.minZ);
    const giant = centres.length < GIANT_CLUMPS;
    if (rng() > density(x, z) * (giant ? 1.2 : 1.6) - (giant ? 0.35 : 0)) continue;
    if (inClearing(x, z, 4) || !free(x, z, 3)) continue;
    if (centres.some((c) => Math.hypot(c.x - x, c.z - z) < (giant ? 20 : 12))) continue;
    centres.push({ x, z, giant });
  }
  const KINDS: readonly [string, number][] = [['capwood-toadstool-tall', 0.14], ['capwood-toadstool-squat', 0.42], ['capwood-toadstool-cluster', 0.32], ['capwood-puffball', 0.12]];
  const pickKind = (): string => {
    let u = rng();
    for (const [id, wt] of KINDS) { if (u < wt) return id; u -= wt; }
    return 'capwood-toadstool-cluster';
  };
  const scaleFor = (id: string, giant: boolean): number => {
    if (id === 'capwood-toadstool-tall') return giant ? 1 + rng() * 0.35 : 0.7 + rng() * 0.3;
    return id === 'capwood-puffball' ? 0.8 + rng() * 0.6 : 0.8 + rng() * 0.5;
  };
  for (const c of centres) {
    const n = 3 + Math.floor(rng() * 5);
    const family = Math.floor(rng() * CAP_TINTS.length);
    let giants = c.giant ? 2 + Math.floor(rng() * 2) : 0;
    let placed = 0;
    for (let k = 0; k < n * 6 && placed < n; k++) {
      const id = giants > 0 ? 'capwood-toadstool-tall' : pickKind();
      const s = scaleFor(id, giants > 0);
      const r = SPACING_R[id] * (id === 'capwood-toadstool-tall' ? 1 : s);
      const ang = rng() * Math.PI * 2, dist = placed === 0 ? rng() * 1.5 : 3 + rng() * (c.giant ? 4 : 3.5);
      const x = c.x + Math.cos(ang) * dist, z = c.z + Math.sin(ang) * dist;
      if (inClearing(x, z, 1) || !free(x, z, r)) continue;
      stems.push({ x, z, r });
      props.push({
        id, x, z, yaw: rng() * Math.PI * 2, scale: s,
        tint: id === 'capwood-puffball' ? undefined : CAP_TINTS[(family + (rng() < 0.3 ? 1 : 0)) % CAP_TINTS.length],
        solid: stemSolid(id, s),
      });
      if (giants > 0) giants--;
      placed++;
    }
  }

  // ---- Floor dressing: logs, ferns and moss tufts round the clumps, off the road, the spots and the ring ----
  const dressFree = (x: number, z: number, clear: number): boolean => {
    if (x < FOREST_RECT.minX + 3 || x > FOREST_RECT.maxX - 3 || z < FOREST_RECT.minZ + 3 || z > FOREST_RECT.maxZ - 3) return false;
    if (nearTrack(x, z, 3.5) || inClearing(x, z, -2)) return false;
    if (Math.hypot(x - WARDEN_HUT.x, z - WARDEN_HUT.z) < KEEP.hut) return false;
    if (Math.hypot(x - GREAT_RING.x, z - GREAT_RING.z) < GREAT_RING.r + KEEP.ringExtra) return false;
    if (Math.hypot(x - WARDEN_DOOR.x, z - WARDEN_DOOR.z) < 6) return false;
    for (const sp of CAP_COUNT_SPOTS) if (Math.hypot(x - sp.x, z - sp.z) < KEEP.spot) return false;
    for (const o of stems) if (Math.hypot(x - o.x, z - o.z) < o.r * 0.6 + 0.6 + clear) return false;
    for (const h of handPts) if (Math.hypot(x - h.x, z - h.z) < 1.6 + clear) return false;
    return true;
  };
  const dress = (id: string, count: number, clear: number, make: () => Partial<PlanProp>): void => {
    let placed = 0;
    for (let tries = 0; tries < 3000 && placed < count; tries++) {
      const c = centres[Math.floor(rng() * centres.length)];
      const ang = rng() * Math.PI * 2, dist = 2 + rng() * 10;
      const x = c.x + Math.cos(ang) * dist, z = c.z + Math.sin(ang) * dist;
      if (!dressFree(x, z, clear)) continue;
      props.push({ id, x, z, ...make() });
      handPts.push({ x, z });
      placed++;
    }
  };
  dress('fallen-log', 13, 2.2, () => { const yaw = rng() * Math.PI; return { y: -0.1 - rng() * 0.08, rot: [0, yaw, (rng() - 0.5) * 0.2], scale: 1.4 + rng() * 0.6 }; });
  dress('fern-clump', 46, 0.3, () => ({ yaw: rng() * Math.PI * 2, scale: 2.4 + rng() * 1.6 }));
  dress('giant-fern', 14, 0.6, () => ({ yaw: rng() * Math.PI * 2, scale: 1.3 + rng() * 0.9 }));
  dress('moss-clump', 44, 0.3, () => ({ yaw: rng() * Math.PI * 2, scale: 4 + rng() * 3 }));
  // Small filler: red mushrooms between the clumps, no colliders.
  let reds = 0;
  for (let tries = 0; tries < 3000 && reds < 40; tries++) {
    const x = FOREST_RECT.minX + rng() * (FOREST_RECT.maxX - FOREST_RECT.minX);
    const z = FOREST_RECT.minZ + rng() * (FOREST_RECT.maxZ - FOREST_RECT.minZ);
    if (rng() > density(x, z) || !free(x, z, 0.4) || inClearing(x, z, 0)) continue;
    props.push({ id: 'red-mushroom', x, z, yaw: rng() * Math.PI * 2, scale: 2 + rng() * 1.2 });
    reds++;
  }

  // ---- The floor patches: one per clump, plus joining patches between near neighbours. Each is cut back until it
  // clears the road, the ring and the clearings, so the decal never lies on them. ----
  const fit = (x: number, z: number, want: number): number => {
    for (let r = want; r >= 5.5; r -= 1.5) {
      if (nearTrack(x, z, r + 1.5)) continue;
      if (Math.hypot(x - GREAT_RING.x, z - GREAT_RING.z) - r < GREAT_RING.r + 1) continue;
      if (CLEARINGS.some((c) => Math.hypot(x - c.x, z - c.z) - r < c.r - 2)) continue;
      if (Math.hypot(x - WARDEN_HUT.x, z - WARDEN_HUT.z) - r < 8) continue;
      return r;
    }
    return 0;
  };
  for (const c of centres) {
    const r = fit(c.x, c.z, 9 + rng() * 5);
    if (r) FOREST_FLOOR.push({ x: c.x, z: c.z, r });
  }
  for (let i = 0; i < centres.length; i++) {
    for (let j = i + 1; j < centres.length; j++) {
      const a = centres[i], b = centres[j];
      if (Math.hypot(a.x - b.x, a.z - b.z) > 26) continue;
      const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2, r = fit(mx, mz, 6 + rng() * 3);
      if (r) FOREST_FLOOR.push({ x: mx, z: mz, r });
    }
  }

  // ---- Residents ----
  const residents: AmbientGnomeDef[] = [
    {
      id: 'capwood-chanterelle', name: 'Warden Chanterelle Stook', x: 357.4, z: -1250.6, yaw: 0, idle: 'take-notes',
      look: { hat: 0x7a4a2b, shirt: 0x4f7a3a, pants: 0x3a5a2c, skin: 0xf1c27d, boots: 0x2a2018, beard: 0x9a9a9a, hair: null },
      bubble: 'That is a bruised cap. Section nine. Eleven acorns.',
    },
    {
      id: 'capwood-sweeper', name: 'Bracken Pell', x: 322, z: -1224, yaw: 2.2, idle: 'sweep',
      look: { hat: 0xb5652a, shirt: 0x8a8f4a, pants: 0x4a3a2a, skin: 0xe0b484, beard: 0xc9b99a },
      bubble: 'Sweeping spores. They come back. Section Twelve says that is not my fault.',
    },
    {
      id: 'capwood-forager', name: 'Fennel Ostler', x: 212, z: -1160, yaw: -0.8, idle: 'look-around',
      look: { hat: 0x6b8f3a, shirt: 0xd8c9a0, pants: 0x5a4a32, skin: 0xf1c27d, beard: null },
      bubble: 'Shh. Not that one, it is bruised. This one has not noticed me yet.',
    },
    {
      id: 'capwood-watcher', name: 'Orris Lens', x: 173.6, z: -1104, yaw: ringYaw, idle: 'look-around',
      look: { hat: 0x2e3a52, shirt: 0x5a5a66, pants: 0x2c2c34, skin: 0xd9a574, beard: 0x555555, glasses: true },
      bubble: 'Glow keeps in a jar for one night. I have been told it glows tonight. I have been told that for six years.',
    },
  ];

  return { props, signs, vignettes, residents };
}

export const CAPWOOD_PLAN: CapwoodPlan = buildPlan();
