// Reedmere (E31): reed beds round the marsh water, the raised boardwalk and the viewing platform.
import type * as THREE from 'three';
import type { Box } from '../types';
import { buildStaticCells } from '../engine/cull';
import { heightAt, waterAt } from '../terrain/terrain';
import { addRooftop, rooftopById } from '../interiors/rooftops';
import { BOARDWALK, BOARDWALK_WIDTH, DECK_Y, PLATFORM, UNMOWN_HIDES } from '../living/config';

/** The marsh water rectangle (water/reedmere). */
const WATER = { minX: -1260, maxX: -1040, minZ: -1705, maxZ: -1605 } as const;
/** The Reedmere Hide: reeds keep 6 m clear of it. */
const HIDE = UNMOWN_HIDES[0];
const SECTION = 2.96;

type Pt = readonly [number, number];

function distToSegment(px: number, pz: number, a: Pt, b: Pt): number {
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((px - a[0]) * dx + (pz - a[1]) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(px - (a[0] + t * dx), pz - (a[1] + t * dz));
}

function platformRect(margin: number) {
  return { minX: PLATFORM.x - PLATFORM.w / 2 - margin, maxX: PLATFORM.x + PLATFORM.w / 2 + margin,
    minZ: PLATFORM.z - PLATFORM.d / 2 - margin, maxZ: PLATFORM.z + PLATFORM.d / 2 + margin };
}

/** Distance from (x, z) to the nearest boardwalk leg or the platform (0 inside the platform). */
export function distToBoardwalk(x: number, z: number): number {
  let best = Infinity;
  for (let i = 0; i + 1 < BOARDWALK.length; i++) best = Math.min(best, distToSegment(x, z, BOARDWALK[i], BOARDWALK[i + 1]));
  const r = platformRect(0);
  const dx = Math.max(r.minX - x, 0, x - r.maxX), dz = Math.max(r.minZ - z, 0, z - r.maxZ);
  return Math.min(best, Math.hypot(dx, dz));
}

function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Where the Reedmere Hide's slot looks (hides.ts aims it here): open water, north-west of the hide. */
const HIDE_LOOK: Pt = [-1160, -1665];
/** The marsh trail (trails.ts REEDMERE_BOARDWALK, a mown path on the ground): the hide's spur joins it. */
const MARSH_TRAIL: readonly Pt[] = [[-1300, -1460], [-1200, -1520], [-1100, -1560], [-1000, -1520], [-900, -1560]];
/** The birdwatchers' clearing (clearings.ts), kept free of reeds. */
const BIRDWATCHERS = { x: -1180, z: -1590, r: 4.5 } as const;
/** No reed over 0.8 m in this corridor from the hide toward the water: 10 m wide, 25 m long. */
const VIEW_LEN = 25;
const VIEW_HALF = 5;

const HIDE_DIR: Pt = (() => {
  const dx = HIDE_LOOK[0] - HIDE.x, dz = HIDE_LOOK[1] - HIDE.z, l = Math.hypot(dx, dz);
  return [dx / l, dz / l];
})();
/** The hide's back (the side away from the water, its door side). */
const HIDE_BACK: Pt = [-HIDE_DIR[0], -HIDE_DIR[1]];

/** (x, z) in the hide's view frame: along = metres toward the water, across = metres to the right of that line. */
function viewFrame(x: number, z: number): { along: number; across: number } {
  const px = x - HIDE.x, pz = z - HIDE.z;
  return { along: px * HIDE_DIR[0] + pz * HIDE_DIR[1], across: px * HIDE_DIR[1] - pz * HIDE_DIR[0] };
}

/** In the hide's open-water corridor (reeds are kept out of it). */
function inViewCorridor(x: number, z: number): boolean {
  const f = viewFrame(x, z);
  return f.along > -2 && f.along < VIEW_LEN && Math.abs(f.across) < VIEW_HALF;
}

/** Signed distance to the water rectangle's edge: negative inside, positive outside. */
function edgeDist(x: number, z: number): number {
  const W = WATER;
  const dx = Math.max(W.minX - x, 0, x - W.maxX), dz = Math.max(W.minZ - z, 0, z - W.maxZ);
  if (dx > 0 || dz > 0) return Math.hypot(dx, dz);
  return -Math.min(x - W.minX, W.maxX - x, z - W.minZ, W.maxZ - z);
}

/** The duckboard spur from the hide's back door to the marsh trail (a polyline of points on the ground). */
export function hideSpur(): Pt[] {
  const at = (m: number): Pt => [HIDE.x + HIDE_BACK[0] * m, HIDE.z + HIDE_BACK[1] * m];
  const p1 = at(5);
  let best: Pt = MARSH_TRAIL[0], bd = Infinity;
  for (let i = 0; i + 1 < MARSH_TRAIL.length; i++) {
    const a = MARSH_TRAIL[i], b = MARSH_TRAIL[i + 1];
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const t = Math.max(0, Math.min(1, ((p1[0] - a[0]) * dx + (p1[1] - a[1]) * dz) / (dx * dx + dz * dz)));
    const q: Pt = [a[0] + t * dx, a[1] + t * dz];
    const d = Math.hypot(q[0] - p1[0], q[1] - p1[1]);
    if (d < bd) { bd = d; best = q; }
  }
  return [at(2.5), p1, best];
}

function distToPolyline(x: number, z: number, line: readonly Pt[]): number {
  let best = Infinity;
  for (let i = 0; i + 1 < line.length; i++) best = Math.min(best, distToSegment(x, z, line[i], line[i + 1]));
  return best;
}

/** Reeds may stand here: clear of the boardwalk, the hide, its view corridor, the spur and the birdwatchers. */
function reedAllowed(x: number, z: number, spur: readonly Pt[]): boolean {
  if (distToBoardwalk(x, z) < 3) return false;
  if (Math.hypot(x - HIDE.x, z - HIDE.z) < 6) return false;
  if (inViewCorridor(x, z)) return false;
  if (distToPolyline(x, z, spur) < 2.6) return false;
  if (Math.hypot(x - BIRDWATCHERS.x, z - BIRDWATCHERS.z) < BIRDWATCHERS.r + 1) return false;
  return true;
}

/** Reed islands in the open water: centre and radius (m). Shallow enough for reeds (checked in planReeds). */
const ISLANDS: readonly { x: number; z: number; r: number }[] = [
  { x: -1195, z: -1650, r: 4.5 }, { x: -1225, z: -1675, r: 5 }, { x: -1125, z: -1668, r: 4 },
  { x: -1180, z: -1625, r: 3 }, { x: -1070, z: -1690, r: 4 }, { x: -1240, z: -1630, r: 3.5 },
];

/**
 * The reed placements (deterministic): a dense band 3.5 m inside to 3 m outside the water edge (about three times the
 * old density), thinner out to 9 m inside and 7 m outside, reeds framing the hide's view corridor, and islands in the
 * open water. Clear of the boardwalk, the hide, the corridor (kept open to the water), the spur and the birdwatchers.
 */
export function planReeds(): { x: number; z: number; id: string }[] {
  const rand = rng(31031);
  const out: { x: number; z: number; id: string }[] = [];
  const spur = hideSpur();
  const W = WATER;
  const MIN_GAP = 0.8;
  const free = (x: number, z: number): boolean => {
    for (const o of out) if (Math.hypot(o.x - x, o.z - z) < MIN_GAP) return false;
    return true;
  };
  const add = (x: number, z: number): boolean => {
    if (!reedAllowed(x, z, spur) || !free(x, z)) return false;
    out.push({ x, z, id: rand() < 0.65 ? 'reed-clump' : 'bulrush-clump' });
    return true;
  };
  const sample = (margin: number): [number, number] =>
    [W.minX - margin + rand() * (W.maxX - W.minX + 2 * margin), W.minZ - margin + rand() * (W.maxZ - W.minZ + 2 * margin)];

  // The dense edge band.
  for (let tries = 0, n = 0; tries < 30000 && n < 360; tries++) {
    const [x, z] = sample(3);
    const d = edgeDist(x, z);
    if (d < -3.5 || d > 3) continue;
    if (add(x, z)) n++;
  }
  // Thinner further out (inside the water and on the shore).
  for (let tries = 0, n = 0; tries < 12000 && n < 90; tries++) {
    const [x, z] = sample(7);
    const d = edgeDist(x, z);
    if (!((d >= -9 && d < -3.5) || (d > 3 && d <= 7))) continue;
    if (add(x, z)) n++;
  }
  // Reeds framing the hide's view on both sides of the corridor.
  for (let tries = 0, n = 0; tries < 8000 && n < 70; tries++) {
    const along = 4 + rand() * 40, across = (rand() < 0.5 ? -1 : 1) * (VIEW_HALF + 0.3 + rand() * 3.5);
    const x = HIDE.x + HIDE_DIR[0] * along + HIDE_DIR[1] * across, z = HIDE.z + HIDE_DIR[1] * along - HIDE_DIR[0] * across;
    if (edgeDist(x, z) > 3) continue;
    if (add(x, z)) n++;
  }
  // Islands in the open water (only where it is shallow enough for a reed to stand).
  for (const isl of ISLANDS) {
    for (let tries = 0, n = 0; tries < 400 && n < 11; tries++) {
      const a = rand() * Math.PI * 2, r = Math.sqrt(rand()) * isl.r;
      const x = isl.x + Math.cos(a) * r, z = isl.z + Math.sin(a) * r;
      if ((waterAt(x, z)?.depth ?? 0) > 1.4) continue;
      if (add(x, z)) n++;
    }
  }
  return out;
}

/** Lily pad clusters on the water: several in view of the hide, the rest near the reeds. Deterministic. */
export function planLilyPads(): { x: number; z: number; scale: number; yaw: number }[] {
  const rand = rng(4421);
  const out: { x: number; z: number; scale: number; yaw: number }[] = [];
  const spur = hideSpur();
  const W = WATER;
  const centres: [number, number][] = [];
  const tryCentre = (x: number, z: number): boolean => {
    if (!waterAt(x, z)) return false;
    if (distToBoardwalk(x, z) < 5) return false;
    if (edgeDist(x, z) > -3) return false;
    for (const c of centres) if (Math.hypot(c[0] - x, c[1] - z) < 6) return false;
    centres.push([x, z]);
    return true;
  };
  // In view of the hide: along 10-50 m, across within +-18 m (inside the water).
  for (let tries = 0; tries < 3000 && centres.length < 9; tries++) {
    const along = 10 + rand() * 40, across = (rand() * 2 - 1) * 18;
    tryCentre(HIDE.x + HIDE_DIR[0] * along + HIDE_DIR[1] * across, HIDE.z + HIDE_DIR[1] * along - HIDE_DIR[0] * across);
  }
  // Elsewhere, near the reed edge.
  for (let tries = 0; tries < 3000 && centres.length < 17; tries++) {
    const x = W.minX + rand() * (W.maxX - W.minX), z = W.minZ + rand() * (W.maxZ - W.minZ);
    const d = edgeDist(x, z);
    if (d > -4 || d < -14) continue;
    tryCentre(x, z);
  }
  for (const [cx, cz] of centres) {
    const n = 5 + Math.floor(rand() * 5);
    for (let i = 0; i < n; i++) {
      const a = rand() * Math.PI * 2, r = Math.sqrt(rand()) * 2.4;
      const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
      if (!waterAt(x, z) || distToBoardwalk(x, z) < 2 || distToPolyline(x, z, spur) < 1) continue;
      out.push({ x, z, scale: 1.3 + rand() * 1.1, yaw: rand() * Math.PI * 2 });
    }
  }
  return out;
}

/** The herons: one in the shallows in view of the hide, one beside the boardwalk. */
export function planHerons(): { x: number; z: number; yaw: number }[] {
  const f = (along: number, across: number): { x: number; z: number } => ({
    x: HIDE.x + HIDE_DIR[0] * along + HIDE_DIR[1] * across, z: HIDE.z + HIDE_DIR[1] * along - HIDE_DIR[0] * across,
  });
  const h1 = f(24, -5);
  return [{ ...h1, yaw: 2.2 }, { x: -1128, z: -1632, yaw: -0.8 }];
}

/** The single deck level: highest water surface or ground along every leg, plus DECK_Y. */
function deckTopLevel(): number {
  let top = -Infinity;
  const sample = (x: number, z: number) => { top = Math.max(top, waterAt(x, z)?.surface ?? heightAt(x, z)); };
  for (let i = 0; i + 1 < BOARDWALK.length; i++) {
    const [ax, az] = BOARDWALK[i], [bx, bz] = BOARDWALK[i + 1];
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 2));
    for (let k = 0; k <= n; k++) sample(ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n);
  }
  sample(PLATFORM.x, PLATFORM.z);
  return top + DECK_Y;
}

/** Builds the Reedmere boardwalk, platform and reeds. Pushes its colliders into `boxes`. Runs once from living/build.ts during the world build (also in tests: no DOM). */
export function buildReedmere(scene: THREE.Scene, boxes: Box[]): void {
  const deckTop = deckTopLevel();
  const hw = BOARDWALK_WIDTH / 2;
  const walk: { id: string; name: string; minX: number; maxX: number; minZ: number; maxZ: number; y: number }[] = [];
  const deck: { id: string; x: number; y: number; z: number; yaw?: number }[] = [];
  const walkRect = (id: string, name: string, minX: number, maxX: number, minZ: number, maxZ: number, y: number) => walk.push({ id, name, minX, maxX, minZ, maxZ, y });

  const legs = BOARDWALK.length - 1;
  for (let i = 0; i < legs; i++) {
    const [ax, az] = BOARDWALK[i], [bx, bz] = BOARDWALK[i + 1];
    const alongZ = ax === bx;
    const dir = alongZ ? Math.sign(bz - az) : Math.sign(bx - ax);
    const len = alongZ ? Math.abs(bz - az) : Math.abs(bx - ax);
    const lift = i * 0.02; // legs overlap at corners: separate their coplanar tops
    const n = Math.ceil(len / SECTION);
    for (let k = 0; k < n; k++) {
      const d = (k + 0.5) * SECTION * dir;
      deck.push({ id: 'marsh-boardwalk-deck', x: alongZ ? ax : ax + d, y: deckTop - 1.0 + lift, z: alongZ ? az + d : az, yaw: alongZ ? 0 : Math.PI / 2 });
    }
    // Rails: both sides, skipping sections near the joins with the neighbouring legs.
    const openStart = i > 0 ? 2.5 : 0, openEnd = i < legs - 1 ? 2.5 : 0;
    for (const side of [-1, 1]) {
      const off = side * (hw - 0.05);
      for (let k = 0; k < n; k++) {
        const c = (k + 0.5) * SECTION;
        if (c < openStart || c > len - openEnd) continue;
        const d = c * dir;
        deck.push({ id: 'marsh-boardwalk-rail', x: alongZ ? ax + off : ax + d, y: deckTop + lift, z: alongZ ? az + d : az + off, yaw: alongZ ? 0 : Math.PI / 2 });
      }
      const s0 = openStart, s1 = len - openEnd;
      const lo = Math.min(s0 * dir, s1 * dir), hi = Math.max(s0 * dir, s1 * dir);
      if (alongZ) boxes.push({ minX: ax + off - 0.05, maxX: ax + off + 0.05, minZ: az + lo, maxZ: az + hi, h: deckTop + 1.0 });
      else boxes.push({ minX: ax + lo, maxX: ax + hi, minZ: az + off - 0.05, maxZ: az + off + 0.05, h: deckTop + 1.0 });
    }
    // Walkable rectangle: from leg start to end, the last leg runs on into the platform.
    const end = i === legs - 1 ? len + 1 : len;
    const a = dir > 0 ? 0 : -end, b = dir > 0 ? end : 0;
    if (alongZ) walkRect(`reedmere-walk-${i + 1}`, `Reedmere boardwalk ${i + 1}`, ax - hw, ax + hw, az + a, az + b, deckTop);
    else walkRect(`reedmere-walk-${i + 1}`, `Reedmere boardwalk ${i + 1}`, ax + a, ax + b, az - hw, az + hw, deckTop);
  }

  // Steps up from the shore at the start of the first leg (the land side is +z of BOARDWALK[0]).
  const [sx, sz] = BOARDWALK[0];
  const ground = heightAt(sx, sz + 2 * SECTION);
  const nSteps = 4;
  const rise = Math.min(0.3, Math.max(0.05, (deckTop - ground) / (nSteps + 1)));
  for (let k = 1; k <= nSteps; k++) {
    const top = deckTop - k * rise;
    const z0 = sz + (k - 1) * SECTION, z1 = sz + k * SECTION + 0.02 * k;
    deck.push({ id: 'marsh-boardwalk-deck', x: sx, y: top - 1.0, z: sz + (k - 0.5) * SECTION + 0.01 * k, yaw: 0 });
    walkRect(`reedmere-step-${k}`, 'Reedmere step', sx - hw, sx + hw, z0 + 0.02, z1, top);
  }

  // Viewing platform: open side (-z in the prefab) faces the boardwalk, which arrives from the south (+z): yaw PI.
  const platY = deckTop - 1.0 + legs * 0.02 + 0.02;
  deck.push({ id: 'viewing-platform', x: PLATFORM.x, y: platY, z: PLATFORM.z, yaw: Math.PI });
  const pr = platformRect(0);
  walkRect('reedmere-platform', 'Reedmere viewing platform', pr.minX, pr.maxX, pr.minZ, pr.maxZ, deckTop);
  // Vignette: a forgotten flask and a sketchbook on the bench (far side, the prefab's +z becomes -z).
  const vy = deckTop + legs * 0.02 + 0.02;
  deck.push({ id: 'honeydew-flask', x: PLATFORM.x - 0.5, y: vy + 0.45, z: PLATFORM.z - 2.4, yaw: 0.6 });
  deck.push({ id: 'red-book', x: PLATFORM.x + 0.4, y: vy + 0.45, z: PLATFORM.z - 2.4, yaw: Math.PI });

  for (const w of walk) {
    if (!rooftopById(w.id)) addRooftop({ ...w, solid: false, parapet: false });
  }
  scene.add(buildStaticCells(deck, { name: 'reedmere-boardwalk' }));

  // The hide's duckboard spur: decks laid flat on the ground (top within 0.15 m of it, so no rooftop), following heightAt.
  const spur = hideSpur();
  const spurDeck: { id: string; x: number; y: number; z: number; yaw: number }[] = [];
  let sec = 0;
  for (let i = 0; i + 1 < spur.length; i++) {
    const [ax, az] = spur[i], [bx, bz] = spur[i + 1];
    const len = Math.hypot(bx - ax, bz - az), n = Math.ceil(len / SECTION);
    const ux = (bx - ax) / len, uz = (bz - az) / len, step = len / n;
    for (let k = 0; k < n; k++) {
      const cx = ax + ux * step * (k + 0.5), cz = az + uz * step * (k + 0.5);
      let g = -Infinity;
      for (const t of [-1.2, 0, 1.2]) g = Math.max(g, heightAt(cx + ux * t, cz + uz * t), heightAt(cx + uz * t * 0.8, cz - ux * t * 0.8));
      spurDeck.push({ id: 'marsh-boardwalk-deck', x: cx, y: g + 0.05 - 0.94 + sec * 0.003, z: cz, yaw: Math.atan2(ux, uz) });
      sec++;
    }
  }
  scene.add(buildStaticCells(spurDeck, { name: 'reedmere-spur' }));

  const reeds = planReeds().map((p) => ({ id: p.id, x: p.x, y: heightAt(p.x, p.z), z: p.z, yaw: ((p.x * 7 + p.z * 13) % 6.28) }));
  scene.add(buildStaticCells(reeds, { name: 'reedmere-reeds' }));

  // Lily pads on the water, and the herons in the shallows.
  const pads = planLilyPads().map((p) => ({ id: 'lily-pad', x: p.x, y: (waterAt(p.x, p.z)?.surface ?? heightAt(p.x, p.z)) + 0.05, z: p.z, yaw: p.yaw, scale: p.scale }));
  scene.add(buildStaticCells(pads, { name: 'reedmere-lilies' }));
  const herons = planHerons().map((p) => {
    const w = waterAt(p.x, p.z);
    return { id: 'grey-heron', x: p.x, y: Math.max(heightAt(p.x, p.z), (w?.surface ?? -Infinity) - 0.3), z: p.z, yaw: p.yaw };
  });
  scene.add(buildStaticCells(herons, { name: 'reedmere-herons' }));
}
