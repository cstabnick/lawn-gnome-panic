// Fixed pieces (waypost, plank, plankBridge, stones, ladder, path, shelter): meshes and wear. Built from prefabs at the
// rule anchors, matching the decks of rules/pieces.ts (docs/roadmaps/homeward-gnome/E1-areas.md "Shared facts").
import * as THREE from 'three';
import { buildPrefab, getPrefab, setPrefabDamage, type BuildOptions } from '@lawn/prefabs';
import { resolveLook } from '@lawn/gnome';
import { LAYER, flatLayer } from '@lawn/depth';
import type { Piece, Terrain } from '../types';
import { wearStage } from '../rules/pieces';

// Local constants (not in config.ts): waypost modes are the prefab's mode names, in WAYPOST_MSGS order.
const WAYPOST_MODES = ['mud', 'good-path', 'rest', 'slippery', 'deep-water', 'go-left', 'go-right', 'keep-going'];
const WAYPOST_FALLBACK_TINT = 0x3f7d3a;
const PLANK_LIFT = 0.05;
const BRIDGE_LIFT = 0.12;
const PATH_LIFT = 0.02;
const PLANK_W = 0.36;
const BRIDGE_W = 1.0;
const BRIDGE_SEG = 1.5;
const BRIDGE_RAIL_X = 0.5;
const PEG_X = 0.5;
const STONE_T = [1 / 6, 1 / 2, 5 / 6];
const STONE_SCALE = 1.4;
const STONE_SINK = 0.05;
const PATH_W = 1.2;
const PATH_SEG = 1.0;
const LADDER_SECTION = 1.6;
const BEDROLL_LIFT = 0.12;   // on the shelter floor, clear of the ground (no shared faces)
const WEAR_STEP = 0.25;
const BROKEN_TILT = (8 * Math.PI) / 180;

const missing = new Set<string>();

interface Made { obj: THREE.Object3D; real: boolean }

/** A prefab, or a grey 1 m box standing on the origin when the id is not in the catalog yet. */
function make(id: string, opts: BuildOptions = {}): Made {
  if (getPrefab(id)) return { obj: buildPrefab(id, opts), real: true };
  if (!missing.has(id)) {
    missing.add(id);
    console.info(`pieceMeshes: prefab "${id}" is not in the catalog yet, using a grey box`);
  }
  const box = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0x8a8a8a }));
  box.position.y = 0.5;
  const g = new THREE.Group();
  g.add(box);
  return { obj: g, real: false };
}

function sizeOf(obj: THREE.Object3D): THREE.Vector3 {
  const box = new THREE.Box3().setFromObject(obj);
  const s = new THREE.Vector3();
  if (!box.isEmpty()) box.getSize(s);
  return s.set(Math.max(s.x, 1e-4), Math.max(s.y, 1e-4), Math.max(s.z, 1e-4));
}

interface Size { x?: number; y?: number; z?: number }

/**
 * Scales the prefab to the given metres (undefined axes keep their size) and returns a group whose origin is the centre
 * of the prefab's bottom ('bottom') or top ('top'), so the caller places it on the anchor point.
 */
function fit(m: Made, size: Size, anchor: 'top' | 'bottom'): THREE.Group {
  const g = new THREE.Group();
  g.add(m.obj);
  const s0 = sizeOf(m.obj);
  const k = m.obj.scale;
  if (size.x !== undefined) k.x *= size.x / s0.x;
  if (size.y !== undefined) k.y *= size.y / s0.y;
  if (size.z !== undefined) k.z *= size.z / s0.z;
  g.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(g);
  const c = box.getCenter(new THREE.Vector3());
  m.obj.position.set(-c.x, anchor === 'top' ? -box.max.y : -box.min.y, -c.z);
  return g;
}

/** A surface laid on the ground: its own materials go on the area layer, so it wins over the ground at any distance. */
function laidFlat(obj: THREE.Object3D): void {
  obj.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || Array.isArray(o.material) || o.userData.laid) return;
    o.material = flatLayer(o.material.clone(), LAYER.area);
    o.userData.laid = true;
  });
}

interface Span { len: number; yaw: number; pitch: number }

/** Length and orientation of a span from a to b. Pitch is for a 'YXZ' Euler: positive lifts the far end. */
function spanOf(p: Piece): Span {
  const a = p.a;
  const b = p.b ?? p.a;
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
  const horiz = Math.hypot(dx, dz);
  return { len: Math.hypot(horiz, dy), yaw: Math.atan2(dx, dz), pitch: -Math.atan2(dy, horiz) };
}

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Wraps a prefab that can break (its stages) so setFixedWear can find it again. */
function addStaged(root: THREE.Object3D, m: Made): void {
  root.add(m.obj);
  if (m.real) (root.userData.wearRoots as THREE.Object3D[]).push(m.obj);
}

function buildPlank(p: Piece, root: THREE.Object3D): void {
  const b = p.b ?? p.a;
  const s = spanOf(p);
  const m = make('walk-plank', { damage: wearStage(p) });
  const g = fit(m, { x: PLANK_W, z: s.len }, 'top');
  laidFlat(g);
  g.position.set((p.a[0] + b[0]) / 2, (p.a[1] + b[1]) / 2 + PLANK_LIFT, (p.a[2] + b[2]) / 2);
  g.rotation.set(s.pitch, s.yaw, 0, 'YXZ');
  root.add(g);
  if (m.real) (root.userData.wearRoots as THREE.Object3D[]).push(m.obj);
}

function buildPlankBridge(p: Piece, root: THREE.Object3D): void {
  const b = p.b ?? p.a;
  const s = spanOf(p);
  const n = Math.max(1, Math.round(s.len / BRIDGE_SEG));
  const seg = s.len / n;
  for (let i = 0; i < n; i++) {
    const tm = (i + 0.5) / n;
    const sec = new THREE.Group();
    sec.position.set(lerp(p.a[0], b[0], tm), lerp(p.a[1], b[1], tm) + BRIDGE_LIFT, lerp(p.a[2], b[2], tm));
    sec.rotation.set(s.pitch, s.yaw, 0, 'YXZ');
    const deck = fit(make('marsh-boardwalk-deck', { scale: 0.5 }), { x: BRIDGE_W, z: seg }, 'top');
    laidFlat(deck);
    sec.add(deck);
    for (const side of [-1, 1]) {
      const rail = fit(make('marsh-boardwalk-rail', { scale: 0.5 }), { z: seg }, 'bottom');
      rail.position.set(side * BRIDGE_RAIL_X, 0, 0);
      sec.add(rail);
    }
    root.add(sec);
  }
  // Tie-down pegs at the four end corners, on the deck.
  const cos = Math.cos(s.yaw), sin = Math.sin(s.yaw);
  for (const [e, y] of [[p.a, p.a[1]], [b, b[1]]] as const) {
    for (const side of [-1, 1]) {
      const peg = make('tie-down-peg').obj;
      peg.position.set(e[0] + cos * side * PEG_X, y + BRIDGE_LIFT, e[2] - sin * side * PEG_X);
      root.add(peg);
    }
  }
}

function buildStones(p: Piece, t: Terrain, root: THREE.Object3D): void {
  const b = p.b ?? p.a;
  for (const st of STONE_T) {
    const x = lerp(p.a[0], b[0], st), z = lerp(p.a[2], b[2], st);
    const top = lerp(p.a[1], b[1], st);
    const ground = t.heightAt(x, z);
    const m = make('stepping-stone');
    const nat = sizeOf(m.obj);
    const h = Math.max(0.05, top - (ground - STONE_SINK));
    const g = fit(m, { x: nat.x * STONE_SCALE, y: h, z: nat.z * STONE_SCALE }, 'top');
    g.position.set(x, top, z);
    root.add(g);
  }
}

function buildLadder(p: Piece, root: THREE.Object3D): void {
  // a = top anchor, b = foot. The ladder leans from the foot toward the top.
  const b = p.b ?? p.a;
  const hd = Math.hypot(p.a[0] - b[0], p.a[2] - b[2]);
  const rise = p.a[1] - b[1];
  const slant = Math.hypot(hd, rise);
  const yaw = Math.atan2(p.a[0] - b[0], p.a[2] - b[2]);
  const lean = Math.atan2(hd, rise);
  const n = rise > LADDER_SECTION ? 2 : 1;
  for (let i = 0; i < n; i++) {
    const tm = i / n;
    const sec = fit(make('ladder'), { y: slant / n }, 'bottom');
    sec.position.set(lerp(b[0], p.a[0], tm), lerp(b[1], p.a[1], tm), lerp(b[2], p.a[2], tm));
    sec.rotation.set(lean, yaw, 0, 'YXZ');
    root.add(sec);
  }
}

function buildPath(p: Piece, t: Terrain, root: THREE.Object3D): void {
  const b = p.b ?? p.a;
  const s = spanOf(p);
  const n = Math.max(1, Math.round(s.len / PATH_SEG));
  const seg = s.len / n;
  const boardwalk = p.variant === 'boardwalk';
  for (let i = 0; i < n; i++) {
    const tm = (i + 0.5) / n;
    const x = lerp(p.a[0], b[0], tm), z = lerp(p.a[2], b[2], tm);
    const m = make(boardwalk ? 'marsh-boardwalk-deck' : 'flagstone-path', boardwalk ? { scale: 0.5 } : {});
    const g = fit(m, { x: PATH_W, z: seg }, 'bottom');
    laidFlat(g);
    g.position.set(x, t.heightAt(x, z) + PATH_LIFT, z);
    g.rotation.y = s.yaw;
    root.add(g);
  }
}

function buildShelter(p: Piece, root: THREE.Object3D): void {
  const sh = new THREE.Group();
  sh.position.set(p.a[0], p.a[1], p.a[2]);
  sh.rotation.y = p.rot;
  const shelter = make('carrier-shelter', { damage: wearStage(p) });
  const bedroll = make('bedroll');
  bedroll.obj.position.set(0, BEDROLL_LIFT, 0);
  sh.add(shelter.obj, bedroll.obj);
  if (shelter.real) (root.userData.wearRoots as THREE.Object3D[]).push(shelter.obj);
  root.add(sh);
}

export function buildFixedPiece(p: Piece, t: Terrain): THREE.Object3D {
  const root = new THREE.Group();
  root.userData.wearRoots = [] as THREE.Object3D[];
  switch (p.kind) {
    case 'waypost': {
      const look = resolveLook({ id: 0, character: p.by.look ?? '', userId: p.by.id });
      const m = make('waypost', {
        mode: WAYPOST_MODES[p.msg ?? 0],
        tint: look ? look.hat : WAYPOST_FALLBACK_TINT,
        damage: wearStage(p),
      });
      m.obj.position.set(p.a[0], p.a[1], p.a[2]);
      m.obj.rotation.y = p.rot;
      addStaged(root, m);
      break;
    }
    case 'plank': if (p.b) buildPlank(p, root); break;
    case 'plankBridge': if (p.b) buildPlankBridge(p, root); break;
    case 'stones': if (p.b) buildStones(p, t, root); break;
    case 'ladder': if (p.b) buildLadder(p, root); break;
    case 'path': if (p.b) buildPath(p, t, root); break;
    case 'shelter': buildShelter(p, root); break;
    default: break;
  }
  setFixedWear(root, p);
  return root;
}

/**
 * Wear. Prefabs with stages (waypost, walk-plank, carrier-shelter) take setPrefabDamage(root, wearStage(p)). Other
 * meshes of the piece darken by 25 % per stage (cloned from their original material once); when broken, the first
 * part of a piece without stages tips 8 degrees.
 */
export function setFixedWear(obj: THREE.Object3D, p: Piece): void {
  const stage = wearStage(p);
  const roots = (obj.userData.wearRoots ?? []) as THREE.Object3D[];
  for (const r of roots) setPrefabDamage(r as THREE.Group, stage);
  const inRoot = (o: THREE.Object3D): boolean => {
    for (let q: THREE.Object3D | null = o; q; q = q.parent) if (roots.includes(q)) return true;
    return false;
  };
  obj.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || inRoot(o)) return;
    if (!o.userData.baseMat) {
      if (stage === 0 || Array.isArray(o.material)) return;
      o.userData.baseMat = o.material;
    }
    const base = o.userData.baseMat as THREE.MeshStandardMaterial;
    const shade = 1 - WEAR_STEP * stage;
    if (o.material !== base || shade < 1) {
      const next = base.clone();
      if (next.color) next.color.copy(base.color).multiplyScalar(shade);
      if (o.material !== base) (o.material as THREE.Material).dispose();
      o.material = next;
    }
  });
  if (roots.length === 0) {
    const part = obj.children[0];
    if (part) part.rotation.z = stage === 2 ? BROKEN_TILT : 0;
  }
}
