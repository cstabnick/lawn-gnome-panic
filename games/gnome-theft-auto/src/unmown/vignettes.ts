// The Unmown's story vignettes, Oldroot Wood and the Last Dandelion (E31). Props only: the preserve tells its story
// without words. Everything static goes through placePieces (culled batches); only the sign and the mown stripe are
// built by hand (a text plane and a ground strip).
import * as THREE from 'three';
import { LAYER, flatLayer } from '@lawn/depth';
import type { Box } from '../types';
import type { AmbientGnomeDef } from '../npc/ambientGnomes';
import { heightAt } from '../terrain/terrain';
import { textPlate } from '../homes/pieces';
import { LAST_DANDELION, STATION, UNMOWN_HIDES, BOARDWALK } from '../living/config';
import { placePieces, roadDist, seeded, type Piece } from '../living/place';
import { OLDROOT, CLEARINGS, LONG_MEADOW, MARSH_WATER, inRect } from './clearings';

/** The preserve's main loop trail (centre line), also used to keep props and people clear of it. */
const LOOP: readonly (readonly [number, number])[] = [
  [-1560, -1172], [-1600, -1350], [-1500, -1500], [-1300, -1460], [-1150, -1470],
  [-900, -1560], [-750, -1460], [-550, -1440], [-330, -1560], [-300, -1460],
];

// local on purpose: takes point tuples and computes x - a[0] - t*dx, not x - (a[0] + t*dx), so float rounding differs from core/math segDist
function segDist(x: number, z: number, a: readonly [number, number], b: readonly [number, number]): number {
  const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz;
  const t = l2 > 0 ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2)) : 0;
  return Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz);
}

/** Distance from (x, z) to the nearest trail or road centre line. */
function trailDist(x: number, z: number): number {
  let best = roadDist(x, z);
  for (let i = 0; i + 1 < LOOP.length; i++) best = Math.min(best, segDist(x, z, LOOP[i], LOOP[i + 1]));
  return best;
}

/** True when (x, z) is 4 m off the trails and clear of the hides, the boardwalk legs and the station site. */
function clearSpot(x: number, z: number): boolean {
  if (trailDist(x, z) < 4) return false;
  for (const h of UNMOWN_HIDES) if (Math.hypot(x - h.x, z - h.z) < 12) return false;
  for (const [bx, bz] of BOARDWALK) if (Math.hypot(x - bx, z - bz) < 6) return false;
  if (x > STATION.x - STATION.hw - 6 && x < STATION.x + STATION.hw + 6 && z > STATION.z - STATION.hd - 6 && z < STATION.z + STATION.hd + 6) return false;
  return true;
}

const clearingAt = (id: string) => CLEARINGS.find((c) => c.id === id)!;

/** Builds the preserve vignettes, Oldroot Wood dressing and the Last Dandelion. Pushes its colliders into `boxes`. Runs once from living/build.ts during the world build (also in tests: no DOM). */
export function buildUnmownVignettes(scene: THREE.Scene, boxes: Box[]): void {
  const rnd = seeded(31005);
  const story: Piece[] = [];
  const add = (p: Piece) => { if (clearSpot(p.x, p.z)) story.push(p); };

  // The Last Dandelion, with one log bench five metres away facing it (south of it, looking north).
  const D = LAST_DANDELION;
  story.push({ id: 'last-dandelion', x: D.x, z: D.z, scale: 1.2 });
  story.push({ id: 'log-bench', x: D.x, z: D.z + 5, yaw: Math.PI });

  // 1. The HOA survey that never came back (Long Meadow): tripod and tape swallowed by grass, a hat on top, a clipboard.
  const sx = -700, sz = -1640;
  add({ id: 'camera-tripod', x: sx, z: sz, yaw: 0.4 });
  add({ id: 'site-hazard-tape', x: sx + 1.6, z: sz + 0.8, yaw: 1.1, scale: 0.6 });
  add({ id: 'hoa-traffic-hat', x: sx, z: sz, yaw: 2, scale: 0.7, lift: 1.4 });
  add({ id: 'time-card-clip', x: sx + 0.8, z: sz - 1.2, yaw: 0.7, scale: 1.4, lift: 0.02 });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    add({ id: i % 2 ? 'giant-grass-blade' : 'ornamental-grass', x: sx + Math.cos(a) * 1.4, z: sz + Math.sin(a) * 1.4, yaw: rnd() * 6, scale: 1.6 });
  }

  // 2. The mower that tried: rust ride-on, a one-metre stripe behind it, tall grass in front.
  const mx = -600, mz = -1590;
  add({ id: 'ride-on-mower', x: mx, z: mz, yaw: Math.PI, tint: 0x8a4b2a });
  for (let i = 0; i < 7; i++) {
    add({ id: i % 2 ? 'giant-grass-blade' : 'ornamental-grass', x: mx - 2.5 + i * 0.5, z: mz - 2.6 - rnd() * 1.5, yaw: rnd() * 6, scale: 2.2 });
  }
  // The stripe runs south (behind a mower that faces north, yaw PI) for 14 m, one metre wide.
  if (clearSpot(mx, mz + 8)) {
    const strip = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 14),
      flatLayer(new THREE.MeshLambertMaterial({ color: 0x9fc95a }), LAYER.marking),
    );
    strip.rotation.x = -Math.PI / 2;
    strip.position.set(mx, heightAt(mx, mz + 8) + 0.03, mz + 8);
    strip.name = 'mown-stripe';
    scene.add(strip);
  }

  // 3. The picnic the ants won, at the meadow's edge near the trail: blanket, tipped basket, crumbs into the grass.
  const px = -470, pz = -1500;
  add({ id: 'rug', x: px, z: pz, yaw: 0.3, scale: 0.9, lift: 0.03 });
  add({ id: 'wicker-basket', x: px + 0.4, z: pz - 0.2, yaw: 1.9, lift: 0.05 });
  for (let i = 0; i < 6; i++) add({ id: 'bait-acorn-crumb', x: px - 1.4 - i * 0.7, z: pz - 1 - i * 0.55 - rnd() * 0.2, yaw: rnd() * 6, scale: 0.5 });
  for (let i = 0; i < 4; i++) add({ id: 'ornamental-grass', x: px - 5 - i * 0.5, z: pz - 4.4 - i * 0.4, yaw: rnd() * 6, scale: 1.8 });

  // 4. The birdwatchers' argument at the marsh's north shore: two chairs back to back, two flasks, binoculars between.
  const bx = -1180, bz = -1590;
  add({ id: 'deck-chair', x: bx - 1.5, z: bz, yaw: Math.PI / 2 });
  add({ id: 'deck-chair', x: bx + 1.5, z: bz, yaw: -Math.PI / 2 });
  add({ id: 'honeydew-flask', x: bx - 2.3, z: bz + 0.6, scale: 0.8 });
  add({ id: 'honeydew-flask', x: bx + 2.3, z: bz - 0.6, scale: 0.8 });
  add({ id: 'field-binoculars', x: bx, z: bz + 0.1, yaw: 0.8, lift: 0.04 });

  // 5. The ranger's lost hat: on a bramble at the wood's edge, a ladder underneath, a "Back in 5 min" stake.
  const hx = clearingAt('ranger-hat').x, hz = clearingAt('ranger-hat').z;
  add({ id: 'flowering-bush', x: hx, z: hz, scale: 1.1 });
  add({ id: 'ranger-campaign-hat', x: hx, z: hz, scale: 0.9, lift: 1.1, yaw: 0.5 });
  add({ id: 'ladder', x: hx + 1.2, z: hz + 1.4, yaw: 1.2, lift: 0.04 });
  add({ id: 'street-bollard', x: hx - 1.6, z: hz + 1.2, scale: 0.4 });
  if (clearSpot(hx - 1.6, hz + 1.2)) {
    scene.add(textPlate('Back in\n5 min', hx - 1.6, heightAt(hx - 1.6, hz + 1.2) + 0.55, hz + 1.2 + 0.1, 0, { w: 0.6, h: 0.3, bg: 0xf2e6c0, fg: 0x3a2a10 }));
  }

  // 6. The fairy ring: ten toadstools in Oldroot Wood around a tiny gnome-size chair.
  const fx = clearingAt('fairy-ring').x, fz = clearingAt('fairy-ring').z;
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    add({ id: i % 3 === 0 ? 'capwood-toadstool-squat' : 'red-mushroom', x: fx + Math.cos(a) * 3, z: fz + Math.sin(a) * 3, yaw: rnd() * 6, scale: 0.7 });
  }
  add({ id: 'chair', x: fx, z: fz, yaw: 0.5, scale: 0.35 });

  placePieces(scene, boxes, story, 'unmown-vignettes');

  // Oldroot Wood: about 420 big old trees (small trunk colliders), half spread evenly and half towards the middle, three clearings, a view
  // corridor from the Wood Hide to the fairy ring, and undergrowth thickest at the edges.
  const trunks: [number, number][] = [];
  const wood: Piece[] = [];
  const W = OLDROOT, cx = (W.x0 + W.x1) / 2, cz = (W.z0 + W.z1) / 2, hw = (W.x1 - W.x0) / 2, hd = (W.z1 - W.z0) / 2;
  const treeIds = ['giant-oak', 'island-oak', 'broadleaf-tree'];
  const hide = UNMOWN_HIDES.find((h) => Math.abs(h.x - fx) < 40 && h.z > fz) ?? { x: -1700, z: -1330 };
  const glades = [
    { x: fx, z: fz, r: 9 },
    { x: -1640, z: -1560, r: 8 },
    { x: -1745, z: -1655, r: 7 },
  ];
  /** Metres from (x, z) to the sight line between the Wood Hide and the fairy ring. */
  const corridorDist = (x: number, z: number) => segDist(x, z, [hide.x, hide.z], [fx, fz]);
  const inGlade = (x: number, z: number, pad = 0) => glades.some((g) => Math.hypot(x - g.x, z - g.z) < g.r + pad);
  // `size` 1.2-2 is how old the tree is; the prefabs are built small (the giant oak at 1/4 scale, the others at a tenth
  // of course size), so the wood's trees are scaled up to stand over a gnome like a real wood: 6-14 m.
  const TREE_SCALE: Record<string, number> = { 'giant-oak': 2.6, 'island-oak': 2, 'broadleaf-tree': 2 };
  const plant = (x: number, z: number, id: string, size: number) => {
    const scale = size * (TREE_SCALE[id] ?? 1);
    const r = 0.35 * size;
    trunks.push([x, z]);
    wood.push({ id, x, z, yaw: rnd() * 6.28, scale });
    boxes.push({ minX: x - r, maxX: x + r, minZ: z - r, maxZ: z + r, h: heightAt(x, z) + 6 });
  };
  // The biggest trunks ring the fairy-ring clearing (open to the south, where the hide looks in).
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * Math.PI * 2 + 0.2;
    const x = fx + Math.cos(a) * 9.5, z = fz + Math.sin(a) * 9.5;
    if (!inRect(W, x, z) || !clearSpot(x, z) || corridorDist(x, z) < 6) continue;
    plant(x, z, treeIds[i % 3], 1.8 + rnd() * 0.2);
  }
  for (let tries = 0; tries < 16000 && trunks.length < 420; tries++) {
    // Every other draw leans towards the wood's middle (two uniform draws averaged); the rest fill it evenly, so the
    // edges read as a wood edge from the meadow too.
    const even = tries % 2 === 0;
    const x = even ? W.x0 + rnd() * (W.x1 - W.x0) : cx + ((rnd() + rnd()) - 1) * hw;
    const z = even ? W.z0 + rnd() * (W.z1 - W.z0) : cz + ((rnd() + rnd()) - 1) * hd;
    if (!inRect(W, x, z) || !clearSpot(x, z) || inGlade(x, z, 2) || corridorDist(x, z) < 6) continue;
    if (trunks.some(([tx, tz]) => Math.hypot(tx - x, tz - z) < 4)) continue;
    if (Math.hypot(x - hx, z - hz) < 5) continue;
    plant(x, z, treeIds[trunks.length % treeIds.length], 1.2 + rnd() * 0.8);
  }
  // Undergrowth: no colliders (fallen logs aside), thicker the nearer the edge.
  let placed = 0;
  for (let tries = 0; tries < 20000 && placed < 1500; tries++) {
    const x = W.x0 + rnd() * (W.x1 - W.x0), z = W.z0 + rnd() * (W.z1 - W.z0);
    const edge = Math.min(x - W.x0, W.x1 - x, z - W.z0, W.z1 - z);
    if (edge > 14 && rnd() > 0.45) continue; // fewer pieces in the deep middle
    if (!clearSpot(x, z) || trunks.some(([tx, tz]) => Math.hypot(tx - x, tz - z) < 1.8)) continue;
    if (Math.hypot(x - hx, z - hz) < 3) continue;
    const k = rnd();
    if (corridorDist(x, z) < 4.5) {
      // The hide's window: only low ferns and moss (under 0.6 m).
      wood.push({ id: k < 0.6 ? 'fern-clump' : 'moss-clump', x, z, yaw: rnd() * 6.28, scale: 0.5 + rnd() * 0.25 });
      placed++;
      continue;
    }
    if (inGlade(x, z) && k > 0.35) continue; // clearings stay mostly open: a few ferns, no logs
    let id: string, scale = 1 + rnd() * 0.6;
    if (k < 0.34) id = 'fern-clump';
    else if (k < 0.5) { id = 'giant-fern'; scale = 0.9 + rnd() * 0.5; }
    else if (k < 0.7) id = 'moss-clump';
    else if (k < 0.8) { id = 'fallen-log'; scale = 1.2 + rnd() * 0.6; }
    else if (k < 0.9 && edge < 10) { id = 'flowering-bush'; scale = 0.9 + rnd() * 0.4; }
    else { id = rnd() < 0.7 ? 'red-mushroom' : 'capwood-toadstool-squat'; scale = 0.3 + rnd() * 0.15; }
    if (inGlade(x, z) && (id === 'fallen-log' || id === 'flowering-bush' || id === 'giant-fern')) continue;
    wood.push({ id, x, z, yaw: rnd() * 6.28, scale });
    placed++;
  }
  placePieces(scene, boxes, wood, 'oldroot-wood');

  // Long Meadow: wildflower patches between the tall grass (tallGrass.ts grows the field itself).
  const meadow: Piece[] = [];
  for (let i = 0; i < 90; i++) {
    const x = LONG_MEADOW.x0 + rnd() * (LONG_MEADOW.x1 - LONG_MEADOW.x0), z = LONG_MEADOW.z0 + rnd() * (LONG_MEADOW.z1 - LONG_MEADOW.z0);
    if (!clearSpot(x, z) || inRect(MARSH_WATER, x, z)) continue;
    meadow.push({ id: i % 2 === 0 ? 'wildflower-patch' : 'giant-grass-blade', x, z, yaw: rnd() * 6.28, scale: 0.9 + rnd() * 0.9 });
  }
  placePieces(scene, boxes, meadow, 'long-meadow');
}

/** A spot `off` m from the loop trail at fraction `t` of segment `seg`, on `side` of it, facing the trail. */
function besideTrail(seg: number, t: number, side: 1 | -1, off = 4.5): { x: number; z: number; yaw: number } {
  const [ax, az] = LOOP[seg], [bx, bz] = LOOP[seg + 1];
  const dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz);
  const nx = (-dz / l) * side, nz = (dx / l) * side;
  return { x: ax + dx * t + nx * off, z: az + dz * t + nz * off, yaw: Math.atan2(-nx, -nz) };
}

/** The people of the Unmown: the rangers and the visitors (ambient gnomes with a speech bubble). living/runtime.ts shows them. */
export function unmownPeople(): AmbientGnomeDef[] {
  const door = STATION.door;
  const pip = besideTrail(5, 0.5, 1); // marsh north-shore side of the trail
  const inspector = besideTrail(7, 0.5, -1, 5);
  const birder = besideTrail(6, 0.3, 1, 5);
  const child = { x: LAST_DANDELION.x - 3, z: LAST_DANDELION.z + 3, yaw: Math.atan2(3, -3) + Math.PI };
  return [
    {
      id: 'unmown-burdock', name: 'Head Ranger Burdock Haybright', x: door.x + 4, z: door.z + 5, yaw: Math.PI,
      look: { hat: 0x6b7a2e, shirt: 0xc2b280, pants: 0x4a4a3a, skin: 0xe8b894, beard: 0xf2f2f0 },
      idle: 'read',
      bubble: 'Twelve species before lunch. Thirteen if you count the HOA inspector hiding in the reeds.',
    },
    {
      id: 'unmown-pip', name: 'Junior Ranger Pip Tussock', ...pip,
      look: { hat: 0x6b7a2e, shirt: 0xc2b280, pants: 0x4a4a3a, skin: 0xf0c8a0, beard: null },
      idle: 'look-around',
      bubble: 'Four thousand and six reeds. Four thousand and seven. Please stop walking past, you keep moving them.',
    },
    {
      id: 'unmown-inspector', name: 'Mr. Pettigrew, off duty', ...inspector,
      look: { hat: 0x2c3e50, shirt: 0xe8e8e8, pants: 0x303030, skin: 0xe8b894, beard: 0x555555, glasses: true },
      idle: 'cross-arms',
      bubble: 'I am not measuring anything. This is a personal ruler.',
    },
    {
      id: 'unmown-birder', name: 'Marigold the birder', ...birder,
      look: { hat: 0x8a5a2b, shirt: 0x4f7a4a, pants: 0x5a4632, skin: 0xd9a37a, beard: null, glasses: true },
      idle: 'think',
      bubble: "Shh. That is either a rare warbler or somebody's kettle. Either way, I am thrilled.",
    },
    {
      id: 'unmown-sketcher', name: 'Little Fennel', ...child,
      look: { hat: 0xe0a030, shirt: 0xb04a6a, pants: 0x3b6ea5, skin: 0xf0c8a0, beard: null },
      idle: 'sit-ground',
      bubble: 'I have drawn it eleven times. It looks different every time. Grandpa says that is how you know it is real.',
    },
  ];
}
