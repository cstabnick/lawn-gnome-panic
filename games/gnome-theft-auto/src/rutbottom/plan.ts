// The Rutbottom Dirt Bowl's dressing as plain data (E14): hay-bale and tyre barriers along both sides of the lap, the
// starter's tower, the grandstands, the pits, signs, story vignettes and the residents. rutbottom/index.ts turns it into
// meshes, colliders, sign text and gnomes; plan.test.ts checks it. No three.js here, only the track's own maths.
// World metres, x east, z south. On this track lat > 0 is the OUTSIDE of its corners (south on the start straight, east at
// the Berm, west on the pit straight); lat < 0 is the infield.
import type { AmbientGnomeDef } from '../npc/ambientGnomes';
import type { PlanProp, PlanSign, Vignette } from '../pardonlin/plan';
import { inSite } from '../worldBuild/sites';
import { TRACKS } from '../raceTrack/tracks';
import { BOWL_GATE, CLARY_SPOT, GRANDSTAND, PIT_GAP, PITS, STARTER_TOWER, TEASEL_SPOT } from './spots';

const T = TRACKS.rutbottom;
const D = T.def;
const OFF = D.barrierOffset;
const LENGTH = T.length();

/** Hay bales are scaled up from the prefab's gnome size (0.6 x 0.4 x 0.4 m) to a bale a Knobbly can lean on. */
export const BALE_SCALE = 2.5;
/** Distance between barrier pieces along a side (m). */
const BALE_GAP = 2.5;
const STACK_SCALE = 1.4;
const STACK_GAP = 3;
/** Tyre stacks stand outside the bales, on the outside of every corner banked at least this much. */
const STACK_LAT = OFF + 1.7;
const STACK_BANK = 2.5;

/** A solid thing with no mesh of its own (a prefab's body, a grandstand's block): an axis-aligned box, h metres tall. */
export interface PlanCollider { x: number; z: number; hw: number; hd: number; h: number }

/** A grandstand: the prefab id, where it stands, and its yaw and scale (the crowd stands on its decks). */
export interface PlanStand { id: string; x: number; z: number; yaw: number; scale: number }

export interface BowlPlan {
  /** Hay bales and tyre stacks along the lap (trackside: they may stand at the barrier line). */
  barriers: PlanProp[];
  /** Everything else, kept clear of the track surface. */
  props: PlanProp[];
  signs: PlanSign[];
  vignettes: Vignette[];
  residents: AmbientGnomeDef[];
  colliders: PlanCollider[];
  stands: PlanStand[];
  /** The dirt lane from the gate to the pit gap, as points (x, z), 6 m wide. */
  lane: [number, number][];
}

/** A point `lat` metres off the centre line at lap distance s, and the yaw (+z of a prefab) that faces the track. */
function trackside(s: number, lat: number): { x: number; z: number; yaw: number } {
  const f = T.frame(s, lat);
  const p = T.sampleAt(s);
  const side = Math.sign(lat) || 1;
  return { x: f.x, z: f.z, yaw: Math.atan2(-side * p.nx, -side * p.nz) };
}

/** True when lap distance s is inside the pit gap. */
const inPitGap = (s: number, pad = 0): boolean => s >= PIT_GAP.from - pad && s <= PIT_GAP.to + pad;

/** Another part of the lap's road (a barrier line that crosses a neighbouring straight): no barrier or break there. */
function onOtherRoad(x: number, z: number): boolean {
  const l = T.locate(x, z, 14);
  return !!l && l.dist < D.width / 2 + D.shoulder + 0.5;
}

/** A spot `lat` metres off the centre line on `side` (+1 outside, -1 infield): in the site and clear of other road. */
function clearSide(s: number, lat: number, side: 1 | -1): boolean {
  const p = T.frame(s, side * lat);
  if (!inSite('dirt-track', p.x, p.z, -3)) return false;
  const l = T.locate(p.x, p.z, 40);
  return !l || l.dist > lat - 1.5;
}

/** The side to put something on: `prefer` (the outside by default) when it is clear, else the other one. */
function pickSide(s: number, lat: number, prefer: 1 | -1 = 1): 1 | -1 {
  if (clearSide(s, lat, prefer)) return prefer;
  return clearSide(s, lat, prefer === 1 ? -1 : 1) ? (prefer === 1 ? -1 : 1) : prefer;
}

/** The jumps' lips (lap distance of each crest), read from the track so a retune moves everything with it. */
export function jumpLips(): { id: string; s: number }[] {
  return D.jumps.map((j) => ({ id: j.id, s: j.s }));
}

/** The named corners: the control point at the apex, the board's text. */
const CORNERS = [
  { id: 'hayfever', x: 1335, z: -552, text: 'HAY FEVER\nbless you. now brake.' },
  { id: 'berm', x: 1378, z: -598, text: 'THE BERM\nit keeps a tally' },
  { id: 'gravelhat', x: 1350, z: -725, text: 'GRAVEL HAT\nyours is on its way off' },
  { id: 'mudguarddip', x: 1228, z: -705, text: 'MUDGUARD DIP\n(you will need one)' },
  { id: 'cowpat', x: 1075, z: -762, text: 'COWPAT CORNER\nwatch your step. all of it.' },
  { id: 'lastorders', x: 1050, z: -575, text: 'LAST ORDERS\nlast chance to lose' },
] as const;

/** Hand-painted board text for each jump, by track jump id. */
const JUMP_TEXT: Record<string, string> = {
  claryhump: "CLARY'S HUMP\nshe built it, you jump it",
  teaseltable: "TEASEL'S TABLE\nhe says it is flat",
};

/** Weathered paint for the hand-painted boards (the board's frame shows round the plate). */
const WEATHERED = [0x8f9a6a, 0xb5654a, 0x6f8fa0, 0xc9a24a, 0x8a7aa0, 0x9c8f6a];

/** Where a corner's apex is on the lap (lap distance). */
function cornerS(c: { x: number; z: number }): number {
  const l = T.locate(c.x, c.z, 40);
  return l ? l.s : 0;
}

/** Where the board before a jump stands (lap distance): a few metres before the ramp starts. */
const jumpBoardS = (j: { s: number; up: number }): number => j.s - j.up - 16;

type BreakKind = 'tyre' | 'board' | 'marshal';
/** A 6-10 m run of a bale row given over to something that is not a bale. */
interface Break { side: 1 | -1; s: number; len: number; kind: BreakKind; n: number }

/** Where the bale rows break (every ~50 m): the kind cycles tyre wall, sponsor board, tyre wall, marshal post. */
function planBreaks(): Break[] {
  const out: Break[] = [];
  const berm = T.locate(1378, -598, 40);
  const bs = berm ? berm.s : 276;
  const keep: { side: 0 | 1 | -1; from: number; to: number }[] = [
    { side: 0, from: PIT_GAP.from - 16, to: PIT_GAP.to + 16 },
    { side: -1, from: 30, to: 135 },
    { side: 1, from: bs - 14, to: bs + 24 },
  ];
  for (const w of [40, 568, 1022]) keep.push({ side: 1, from: w - 14, to: w + 14 });
  for (const c of CORNERS) { const s = cornerS(c); keep.push({ side: 0, from: s - 15, to: s + 15 }); }
  for (const j of D.jumps) keep.push({ side: 0, from: j.s - j.up - 45, to: j.s + j.down + 22 });
  const kinds: BreakKind[] = ['tyre', 'board', 'tyre', 'marshal'];
  const wobble = [0, 6, -4, 9, -7, 3, -2, 8, -5, 4];
  for (const side of [1, -1] as const) {
    let n = 0;
    for (let s = 62 + (side < 0 ? 26 : 0); s < LENGTH - 24; s += 50 + wobble[n % wobble.length]) {
      const kind = kinds[(n + (side < 0 ? 2 : 0)) % kinds.length];
      n++;
      const len = kind === 'board' ? 6.6 : 8;
      if (keep.some((k) => (k.side === 0 || k.side === side) && s + len / 2 > k.from && s - len / 2 < k.to)) continue;
      const f = T.frame(s, side * OFF);
      // The outside of the start straight is the grandstands' strip: nothing breaks there.
      if (side === 1 && f.z > -545 && f.x > 1085 && f.x < 1290) continue;
      const ends = [-len / 2, 0, len / 2];
      const reach = kind === 'marshal' ? 3.2 : 0;
      if (!ends.every((t) => clearSide(s + t, OFF + reach, side))) continue;
      out.push({ side, s, len, kind, n });
    }
  }
  return out;
}

function barrierProps(breaks: readonly Break[]): PlanProp[] {
  const out: PlanProp[] = [];
  const cell = 4;
  const grid = new Map<string, [number, number][]>();
  const free = (x: number, z: number, d: number): boolean => {
    const ci = Math.floor(x / cell), cj = Math.floor(z / cell);
    for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) {
      for (const [px, pz] of grid.get(`${i},${j}`) ?? []) if (Math.hypot(px - x, pz - z) < d) return false;
    }
    return true;
  };
  const claim = (x: number, z: number): void => {
    const key = `${Math.floor(x / cell)},${Math.floor(z / cell)}`;
    grid.set(key, [...(grid.get(key) ?? []), [x, z]]);
  };
  // A break replaces the bales along its run, and keeps the tyre stacks off it.
  for (const b of breaks) {
    for (const t of [-b.len / 2, 0, b.len / 2]) {
      const f = T.frame(b.s + t, b.side * (b.kind === 'marshal' ? OFF + 1.4 : OFF));
      claim(f.x, f.z);
    }
  }
  const broken = (side: 1 | -1, s: number): boolean => breaks.some((b) => b.side === side && Math.abs(s - b.s) <= b.len / 2);
  const row = (lat: number, gap: boolean): void => {
    let lx = NaN, lz = NaN;
    for (let s = 0; s < LENGTH; s += 0.5) {
      if (gap && inPitGap(s)) { lx = NaN; continue; }
      if (broken(lat > 0 ? 1 : -1, s)) continue;
      const f = T.frame(s, lat);
      if (!inSite('dirt-track', f.x, f.z, -1.5)) continue;
      if (Number.isFinite(lx) && Math.hypot(f.x - lx, f.z - lz) < BALE_GAP) continue;
      if (!free(f.x, f.z, BALE_GAP * 0.8) || onOtherRoad(f.x, f.z)) continue;
      lx = f.x; lz = f.z;
      claim(f.x, f.z);
      out.push({
        id: 'hay-bale', x: f.x, z: f.z, yaw: T.sampleAt(s).yaw - Math.PI / 2, scale: BALE_SCALE,
        solid: { r: 0.8, h: 1 },
      });
    }
  };
  row(OFF, true);
  row(-OFF, false);
  // Tyre stacks outside the bales on the outside of each banked corner, red and white like a kerb.
  let lx = NaN, lz = NaN;
  for (let s = 0; s < LENGTH; s += 0.5) {
    if (T.sampleAt(s).bank < STACK_BANK || inPitGap(s, 8)) { lx = NaN; continue; }
    const f = T.frame(s, STACK_LAT);
    if (!inSite('dirt-track', f.x, f.z, -2.5)) continue;
    if (Number.isFinite(lx) && Math.hypot(f.x - lx, f.z - lz) < STACK_GAP) continue;
    if (!free(f.x, f.z, STACK_GAP * 0.7) || onOtherRoad(f.x, f.z)) continue;
    lx = f.x; lz = f.z;
    claim(f.x, f.z);
    out.push({
      id: 'speedway-tyre-stack', x: f.x, z: f.z, yaw: 0, scale: STACK_SCALE,
      tint: Math.floor(s / 9) % 2 === 0 ? 0xd8342c : 0xf4f4f4,
      solid: { r: 0.8, h: 1.2 },
    });
  }
  return out;
}

const SPONSOR = [0xffd21f, 0xff7a00, 0x2f6b2a, 0xd8342c, 0x2f7fd1];

/** A prefab's long axis (local x) along world direction `yaw`: three.js rotation.y for a piece lying along the track. */
const alongYaw = (trackYaw: number): number => trackYaw - Math.PI / 2;

/** Rotate a local offset by a prefab's yaw (three.js rotation.y) into world metres. */
function toWorld(px: number, pz: number, yaw: number, x: number, z: number): [number, number] {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  return [px + x * c + z * s, pz - x * s + z * c];
}

/** Boxes (axis-aligned, as colliders must be) strung along a rotated rectangle: len along its local x, wid across. */
function rotBoxes(x: number, z: number, yaw: number, len: number, wid: number, h: number): PlanCollider[] {
  const n = Math.max(1, Math.ceil(len / wid));
  const step = len / n;
  const half = Math.max(wid, step) / 2;
  const out: PlanCollider[] = [];
  for (let i = 0; i < n; i++) {
    const [wx, wz] = toWorld(x, z, yaw, -len / 2 + step * (i + 0.5), 0);
    out.push({ x: wx, z: wz, hw: half, hd: half, h });
  }
  return out;
}

/** Boxes along the track at `lat` from lap distance s - len/2 to s + len/2. */
function stripBoxes(s: number, lat: number, len: number, wid: number, h: number): PlanCollider[] {
  const n = Math.max(1, Math.ceil(len / wid));
  const step = len / n;
  const out: PlanCollider[] = [];
  for (let i = 0; i < n; i++) {
    const f = T.frame(s - len / 2 + step * (i + 0.5), lat);
    out.push({ x: f.x, z: f.z, hw: Math.max(wid, step) / 2, hd: Math.max(wid, step) / 2, h });
  }
  return out;
}

/** The Impound's rectangle (placed by rutbottom/index.ts): kept free of every prop and collider. */
export const IMPOUND_RECT = { minX: 1010, maxX: 1032, minZ: -616, maxZ: -600 } as const;

/** The Carburettors' summer camp: the infield, well clear of every part of the road. */
export const CAMP = { x: 1300, z: -640 } as const;

export function buildBowlPlan(): BowlPlan {
  const breaks = planBreaks();
  const barriers = barrierProps(breaks);
  const props: PlanProp[] = [];
  const signs: PlanSign[] = [];
  const vignettes: Vignette[] = [];
  const colliders: PlanCollider[] = [];
  const stands: PlanStand[] = [];

  // A sponsor board (speedway-banner prefab, 6 x 2 m at scale 1) with its text plate on the face (+z) of the board.
  let brand = 0;
  const board = (text: string, x: number, z: number, yaw: number, scale: number, tint = SPONSOR[brand++ % SPONSOR.length]): void => {
    props.push({ id: 'speedway-banner', x, z, yaw, scale, tint, trim: 0x1d1d1d });
    // The trim stands 0.22 m proud of the centre: the plate hangs just beyond it.
    const d = 0.22 * scale;
    signs.push({
      kind: 'banner', text, x: x + Math.sin(yaw) * d, z: z + Math.cos(yaw) * d, yaw,
      y: 1.6 * scale, w: 5.6 * scale, h: 1.6 * scale,
    });
  };
  /** A small chalkboard (the kit's menu sign) on the ground. */
  const chalk = (text: string, x: number, z: number, yaw: number): void => {
    signs.push({ kind: 'menu', text, x, z, yaw });
  };

  /** A hand-painted garden-sign board (1.9 x 1.0 m at scale 1) with its text on both faces. */
  let paint = 0;
  const painted = (text: string, x: number, z: number, yaw: number, scale: number): void => {
    props.push({ id: 'garden-sign', x, z, yaw, scale, tint: WEATHERED[paint++ % WEATHERED.length] });
    const d = 0.02 * scale;
    for (const face of [0, Math.PI]) {
      const fy = yaw + face;
      signs.push({
        kind: 'banner', text, x: x + Math.sin(fy) * d, z: z + Math.cos(fy) * d, yaw: fy,
        y: 1.4 * scale, w: 1.6 * scale, h: 0.78 * scale,
      });
    }
  };
  /** A tyre wall (3.9 m long, 0.7 m deep) lying along the track at lap distance s and `lat`; band colours alternate. */
  let band = 0;
  const tyreWall = (s: number, lat: number): void => {
    const f = T.frame(s, lat);
    const yaw = alongYaw(T.sampleAt(s).yaw);
    barriers.push({ id: 'tyre-wall', x: f.x, z: f.z, yaw, trim: band++ % 2 === 0 ? 0xd8342c : 0xf4f4f0 });
    colliders.push(...rotBoxes(f.x, f.z, yaw, 3.9, 1.3, 1.2));
  };

  // ---- Breaks in the bale rows: tyre walls, sponsor boards, marshal posts (G5#31) ---------------------------------------------
  const BREAK_BOARDS: [string, number][] = [
    ['MUDGUARD MUD\nAs seen on you.', 0xffd21f],
    ["TEASEL'S TYRES\nRound. Mostly.", 0xd8342c],
    ["LUGNUT LULU'S ENGINES\nIt runs. We have not asked.", 0xff7a00],
    ["CLARY'S TEA\nHot. For eleven years.", 0x2f6b2a],
    ['KNOBBLY TYRES\nGrip: aspirational.', 0x2f7fd1],
    ['THE HOA\nSees you. Fines you.', 0x8a8f95],
    ["DOLLY'S MUD PIES\nWarm. Brown. Honest.", 0xf4a6c0],
  ];
  let boardN = 0;
  for (const b of breaks) {
    const lat = b.side * OFF;
    if (b.kind === 'board') {
      const [text, tint] = BREAK_BOARDS[boardN++ % BREAK_BOARDS.length];
      const t = trackside(b.s, lat);
      board(text, t.x, t.z, t.yaw, 0.9, tint);
      colliders.push(...stripBoxes(b.s, lat, 5.6, 1.2, 1.4));
      continue;
    }
    tyreWall(b.s - 1.95, lat);
    tyreWall(b.s + 1.95, lat);
    if (b.kind === 'marshal') {
      const m = trackside(b.s, b.side * (OFF + 3));
      barriers.push({ id: 'marshal-post', x: m.x, z: m.z, yaw: m.yaw });
      colliders.push({ x: m.x, z: m.z, hw: 0.85, hd: 0.85, h: 3.5 });
    }
  }

  // ---- The corners' boards (G5#32) and the jumps' lips and boards (G5#30) -------------------------------------------------------
  for (const c of CORNERS) {
    const s = cornerS(c);
    const side = pickSide(s, OFF + 4.5);
    const p = trackside(s, side * (OFF + 4.5));
    painted(c.text, p.x, p.z, p.yaw, 1.8);
    if (c.id === 'cowpat') {
      // A few cow pats on the run-off at the apex, off the racing line (the apex side is the infield).
      const ps = pickSide(s, 7.6, -1);
      for (const [ds, lat, r] of [[-7, 7.6, 0.4], [-0.5, 8.3, 2.1], [5, 7.4, 4.0]] as const) {
        const f = T.frame(s + ds, ps * lat);
        props.push({ id: 'cow-pat', x: f.x, z: f.z, yaw: r, scale: 1.3, y: 0.03 });
      }
    }
  }
  for (const j of D.jumps) {
    for (const side of [1, -1] as const) tyreWall(j.s, side * (D.width / 2 + 1.8));
    const bs0 = jumpBoardS(j);
    const side = pickSide(bs0, OFF + 4.5);
    const p = trackside(bs0, side * (OFF + 4.5));
    painted(JUMP_TEXT[j.id] ?? `${j.name.toUpperCase()}\nmind the lip`, p.x, p.z, p.yaw, 1.8);
  }

  // ---- The starter's tower and Clary's trestle ----------------------------------------------------------------------
  props.push({ id: 'rutbottom-starter-tower', x: STARTER_TOWER.x, z: STARTER_TOWER.z, yaw: STARTER_TOWER.yaw });
  // Four legs and braces: one block (the ladder at the back, on the south side, stays outside it).
  colliders.push({ x: STARTER_TOWER.x, z: STARTER_TOWER.z, hw: 1.35, hd: 1.35, h: 6.1 });
  props.push({ id: 'table', x: 1109.5, z: -523.5, yaw: 0, scale: 1.6, solid: { w: 1.9, d: 1.1, h: 0.95 } });
  props.push({ id: 'honeydew-flask', x: 1109.9, z: -523.5, yaw: 0.6, scale: 1.5, y: 0.97 });
  props.push({ id: 'crate', x: 1112.6, z: -522.6, yaw: 0.3, scale: 1.4, solid: { w: 0.85, d: 0.85, h: 0.85 } });
  chalk('3', 1108.5, -525.4, Math.PI);
  chalk('2', 1109.7, -525.6, Math.PI);
  chalk('GO ON THEN', 1110.9, -525.4, Math.PI);
  vignettes.push({
    id: 'trestle', name: "Clary's trestle", x: 1110, z: -524,
    story: 'Clary counts the start down off hand-lettered cards (3, 2, GO ON THEN) stood up on the trestle, with a flask of tea she has not let go cold in eleven years, because she never leaves the table.',
  });

  // ---- The grandstands (Sneaker Stands, facing the track on the south strip) ----------------------------------------------
  const standScale = 0.65;
  // The stand's front (local z 11) sits on the strip's north edge; its body runs south to the strip's far edge.
  const standZ = GRANDSTAND.minZ + 11 * standScale - 0.1;
  for (const x of [1195, 1235]) stands.push({ id: 'speedway-sneaker-stand', x, z: standZ, yaw: Math.PI, scale: standScale });
  // The mud-pie stall between the stands.
  props.push({ id: 'table', x: 1215, z: -527, yaw: Math.PI, scale: 1.8, solid: { w: 2.2, d: 1.3, h: 1.1 } });
  props.push({ id: 'crate', x: 1217.5, z: -525.5, yaw: 0.4, scale: 1.5, solid: { w: 0.9, d: 0.9, h: 0.9 } });
  props.push({ id: 'barrel', x: 1212.5, z: -525.2, yaw: 0, scale: 1.6, solid: { r: 0.5, h: 1.3 } });
  // Umbrellas left standing against the front of the stands.
  for (const [x, z, r] of [[1190, -531.6, 1.1], [1193.4, -531.7, -0.9], [1233, -531.6, 1.0], [1237, -531.8, -1.2]] as const) {
    props.push({ id: 'umbrella-hat', x, z, yaw: 0, rot: [0, 0.4, r], scale: 2, y: 0.35 });
  }
  vignettes.push({
    id: 'umbrellas', name: 'Umbrellas on the rail', x: 1213, z: -531.7,
    story: 'Four muddy umbrellas stand against the grandstands, left by spectators who came to stay dry, were told by Dolly the ticket included mud, and gave up before the first heat.',
  });

  // ---- The Berm ------------------------------------------------------------------------------------------------------------
  const berm = T.locate(1378, -598);
  const bs = berm ? berm.s : 276;
  {
    const bk = trackside(bs - 6, 7.8);
    props.push({ id: 'dirt-mower-bike', x: bk.x, z: bk.z, yaw: 0, rot: [1.05, 0, 0.18], scale: 1.6, y: 0.2, tint: 0x3f8f3a });
    const tl = trackside(bs - 2, 7.6);
    chalk('THE BERM REMEMBERS\nIIII IIII II', tl.x, tl.z, tl.yaw);
    vignettes.push({
      id: 'berm', name: 'Nose-first in the Berm', x: bk.x, z: bk.z,
      story: 'A Knobbly sits nose-first in the Berm where it met the bank, a chalk tally of everyone the Berm has remembered propped beside it, and the tally is still short.',
    });
    const b = trackside(bs + 9, OFF + 4.8);
    board('THE BERM\nREMEMBERS', b.x, b.z, b.yaw, 0.7, 0xd8342c);
  }

  // ---- Signs along the lap ----------------------------------------------------------------------------------------------------
  // Whoops: a board before each rough section, on the outside.
  for (const s of [40, 568, 1022]) {
    const w = trackside(s, OFF + 2.6);
    board('WHOOPS\n(not an apology)', w.x, w.z, w.yaw, 0.55, 0xffd21f);
  }
  // Facing the grandstands from the infield: the ticket and the sponsors.
  for (const [s, text, tint] of [
    [50, 'Spectators WILL get muddy.\nThat is the ticket.', 0xffd21f],
    [82, 'RAZOR-BACK\nMud not included.', 0xff7a00],
    [114, 'DANDELION FIZZ\nRefreshing. Mostly.', 0x2f7fd1],
  ] as const) {
    const b = trackside(s, -(OFF + 2.6));
    board(text, b.x, b.z, b.yaw, 0.6, tint);
  }

  // ---- The gate and the pits ----------------------------------------------------------------------------------------------------
  // The timber gate frame stands across the lane 6 m inside the gate, its board lettered on both faces (the lane runs east;
  // the front faces the road to the west). The two posts are solid, the lane between them stays open.
  {
    const gx = BOWL_GATE.x + 6, gz = BOWL_GATE.z - 0.75, gy = -Math.PI / 2;
    props.push({ id: 'rutbottom-gate-frame', x: gx, z: gz, yaw: gy });
    for (const dz of [-3.6, 3.6]) {
      const [px, pz] = toWorld(gx, gz, gy, dz, 0);
      colliders.push({ x: px, z: pz, hw: 0.42, hd: 0.42, h: 4.5 });
    }
    for (const face of [0, Math.PI]) {
      const fy = gy + face;
      signs.push({
        kind: 'banner', text: 'RUTBOTTOM DIRT BOWL\nest. the year it rained',
        x: gx + Math.sin(fy) * 0.04, z: gz + Math.cos(fy) * 0.04, yaw: fy, y: 3.65, w: 6.0, h: 1.05,
      });
    }
    // The ticket barrel and its stool, just inside the south post.
    props.push({ id: 'ticket-barrel', x: gx + 1.4, z: gz + 5.2, yaw: gy - 0.5, scale: 1.3, solid: { r: 0.6, h: 1.9 } });
    props.push({ id: 'stool', x: gx - 0.9, z: gz + 6.0, yaw: 0.6, scale: 1.4 });
  }
  signs.push({ kind: 'poster', text: 'Saturday: Heats.\nSunday: hosing down.', x: 1010, z: -661, yaw: -Math.PI / 2 });
  chalk('Pits: Knobblies only.\nMowers by apology.', 1010, -643, -Math.PI / 2);

  // The lane: gate to pit gap, a draped dirt ribbon (no collider).
  const gapMid = T.frame((PIT_GAP.from + PIT_GAP.to) / 2, OFF);
  const lane: [number, number][] = [];
  {
    const via: [number, number][] = [[BOWL_GATE.x, BOWL_GATE.z], [1016, -652], [1034, -642], [1042, -626], [gapMid.x, gapMid.z]];
    for (let i = 0; i + 1 < via.length; i++) {
      const [ax, az] = via[i], [bx, bz] = via[i + 1];
      const n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / 2));
      for (let k = 0; k < n; k++) lane.push([ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n]);
    }
    lane.push(via[via.length - 1]);
  }

  // The garage and the bench on the north side of the lane.
  props.push({ id: 'speedway-pit-garage', x: 1012, z: -694, yaw: Math.PI / 2, scale: 0.75, tint: 0xff7a00 });
  colliders.push({ x: 1010.9, z: -694, hw: 1.2, hd: 2.3, h: 3.2 });
  props.push({ id: 'workbench', x: 1021, z: -684, yaw: Math.PI, scale: 1.6, solid: { w: 2.9, d: 1.3, h: 1.4 } });
  props.push({ id: 'dirt-mower-bike', x: 1023, z: -697, yaw: 2.4, scale: 1.6, tint: 0xff7a00 });
  props.push({ id: 'tyre-pile', x: 1008, z: -680, yaw: 0.3, scale: 1.2, solid: { r: 0.95, h: 1.2 } });
  props.push({ id: 'tyre-pile', x: 1008.5, z: -677, yaw: 0.9, scale: 1.2, y: 1.15 });
  // The bike wash: a plain tin bucket (not Pay 'n' Glaze's pink one), a rain barrel with a hose reel, and the boots.
  props.push({ id: 'tin-pail', x: 1031, z: -688, yaw: 0, scale: 4.5, solid: { r: 0.6, h: 1.0 } });
  props.push({ id: 'barrel', x: 1034, z: -686, yaw: 0, scale: 1.6, solid: { r: 0.5, h: 1.3 } });
  props.push({ id: 'hose-reel', x: 1034.2, z: -683.6, yaw: Math.PI, scale: 0.8, y: -0.5 });
  chalk('BIKE WASH\nthe bucket is the wash', 1031.5, -684.2, 0);
  const muddy = [[1026, -692, 0.2], [1027.2, -691.6, 0.9], [1028.3, -692.3, 2.4], [1029.2, -691.7, -0.5]] as const;
  for (const [x, z, y] of muddy) props.push({ id: 'court-boots', x, z, yaw: y, scale: 2, tint: 0x5b4228, rot: [0, y, 0] });
  props.push({ id: 'court-boots', x: 1032.2, z: -692.2, yaw: 0, scale: 2, tint: 0xf4f4f4 });
  chalk('Clean boots. Not ours.\nExplain yourself.', 1030, -694.5, Math.PI);
  vignettes.push({
    id: 'boots', name: 'Boots at the bike wash', x: 1029, z: -692,
    story: 'Four pairs of mud-caked boots stand outside the bike wash, and one pair so clean that the note beside it asks the owner to explain themselves.',
  });

  // The south side: spare tyres, Teasel's bike, his practice cones.
  // (x 1010..1032, z -616..-600 is the Impound's: the spare tyres stand west of it, the cones south of it.)
  props.push({ id: 'tyre-pile', x: 1005.4, z: -620, yaw: 0.2, scale: 1.2, solid: { r: 0.95, h: 1.2 } });
  props.push({ id: 'tyre-pile', x: 1006.2, z: -616.4, yaw: 1.2, scale: 1.2, solid: { r: 0.95, h: 1.2 } });
  props.push({ id: 'tyre-pile', x: 1005.6, z: -612.6, yaw: 0.6, scale: 1.2, solid: { r: 0.95, h: 1.2 } });
  props.push({ id: 'dirt-mower-bike', x: TEASEL_SPOT.x + 4.5, z: TEASEL_SPOT.z + 3, yaw: -1.2, scale: 1.6 });
  const cones = [[1015, -594], [1017.5, -594.8], [1020, -595.4], [1022.6, -596], [1025.2, -596.5], [1027.8, -597.2]] as const;
  cones.forEach(([x, z], i) => props.push({ id: 'site-cone', x, z, yaw: 0, scale: 1.6, rot: [0, 0.3 * i, Math.PI / 2], y: 0.5 }));
  props.push({ id: 'hay-bale', x: 1031, z: -595, yaw: 0.3, scale: BALE_SCALE, solid: { r: 0.8, h: 1 } });
  props.push({ id: 'site-cone', x: 1031, z: -595, yaw: 0, scale: 1.6, y: 1 });
  vignettes.push({
    id: 'cones', name: "Teasel's practice cones", x: 1021, z: -595.5,
    story: "Six of Two-Ton Teasel's practice cones lie knocked over in a line, and a seventh stands calmly on top of a hay bale, where he claims it has always been.",
  });

  // ---- The Carburettors' summer camp, deep in the infield (G5#34) -------------------------------------------------------------
  {
    const { x: cx, z: cz } = CAMP;
    const at = (dx: number, dz: number): [number, number] => [cx + dx, cz + dz];
    const van = (id: string, dx: number, dz: number, yaw: number, scale: number, len: number, wid: number, h: number, tint?: number): void => {
      const [x, z] = at(dx, dz);
      props.push({ id, x, z, yaw, scale, tint });
      colliders.push(...rotBoxes(x, z, yaw, len * scale, wid * scale, h * scale));
    };
    van('caravan', -10, -1, 0.5, 1.2, 4.6, 2.2, 2.4, 0xff7a00);
    van('caravan', 9, -4, -2.6, 1.2, 4.6, 2.2, 2.4, 0x2f6b2a);
    van('trailer-home', -1, -12.5, 0.12, 0.75, 9.6, 2.8, 3.0, 0xd8d0b0);
    // The tent nobody owns up to, a washing line strung between the near caravan and the trailer, bunting over the fire.
    const [tx, tz] = at(8.5, 9);
    props.push({ id: 'hunter-tent', x: tx, z: tz, yaw: 3.5, scale: 1.5, solid: { r: 1.5, h: 1.6 } });
    const [wx, wz] = at(-9.5, -9);
    props.push({ id: 'euro-washing-line', x: wx, z: wz, yaw: 0.35, scale: 1.7 });
    const [bx, bz] = at(0.5, 5.5);
    props.push({ id: 'bunting-span', x: bx, z: bz, yaw: 0.1, scale: 0.55, tint: 0xff7a00 });
    // The fire ring and the logs round it.
    const [fx, fz] = at(0, 0);
    props.push({ id: 'campfire', x: fx, z: fz, yaw: 0, scale: 1.6, solid: { r: 1, h: 0.4 } });
    for (const a of [0.3, 2.5, 4.4]) {
      const lx = fx + Math.sin(a) * 3.1, lz = fz + Math.cos(a) * 3.1;
      props.push({ id: 'log-bench', x: lx, z: lz, yaw: a + Math.PI / 2, scale: 1.4 });
    }
    vignettes.push({
      id: 'camp', name: "The Carburettors' summer home", x: fx, z: fz,
      story: "The Carburettors' summer home: two caravans, a trailer and a tent no one will claim, drawn up round a fire, with a washing line that has not seen a wash since the first heat, because every Carburettor who ever went home for the winter came back for the mud.",
    });
  }

  // ---- Residents ---------------------------------------------------------------------------------------------------------------
  const residents: AmbientGnomeDef[] = [
    {
      id: 'rutbottom-clary', name: 'Clary Mudguard', x: CLARY_SPOT.x, z: CLARY_SPOT.z, yaw: Math.PI, idle: 'cross-arms',
      look: {
        hat: 0x232323, shirt: 0x8b7d62, pants: 0x6e6048, skin: 0xf1c27d, boots: 0x4a3a28, beard: null,
        hair: { color: 0xd2b48c, style: 'pigtails' }, freckles: true,
      },
      bubble: 'Three. Two. Go on, then.',
    },
    {
      id: 'rutbottom-mechanic', name: 'Gasket Pell', x: 1020, z: -692, yaw: 0.9, idle: 'saw',
      look: { hat: 0x1d1d1d, shirt: 0x2f2f33, pants: 0x3a3a3a, beard: 0x7a7a7a, glasses: true },
      bubble: 'It is not leaking. It is sweating. Knobblies sweat.',
    },
    {
      // Two-Ton Teasel waits by his bike in the pits (the Rutbottom Heats giver stands here: TEASEL_SPOT).
      id: 'rutbottom-teasel', name: 'Two-Ton Teasel', x: 1024, z: -630, yaw: Math.PI / 2, idle: 'cross-arms',
      look: { hat: 0xff6a00, shirt: 0x3a3a3a, beard: 0x2a2a2a },
      bubble: 'Clary has never let me win a start. Today she has no say.',
    },
    {
      id: 'rutbottom-pies', name: 'Dolly Dollop', x: 1214, z: -524.4, yaw: Math.PI, idle: 'idle-jaunty',
      look: { hat: 0xf4a6c0, shirt: 0xf4f4f8, pants: 0x6b4a2e, beard: null, freckles: true },
      bubble: 'Mud pies! Warm, brown and exactly what you think!',
    },
    {
      id: 'rutbottom-spectator', name: 'Wet Wilf', x: 1207.5, z: -528.5, yaw: Math.PI, idle: 'look-around',
      look: { hat: 0xd8d8a0, shirt: 0x6b6b4a, pants: 0x3b2d1d, beard: 0x8a6a48 },
      bubble: 'I have been here since the rain. I am told that was the first lap.',
    },
  ];

  void PITS;
  return { barriers, props, signs, vignettes, residents, colliders, stands, lane };
}
