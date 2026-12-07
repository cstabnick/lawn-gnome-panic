// Wader's Rest's static scenery (E17 issue B4): the Standing Lady on her mound, the big tent's shell, the ring of
// tents, the ritual circle, banners, the grey washing, the rota board, reeds, vignettes and signs.
// Everything placed by planWadersRest() goes in one static batch ('waders-rest'); signs live in 'waders-rest-signs'
// and the flat ground marks (worn earth, footprints, the tea puddle) in 'waders-rest-ground'.
import * as THREE from 'three';
import { LAYER, flatLayer } from '@lawn/depth';
import { buildPrefab, getPrefab } from '@lawn/prefabs';
import { buildStaticCells } from '../../engine/cull';
import { buildGrassField, type GrassClump } from '../../unmown/tallGrass';
import { prefabBox, textPlate } from '../../homes/pieces';
import { placeRoundBox } from '../../vehicle/collide';
import { rectColliders } from '../../worldBuild/solidProps';
import { heightAt } from '../../terrain/terrain';
import type { Box } from '../../types';
import { questDone } from '../../campus/questFlags';
import { WADERS_REST } from '../config';

const N = Math.PI, E = Math.PI / 2, W = -Math.PI / 2;
const WOOD = 0x8a6a42;
const PAPER = 0xf2e8c8;
const { site, centre, lady, circle, bigTent, gate, tentRing, washingLine, teaUrn, rotaBoard, tuesdayBench, saxifrage } =
  WADERS_REST;

/** One static placement (absolute y). Matches StaticPrefabPlacement in cull.ts. */
export interface WadersPlacement { id: string; x: number; y: number; z: number; yaw: number; tint?: number; scale?: number }

const dist = (ax: number, az: number, bx: number, bz: number): number => Math.hypot(ax - bx, az - bz);
/** Distance from (px, pz) to the segment a..b. */
// local on purpose: no zero-length guard (a zero-length segment gives NaN here, 0 in the shared distToSeg)
function segDist(px: number, pz: number, ax: number, az: number, bx: number, bz: number): number {
  const dx = bx - ax, dz = bz - az;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(px - (ax + t * dx), pz - (az + t * dz));
}
/** Deterministic scatter in 0..1 (the same every load). */
const hash = (i: number, k: number): number => {
  const s = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
  return s - Math.floor(s);
};
/** The yaw that faces from (x0, z0) toward (x1, z1): facing vector is (sin yaw, cos yaw). */
const yawTo = (x0: number, z0: number, x1: number, z1: number): number => Math.atan2(x1 - x0, z1 - z0);

const rotaYaw = yawTo(rotaBoard.x, rotaBoard.z, circle.x, circle.z);
const benchYaw = yawTo(tuesdayBench.x, tuesdayBench.z, circle.x, circle.z);
const urnYaw = yawTo(teaUrn.x, teaUrn.z, circle.x, circle.z);
const trailYaw = yawTo(circle.x, circle.z, teaUrn.x, teaUrn.z);

/** Prefab ids whose footprint is a solid collider. */
const SOLID_IDS: ReadonlySet<string> = new Set([
  'flock-tent', 'grey-washing-line', 'reed-tea-urn', 'rota-board', 'tuesday-bench', 'flock-reed-fence', 'flock-gate-bell',
]);

/** The shallow pools in the reed margin (A is in view of the gate). */
const POOLS: readonly { x: number; z: number; rx: number; rz: number; yaw: number }[] = [
  { x: -1058, z: -622, rx: 5.5, rz: 3.6, yaw: 0.4 },
  { x: -1192, z: -587, rx: 5, rz: 3.4, yaw: -0.5 },
  { x: -1072, z: -703, rx: 4.6, rz: 3.2, yaw: 0.9 },
];
/** The gate lane: fence rows run west from the gate at this offset either side of the track. */
const LANE_OFF = 2.6;
/** The south row stands further out: the lane widens there into a pull-in for carts (and m25's van at (-1054, -636)). */
const LANE_OFF_S = 6.2;
const FENCE_PANELS = 6;
const FENCE_X0 = gate.x - 2.5;
/** The bell post stands at the east end of the north fence row (in place of its first panel). */
const BELL = { x: FENCE_X0, z: gate.z - LANE_OFF };

/** Where reed clumps must not go: set pieces, the gate lane and its fences, the pools. */
const reedBlocked = (x: number, z: number): boolean =>
  dist(x, z, circle.x, circle.z) < 10 || dist(x, z, lady.x, lady.z) < 10 || dist(x, z, bigTent.x, bigTent.z) < 10 ||
  (x > -1100 && z > gate.z - LANE_OFF - 0.8 && z < gate.z + LANE_OFF_S + 0.8) ||
  dist(x, z, gate.x, gate.z - 2.5) < 1.4 || dist(x, z, gate.x, gate.z + 2.5) < 1.4 ||
  POOLS.some((p) => {
    const dx = x - p.x, dz = z - p.z, c = Math.cos(p.yaw), s = Math.sin(p.yaw);
    const u = (dx * c + dz * s) / (p.rx + 1), v = (-dx * s + dz * c) / (p.rz + 1);
    return u * u + v * v < 1;
  });

/** The pale gravel path's centre line z at world x (straight from the gate, easing to the circle's east edge). */
const pathZ = (x: number): number => {
  const t = Math.max(0, Math.min(1, (gate.x - x) / (gate.x - (circle.x + circle.r + 1))));
  return gate.z + (circle.z - gate.z) * 0.6 * t * t * (3 - 2 * t);
};

/** Where a ring tent must not go. */
const ringBlocked = (x: number, z: number): boolean =>
  segDist(x, z, centre.x, centre.z, gate.x, gate.z) < 8 ||
  [washingLine, teaUrn, rotaBoard, tuesdayBench].some((p) => dist(x, z, p.x, p.z) < 8) ||
  dist(x, z, bigTent.x, bigTent.z) < 14 || dist(x, z, lady.x, lady.z) < 12;

/**
 * Every static placement of Wader's Rest, pure (no scene). Ids that the catalogue lacks are kept here and skipped by
 * buildStaticCells. Positions stay inside WADERS_REST.site.
 */
export function planWadersRest(): WadersPlacement[] {
  const out: WadersPlacement[] = [];
  const put = (id: string, x: number, z: number, yaw: number, lift = 0, tint?: number, scale?: number): void => {
    const p: WadersPlacement = { id, x, y: heightAt(x, z) + lift, z, yaw };
    if (tint !== undefined) p.tint = tint;
    if (scale !== undefined) p.scale = scale;
    out.push(p);
  };

  // The Lady on her sand mound (she sits on the mound's top, ~0.9 m up).
  put('sand-mound', lady.x, lady.z, 0);
  put('standing-lady', lady.x, lady.z, lady.yaw, 0.9);

  // The big tent, door toward the circle and the Lady.
  put('flock-big-tent', bigTent.x, bigTent.z, N);

  // The ritual circle: twelve one-leg stones, facing the centre.
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2;
    const x = circle.x + circle.r * Math.cos(a), z = circle.z + circle.r * Math.sin(a);
    put('one-leg-stone', x, z, yawTo(x, z, circle.x, circle.z));
  }

  // The ring of small tents round the centre; each faces the centre, skipping the blocked spots.
  for (let k = 0; k < tentRing.count; k++) {
    const a = (k / tentRing.count) * Math.PI * 2;
    const x = centre.x + tentRing.r * Math.cos(a), z = centre.z + tentRing.r * Math.sin(a);
    if (ringBlocked(x, z)) continue;
    put('flock-tent', x, z, yawTo(x, z, centre.x, centre.z));
  }

  put('grey-washing-line', washingLine.x, washingLine.z, 0);
  // One pink sock (a pink-tinted towel; there is no sock prefab) pegged apart from the grey washing.
  put('caddie-towel', washingLine.x + 2.2, washingLine.z, 0, 1.85, 0xf08ab0);
  put('reed-tea-urn', teaUrn.x, teaUrn.z, urnYaw);
  put('rota-board', rotaBoard.x, rotaBoard.z, rotaYaw);
  put('tuesday-bench', tuesdayBench.x, tuesdayBench.z, benchYaw);

  // Four banners on the diagonals at radius 14 (skipping any that would stand in Mother Saxifrage's spot).
  for (const [dx, dz] of [[-9.9, -9.9], [9.9, -9.9], [-9.9, 9.9], [9.9, 9.9]] as const) {
    const x = circle.x + dx, z = circle.z + dz;
    if (dist(x, z, saxifrage.x, saxifrage.z) < 3) continue;
    put('flock-banner', x, z, 0);
  }

  // The gate: two banner posts either side of the track.
  put('flock-banner', gate.x, gate.z - 2.5, 0);
  put('flock-banner', gate.x, gate.z + 2.5, 0);

  // A tipped-over cup of reed tea beside the stool (the stool itself is built separately, on its side).
  put('reed-tea-cup', -1191, -698, 0);

  // The reed bed: three staggered ranks round the whole site edge (front rank 0.8 m in, 1.2 m apart across, 1.9 m along),
  // the back rank tallest, wobbling, broken only at the gate lane. Count is about the old four-row wall's, so GR9 holds.
  const width = site.maxX - site.minX, depth = site.maxZ - site.minZ;
  let n = 0;
  const clump = (x: number, z: number, rank: number): void => {
    n++;
    if (reedBlocked(x, z)) return;
    const bul = n % 3 === 0;
    put(bul ? 'bulrush-clump' : 'reed-clump', x, z, hash(n, 3) * Math.PI * 2, 0, undefined,
      0.85 + rank * 0.2 + (bul ? 0.15 : 0) + hash(n, 4) * 0.3);
  };
  for (let row = 0; row < 3; row++) {
    const inset = 0.8 + row * 1.2;
    for (let side = 0; side < 4; side++) {
      const len = side % 2 === 0 ? width : depth;
      for (let t = inset + (row % 2) * 0.95; t < len - inset; t += 1.9) {
        const along = t + (hash(n, 1) - 0.5) * 1.2;
        const d = Math.max(0.6, inset + Math.sin(along * 0.07 + side * 1.3 + row) * 1.0 + (hash(n, 2) - 0.5) * 0.8);
        if (side === 0) clump(site.minX + along, site.minZ + d, row);
        else if (side === 1) clump(site.maxX - d, site.minZ + along, row);
        else if (side === 2) clump(site.minX + along, site.maxZ - d, row);
        else clump(site.minX + d, site.minZ + along, row);
      }
    }
  }

  // The gate lane: low reed fences either side of the gap, the bell post at the north row's east end.
  for (let k = 0; k < FENCE_PANELS; k++) {
    const x = FENCE_X0 - 2 * k;
    if (k > 0) put('flock-reed-fence', x, gate.z - LANE_OFF, N);
    put('flock-reed-fence', x, gate.z + LANE_OFF_S, 0);
  }
  put('flock-gate-bell', BELL.x, BELL.z, 0);

  // Lily pads on the pools.
  POOLS.forEach((p, pi) => {
    for (let k = 0; k < 5; k++) {
      const a = hash(pi * 9 + k, 7) * Math.PI * 2, r = 0.25 + hash(pi * 9 + k, 8) * 0.55;
      const lx = r * p.rx * Math.cos(a), lz = r * p.rz * Math.sin(a), c = Math.cos(p.yaw), s = Math.sin(p.yaw);
      put('lily-pad', p.x + lx * c - lz * s, p.z + lx * s + lz * c, hash(pi * 9 + k, 9) * Math.PI * 2, 0.07);
    }
  });
  return out;
}

/** The world box a solid prefab occupies at (x, z, yaw), rotated the way the game rotates it (AABB of the corners). */
function solidBox(id: string, x: number, z: number, yaw: number, boxes: Box[]): void {
  if (!getPrefab(id)) return;
  const b = prefabBox(id);
  const c = Math.cos(yaw), s = Math.sin(yaw);
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const lx of [b.min.x, b.max.x]) {
    for (const lz of [b.min.z, b.max.z]) {
      const wx = lx * c + lz * s, wz = -lx * s + lz * c;
      minX = Math.min(minX, wx); maxX = Math.max(maxX, wx);
      minZ = Math.min(minZ, wz); maxZ = Math.max(maxZ, wz);
    }
  }
  boxes.push({ minX: x + minX, maxX: x + maxX, minZ: z + minZ, maxZ: z + maxZ, h: heightAt(x, z) + b.max.y });
}

/** A flat disc or ellipse on a draw layer (lifted, never flush with the ground). */
function flatDisc(
  group: THREE.Group, r: number, color: number, layer: number, x: number, z: number,
  sx: number, sz: number, yaw: number, lift: number,
): void {
  const geo = new THREE.CircleGeometry(r, 16);
  geo.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(geo, flatLayer(new THREE.MeshLambertMaterial({ color }), layer));
  m.position.set(x, heightAt(x, z) + lift, z);
  m.scale.set(sx, 1, sz);
  m.rotation.y = yaw;
  group.add(m);
}

/** R2-FX08 (G11#22): the Standing Lady's own group, so #51 (m51-the-flock-stands, which tows her to Hedgeworth) can take her away. */
let ladyGroup: THREE.Object3D | null = null;
export const LADY_TOWED_QUEST = 'm51-the-flock-stands';

/** Shows the Lady on her mound until #51 is done; polled by the flock's life update. */
export function syncStandingLady(): void {
  if (ladyGroup) ladyGroup.visible = !questDone(LADY_TOWED_QUEST);
}

export function buildWadersRest(scene: THREE.Scene, boxes: Box[]): void {
  const plan = planWadersRest();
  const ladyAt = plan.find((p) => p.id === 'standing-lady');
  if (ladyAt) {
    const g = new THREE.Group();
    g.name = 'waders-standing-lady';
    const lady = buildPrefab('standing-lady');
    lady.position.set(ladyAt.x, ladyAt.y, ladyAt.z);
    lady.rotation.y = ladyAt.yaw;
    g.add(lady);
    ladyGroup = g;
    scene.add(g);
    syncStandingLady();
  }
  // Perf (GR9): the reed wall is about a thousand clumps. One in three stays a prefab reed or bulrush clump (the
  // heads, the stems that catch the light); the rest are drawn as the Unmown's instanced long grass at reed height,
  // about a tenth of the triangles, no shadows.
  const reedGrass: GrassClump[] = [];
  let reedN = 0;
  const statics = plan.filter((p) => {
    if (p.id === 'standing-lady') return false;
    if (p.id !== 'reed-clump' && p.id !== 'bulrush-clump') return true;
    if (reedN++ % 3 === 0) return true;
    const s = p.scale ?? 1;
    reedGrass.push({ x: p.x, z: p.z, yaw: p.yaw, h: 1.7 * s + (reedN % 5) * 0.08, kind: reedN % 4 === 0 ? 1 : 2 });
    return false;
  });
  scene.add(buildStaticCells(statics, { name: 'waders-rest' }));
  if (reedGrass.length) buildGrassField(scene, reedGrass, 'waders-reed-wall');

  // Colliders: every solid prefab on the plan, the big tent's shell (its door spot left clear) and the Lady's leg.
  for (const p of plan) if (SOLID_IDS.has(p.id)) solidBox(p.id, p.x, p.z, p.yaw, boxes);
  const bt = bigTent;
  boxes.push({ minX: bt.x - 7.5, maxX: bt.x + 7.5, minZ: bt.z - 7.5, maxZ: bt.z + 7.5, h: heightAt(bt.x, bt.z) + 6 });
  boxes.push({
    minX: lady.x - 0.3, maxX: lady.x + 0.3, minZ: lady.z - 0.3, maxZ: lady.z + 0.3, h: heightAt(lady.x, lady.z) + 7,
  });

  const signs = new THREE.Group();
  signs.name = 'waders-rest-signs';
  const ground = new THREE.Group();
  ground.name = 'waders-rest-ground';
  const mat = (color: number): THREE.MeshLambertMaterial => new THREE.MeshLambertMaterial({ color });

  const frontOf = (id: string): number => (getPrefab(id) ? prefabBox(id).max.z : 0.1);
  const plate = (text: string, x: number, y: number, z: number, yaw: number, w: number, h: number, bg = PAPER): void => {
    signs.add(textPlate(text, x, y, z, yaw, { w, h, bg }));
  };
  /** A sign on a wooden stake; the plate stands 0.08 m in front (the way yaw faces). */
  const stake = (text: string, x: number, z: number, yaw: number, w: number, h: number, bg = PAPER, y = 1.4): void => {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, y + h / 2, 0.1), mat(WOOD));
    post.position.set(x, heightAt(x, z) + (y + h / 2) / 2, z);
    signs.add(post);
    // Solid: the stake, and along the plate when it hangs low enough for a gnome to walk into.
    if (y - h / 2 >= 0.95) placeRoundBox(boxes, x, z, 0.1, heightAt(x, z) + y + h / 2);
    else boxes.push(...rectColliders([{ u0: -w / 2, u1: w / 2, v0: -0.06, v1: 0.06, top: y + h / 2 }], x, heightAt(x, z), z, yaw));
    plate(text, x + Math.sin(yaw) * 0.08, heightAt(x, z) + y, z + Math.cos(yaw) * 0.08, yaw, w, h, bg);
  };

  // The rota board (front faces the circle).
  {
    const d = frontOf('rota-board') + 0.06;
    plate(
      'ROTA\nMon: tea (Sedge)\nTue: NO SITTING\nWed: washing (Bulrush)\nThu: wobble watch (Plover)\nFri: Godwit owes tea\nSat: Godwit owes tea\nSun: stand',
      rotaBoard.x + Math.sin(rotaYaw) * d, heightAt(rotaBoard.x, rotaBoard.z) + 1.0, rotaBoard.z + Math.cos(rotaYaw) * d,
      rotaYaw, 1.4, 1.6,
    );
  }
  // The bench that nobody sits on on Tuesdays.
  {
    const d = frontOf('tuesday-bench') + 0.04;
    plate('NOT TODAY', tuesdayBench.x + Math.sin(benchYaw) * d, heightAt(tuesdayBench.x, tuesdayBench.z) + 0.5,
      tuesdayBench.z + Math.cos(benchYaw) * d, benchYaw, 0.7, 0.22);
  }
  // By the urn (west side, facing west).
  stake('A WOBBLE IS A THOUGHT.\nA THOUGHT IS A CUP.', teaUrn.x - 1.4, teaUrn.z, W, 1.5, 0.5, PAPER, 1.0);
  // By the Lady, outside her mound (facing east, toward the gate).
  stake('PINK IS\nFOR THE LADY ONLY', lady.x + 6, lady.z + 6, E, 1.3, 0.6);
  // The gate sign, and the weathered HOA notice with a note under it.
  stake("WADER'S REST\nVisitors welcome\nPlease stand on one leg", gate.x + 1.6, gate.z - 2.5, E, 1.4, 0.7);
  stake('NOTICE: ORNAMENTS OVER 2 M REQUIRE A PERMIT (HOA 9-f)', gate.x + 1.6, gate.z + 2.5, E, 1.4, 0.6, 0xd9cfae);
  {
    const x = gate.x + 1.6, z = gate.z + 2.5;
    plate('She is not an ornament.\nShe is standing.', x + 0.08, heightAt(x, z) + 0.9, z, E, 1.0, 0.3, 0xf6f0dc);
  }

  // The bell post's sign (on the post, facing the lane).
  plate('PLEASE STAND\nON ONE LEG', BELL.x, heightAt(BELL.x, BELL.z) + 1.15, BELL.z + 0.1, 0, 0.9, 0.4);

  // The gravel spit under the camp, the pale path from the gate to the circle, and the reed-margin pools.
  {
    const up = new THREE.Vector3(0, 1, 0);
    const finish = (pos: number[], tris: number[], color: number, layer: number, side = THREE.DoubleSide): void => {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => [up.x, up.y, up.z][i % 3]), 3));
      geo.setIndex(tris);
      ground.add(new THREE.Mesh(geo, flatLayer(new THREE.MeshLambertMaterial({ color, side }), layer)));
    };
    // The spit under the camp is ground paint now (paintRules/west.ts, outline in spit.ts): no mesh hides the terrain.
    // Path: a ribbon from just outside the gate to the circle's east edge, 2.4 m wide, following the ground.
    {
      const x0 = gate.x + 5, x1 = circle.x + circle.r + 1;
      const pos: number[] = [], tris: number[] = [];
      const steps = Math.ceil((x0 - x1) / 3);
      for (let i = 0; i <= steps; i++) {
        const x = x0 - ((x0 - x1) * i) / steps, z = pathZ(x);
        for (const off of [-1.2, 1.2]) pos.push(x, heightAt(x, z + off) + 0.04, z + off);
        if (i > 0) { const b = (i - 1) * 2; tris.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); }
      }
      finish(pos, tris, 0xe9e3cc, LAYER.road);
    }
    for (const p of POOLS) flatDisc(ground, 1, 0x4f7f8a, LAYER.area, p.x, p.z, p.rx, p.rz, -p.yaw, 0.03);
  }

  // Worn earth under the circle, drawn on the marking layer.
  flatDisc(ground, circle.r + 1, 0x6b5234, LAYER.marking, circle.x, circle.z, 1, 1, 0, 0.03);

  // Vignette 1: a stool tipped on its side far from the circle (someone sat on a Tuesday and fled).
  if (getPrefab('stool')) {
    const s = buildPrefab('stool', { lights: false });
    s.rotation.set(0, 0.7, E, 'YXZ');
    s.position.set(-1195, heightAt(-1195, -700) + 0.25, -700);
    ground.add(s);
  }
  // Vignette 3: one-footed prints from the circle to the tea urn, ending in a puddle of spilled tea.
  for (let i = 0; i < 8; i++) {
    const t = 0.25 + (i / 7) * 0.6;
    const x = circle.x + (teaUrn.x - circle.x) * t + 0.25, z = circle.z + (teaUrn.z - circle.z) * t;
    flatDisc(ground, 0.11, 0x4a3520, LAYER.decal, x, z, 0.8, 1.4, trailYaw, 0.05);
  }
  flatDisc(ground, 0.7, 0x8a6a3a, LAYER.decal,
    circle.x + (teaUrn.x - circle.x) * 0.9 + 0.25, circle.z + (teaUrn.z - circle.z) * 0.9, 1.2, 1, 0, 0.05);
  // Vignette 2: the grey gap under the pink sock where a grey sock should be.
  flatDisc(ground, 0.25, 0x9c9c9c, LAYER.decal, washingLine.x + 2.2, washingLine.z, 0.5, 1, 0, 0.05);

  scene.add(signs);
  scene.add(ground);
}
