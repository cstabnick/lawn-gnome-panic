// Line pieces (rope, ropeBridge, zip): anchor prefabs plus game-drawn tubes, and the rope bridge's sway in the wind.
// Geometry follows the rules in docs/roadmaps/homeward-gnome/E1-areas.md "Shared facts" and content.md.
import * as THREE from 'three';
import { buildPrefab, getPrefab, type BuildOptions } from '@lawn/prefabs';
import type { Piece, Terrain, Vec3 } from '../types';
import { wearStage } from '../rules/pieces';

// Local constants (not in config.ts).
const ROPE_LIFT = 0.3;
const ROPE_SAG = 0.05;
const ROPE_R = 0.015;
const ROPE_COLOR = 0x8a6a3a;
const ROPE_STAKE: Size = { x: 0.12, y: 0.4, z: 0.12 };
const CABLE_LIFT = 1.5;
const CABLE_SAG = 0.02;
const CABLE_R = 0.01;
const CABLE_COLOR = 0x3a3a3a;
const POST_SIZE: Size = { x: 0.25, y: 2.0, z: 0.25 };
const BRIDGE_SLAT = 0.5;
const BRIDGE_SAG = 0.06;
const BRIDGE_W = 0.9;
const BRIDGE_SLAT_T = 0.06;
const BRIDGE_STAKE: Size = { x: 0.12, y: 1.0, z: 0.12 };
const BRIDGE_CORNER = 0.4;
const HAND_SIDE = 0.4;
const HAND_H = 0.8;
const FOOT_SIDE = 0.3;
const FOOT_DROP = 0.08;
const SEGS = 16;
const MAX_ROLL = 0.08;
const ROLL_FREQ = 1.3;

type Stage = 0 | 1 | 2;
interface Size { x?: number; y?: number; z?: number }
interface Made { obj: THREE.Object3D; real: boolean }

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const missing = new Set<string>();
const mats = new Map<number, THREE.MeshStandardMaterial>();

/** A prefab, or a grey 1 m box standing on the origin when the id is not in the catalog yet. */
function make(id: string, opts: BuildOptions = {}): Made {
  if (getPrefab(id)) return { obj: buildPrefab(id, opts), real: true };
  if (!missing.has(id)) {
    missing.add(id);
    console.info(`pieceLines: prefab "${id}" is not in the catalog yet, using a grey box`);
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

/** Scales the prefab to the given metres (undefined axes keep their size); the group's origin is the bottom centre. */
function sized(m: Made, size: Size): THREE.Group {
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
  m.obj.position.set(-c.x, -box.min.y, -c.z);
  return g;
}

/** An anchor standing at (x, y, z), its bottom on the point, turned by yaw. Wear is set at build time. */
function anchor(id: string, p: Vec3, size: Size, stage: Stage, yaw = 0): THREE.Group {
  const g = sized(make(id, { damage: stage }), size);
  g.position.set(p[0], p[1], p[2]);
  g.rotation.y = yaw;
  return g;
}

function matFor(color: number): THREE.MeshStandardMaterial {
  let m = mats.get(color);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, roughness: 0.9 });
    mats.set(color, m);
  }
  return m;
}

function tube(pts: THREE.Vector3[], radius: number, color: number): THREE.Mesh {
  const curve = new THREE.CatmullRomCurve3(pts);
  return new THREE.Mesh(new THREE.TubeGeometry(curve, pts.length * 4, radius, 6, false), matFor(color));
}

interface Span { len: number; yaw: number; horiz: number }

function spanOf(p: Piece): Span {
  const a = p.a, b = p.b ?? p.a;
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
  const horiz = Math.hypot(dx, dz);
  return { len: Math.hypot(horiz, dy), yaw: Math.atan2(dx, dz), horiz };
}

/** A straight run from p0 to p1 that sags by `sag` metres at its middle (parabola). */
function sagPts(p0: Vec3, p1: Vec3, sag: number): THREE.Vector3[] {
  const pts: THREE.Vector3[] = [];
  for (let k = 0; k <= SEGS; k++) {
    const t = k / SEGS;
    pts.push(new THREE.Vector3(
      lerp(p0[0], p1[0], t),
      lerp(p0[1], p1[1], t) - sag * 4 * t * (1 - t),
      lerp(p0[2], p1[2], t),
    ));
  }
  return pts;
}

function buildRope(p: Piece, root: THREE.Group, stage: Stage): void {
  const a = p.a, b = p.b as Vec3;
  const s = spanOf(p);
  root.add(anchor('rope-anchor-stake', a, ROPE_STAKE, stage));
  root.add(anchor('rope-coil', b, {}, stage));
  const top: Vec3 = [a[0], a[1] + ROPE_LIFT, a[2]];
  root.add(tube(sagPts(top, b, ROPE_SAG * s.len), ROPE_R, ROPE_COLOR));
}

function buildZip(p: Piece, root: THREE.Group, stage: Stage): void {
  const a = p.a, b = p.b as Vec3;
  const s = spanOf(p);
  // The posts face each other: a's post faces b along the span, b's faces back.
  root.add(anchor('zip-anchor-post', a, POST_SIZE, stage, s.yaw));
  root.add(anchor('zip-anchor-post', b, POST_SIZE, stage, s.yaw + Math.PI));
  const hi: Vec3 = [a[0], a[1] + CABLE_LIFT, a[2]];
  const ho: Vec3 = [b[0], b[1] + CABLE_LIFT, b[2]];
  root.add(tube(sagPts(hi, ho, CABLE_SAG * s.len), CABLE_R, CABLE_COLOR));
}

function buildBridge(p: Piece, root: THREE.Group, stage: Stage): void {
  const a = p.a, b = p.b as Vec3;
  const s = spanOf(p);
  const cos = Math.cos(s.yaw), sin = Math.sin(s.yaw);
  const K = BRIDGE_SAG * s.len;
  // Deck height along the span, and its slope (d/dt) for the slats' tilt.
  const deckY = (t: number): number => lerp(a[1], b[1], t) - K * 4 * t * (1 - t);
  const slopeAt = (t: number): number => (b[1] - a[1]) - K * 4 * (1 - 2 * t);
  const midY = deckY(0.5);
  // The sway group sits on the middle of the deck, turned to the span: local x = across, local z = along.
  const sway = new THREE.Group();
  sway.name = 'bridge-sway';
  sway.position.set(lerp(a[0], b[0], 0.5), midY, lerp(a[2], b[2], 0.5));
  const along = (t: number): number => (t - 0.5) * s.horiz;

  const n = Math.max(1, Math.round(s.len / BRIDGE_SLAT));
  const seg = s.len / n;
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    const slat = sized(make('rope-bridge-slat', { damage: stage }), { x: BRIDGE_W, y: BRIDGE_SLAT_T, z: seg });
    slat.position.set(0, deckY(t) - midY, along(t));
    slat.rotation.x = -Math.atan2(slopeAt(t), s.horiz);
    if (stage === 2 && i % 3 === 2) slat.visible = false;
    sway.add(slat);
  }

  for (const side of [-1, 1]) {
    const hand: THREE.Vector3[] = [];
    const foot: THREE.Vector3[] = [];
    for (let k = 0; k <= SEGS; k++) {
      const t = k / SEGS;
      hand.push(new THREE.Vector3(side * HAND_SIDE, deckY(t) - midY + HAND_H, along(t)));
      foot.push(new THREE.Vector3(side * FOOT_SIDE, deckY(t) - midY - FOOT_DROP, along(t)));
    }
    sway.add(tube(hand, ROPE_R, ROPE_COLOR), tube(foot, ROPE_R, ROPE_COLOR));
  }
  root.add(sway);
  root.userData.sway = sway;

  // Four corner stakes, 0.4 m to either side of each end (static, not in the sway group).
  for (const e of [a, b]) {
    for (const side of [-1, 1]) {
      root.add(anchor('rope-anchor-stake', [
        e[0] + cos * side * BRIDGE_CORNER, e[1], e[2] - sin * side * BRIDGE_CORNER,
      ], BRIDGE_STAKE, stage));
    }
  }
}

export function buildLinePiece(p: Piece, t: Terrain, windRoll: number): THREE.Object3D {
  const root = new THREE.Group();
  root.userData.yaw = p.b ? spanOf(p).yaw : 0;
  root.userData.time = 0;
  if (!p.b) return root;
  const stage = wearStage(p);
  switch (p.kind) {
    case 'rope': buildRope(p, root, stage); break;
    case 'ropeBridge': buildBridge(p, root, stage); break;
    case 'zip': buildZip(p, root, stage); break;
    default: break;
  }
  // The sway starts from the current wind; updateLinePiece keeps it moving.
  updateLinePiece(root, p, windRoll, 0);
  return root;
}

export function updateLinePiece(obj: THREE.Object3D, p: Piece, windRoll: number, dt: number): void {
  const sway = obj.userData.sway as THREE.Object3D | undefined;
  if (!sway) return;
  const time = ((obj.userData.time as number) ?? 0) + dt;
  obj.userData.time = time;
  const roll = Math.max(-MAX_ROLL, Math.min(MAX_ROLL, windRoll * Math.sin(time * ROLL_FREQ)));
  // Roll about the span axis (local z), then turn to the span.
  sway.rotation.set(0, obj.userData.yaw as number, roll, 'YXZ');
}
