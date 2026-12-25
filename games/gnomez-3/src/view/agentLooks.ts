// Forked from games/dayg/src/scene/gnomes.ts (mossify, hatlessLook, npcLook, makeGnome); keep in step by hand.
// Looks and model builders for the crowd: gnomes, goblins and Hatless (mossy zombie gnomes). Built on @lawn/gnome only.
import * as THREE from 'three';
import { createGnomeModel, type GnomeLook, type GnomeModel } from '@lawn/gnome';

/** Scene height of a full-size gnome in metres (DayG's GNOME_HEIGHT). */
export const GNOME_HEIGHT = 1.7;
const MOSS = 0x7d8b6a;
const MOSS_DARK = 0x56614a;

// Earthy palettes for the people of the Fencelands (DayG's, kept in step by hand).
const HATS = [0x8a3b2e, 0x6f7d66, 0x9a7b3c, 0x5b4a6e, 0x7a4f2a, 0x4e6a5a, 0xa0623a, 0x6b5b3e, 0x8c8470, 0x3f5470];
const COATS = [0x7a6248, 0x5e6b4a, 0x8b6f47, 0x4f5a62, 0x6d4c3d, 0x9a8a6a, 0x5a4a3a, 0x6a7258, 0x7d5a44, 0x4a5246];
const TROUSERS = [0x4a3b2c, 0x3d4436, 0x5a4b3a, 0x33393e, 0x5c4a34, 0x463a30, 0x3e4a3c, 0x55483e, 0x2f3530];
const SKINS = [0xe8b88a, 0xf1c27d, 0xd9a273, 0xc68e5e, 0xa86f48, 0x8a5a3a];
const BOOTS = [0x2a2420, 0x3b2e22, 0x4a3a2a, 0x222222, 0x35302a];
const BEARDS: (number | null)[] = [0xf2f2ee, 0xdedad0, 0xb8b0a0, 0x8a7a66, 0x5a4a3a, 0xc9b38a, null];
const HAIRS = [0x5a4a3a, 0x8a6a44, 0xc9b38a, 0x3a2e24, 0xb0a898];
/** Goblin skin: the green-grey family (0x7fa05a). */
const GOBLIN_SKINS = [0x7fa05a, 0x8aa864, 0x6f8f50, 0x9aa86a];

/** Small seeded generator (mulberry32) so a seed always gives the same gnome. */
function seeded(seed: number): () => number {
  let a = (Math.floor(seed) ^ 0x9e3779b9) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pick = <T>(list: readonly T[], r: () => number): T => list[Math.floor(r() * list.length) % list.length];

/** A townsperson look, deterministic from the agent uid. */
export function npcLook(seed: number): GnomeLook {
  const r = seeded(seed);
  const hat = pick(HATS, r), shirt = pick(COATS, r), pants = pick(TROUSERS, r);
  const skin = pick(SKINS, r), boots = pick(BOOTS, r);
  const beard = pick(BEARDS, r);
  const hair = beard === null || r() < 0.2 ? { color: pick(HAIRS, r), style: 'pigtails' as const } : null;
  return { hat, shirt, pants, skin, boots, beard, hair, freckles: r() < 0.2, dress: r() < 0.15, glasses: r() < 0.15, bowlCut: null };
}

const _a = new THREE.Color();
const _b = new THREE.Color();
function lerpHex(hex: number, toward: number, t: number): number {
  return _a.setHex(hex).lerp(_b.setHex(toward), t).getHex();
}

/** npcLook(seed) with every colour lerped 50% toward grey-green. */
export function hatlessLook(seed: number): GnomeLook {
  const l = npcLook(seed);
  const g = (hex: number): number => lerpHex(hex, MOSS, 0.5);
  return {
    ...l, hat: g(l.hat), shirt: g(l.shirt), pants: g(l.pants), skin: g(l.skin), boots: g(l.boots),
    beard: l.beard === null ? null : g(l.beard), hair: l.hair ? { ...l.hair, color: g(l.hair.color) } : null,
  };
}

/** A goblin: no hat, green-grey skin, no beard or hair (the pointed ears come from makeAgentGnome). */
export function goblinLook(seed: number): GnomeLook {
  const r = seeded(seed ^ 0x6b0b1e);
  const l = npcLook(seed);
  return { ...l, skin: pick(GOBLIN_SKINS, r), beard: null, hair: null, glasses: false, freckles: false, dress: false };
}

let scaleFactor = 0;
/** Uniform scale that makes a bare model GNOME_HEIGHT tall; measured once and cached. */
function measureScale(): number {
  if (scaleFactor > 0) return scaleFactor;
  const ref = createGnomeModel(npcLook(1));
  ref.object.updateMatrixWorld(true);
  const h = new THREE.Box3().setFromObject(ref.object, true).getSize(new THREE.Vector3()).y;
  scaleFactor = h > 0 ? GNOME_HEIGHT / h : 1;
  ref.object.traverse((o) => {
    if (o instanceof THREE.Mesh) o.geometry.dispose();
  });
  return scaleFactor;
}

const ARMS_FORWARD = 0.45; // Hatless: arms hang slightly forward (rad)
const SHARED_GEO = new WeakSet<THREE.BufferGeometry>();
const SHARED_MAT = new WeakSet<THREE.Material>();
let clumpGeo: THREE.SphereGeometry | null = null;
let clumpMats: THREE.MeshStandardMaterial[] | null = null;
let earGeo: THREE.ConeGeometry | null = null;

/** Moss clump spots (model units, before the scale): x, y, z, size. Stage picks how many of the first ones show. */
const SPOTS: [number, number, number, number][] = [
  [0.04, 0.96, -0.02, 1.2], [-0.09, 0.93, 0.05, 0.8], [0.2, 0.66, 0.02, 1.1], [-0.21, 0.67, -0.03, 0.9],
  [0.13, 0.69, -0.08, 0.7], [0.1, 0.9, -0.1, 0.9], [-0.06, 0.84, -0.15, 0.8],
];

/**
 * Tints the body toward moss and adds clumps. stage 0..1: more clumps and a stronger tint as it rises.
 * hideHat: take the hat off (and the customizer head slot with it).
 */
function mossify(model: GnomeModel, stage: number, hideHat: boolean): void {
  if (hideHat) {
    if (model.hat) model.hat.visible = false;
    model.setEquipmentOverride?.('head', true);
  }
  const moss = new THREE.Color(MOSS);
  const k = 0.15 + 0.4 * stage;
  const cloned = new Map<THREE.Material, THREE.Material>();
  model.object.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const tint = (m: THREE.Material): THREE.Material => {
      let c = cloned.get(m);
      if (!c) {
        c = m.clone();
        const col = (c as THREE.Material & { color?: THREE.Color }).color;
        if (col instanceof THREE.Color) col.lerp(moss, k);
        cloned.set(m, c);
      }
      return c;
    };
    o.material = Array.isArray(o.material) ? o.material.map(tint) : tint(o.material);
  });
  clumpGeo ??= new THREE.SphereGeometry(0.06, 8, 6);
  clumpMats ??= [
    new THREE.MeshStandardMaterial({ color: MOSS, roughness: 1 }),
    new THREE.MeshStandardMaterial({ color: MOSS_DARK, roughness: 1 }),
  ];
  SHARED_GEO.add(clumpGeo);
  clumpMats.forEach((m) => SHARED_MAT.add(m));
  const n = Math.max(1, Math.min(SPOTS.length, Math.round(2 + 5 * stage)));
  SPOTS.slice(0, n).forEach(([x, y, z, s], i) => {
    const clump = new THREE.Mesh(clumpGeo!, clumpMats![i % 2]);
    clump.position.set(x, y, z);
    clump.scale.set(s, s * 0.5, s);
    clump.castShadow = false;
    model.rig.add(clump);
  });
}

/** Two small cones on the head rig. Stopgap for goblin ears (no ear slot in @lawn/gnome); a prefab head item `gz3-goblin-ears` may replace it. */
function addGoblinEars(model: GnomeModel, skin: number): void {
  earGeo ??= new THREE.ConeGeometry(0.035, 0.12, 6);
  SHARED_GEO.add(earGeo);
  const mat = new THREE.MeshStandardMaterial({ color: skin, roughness: 0.8 });
  for (const side of [1, -1]) {
    const ear = new THREE.Mesh(earGeo, mat);
    ear.position.set(side * 0.11, 0.93, 0);
    ear.rotation.z = -side * (Math.PI / 2 - 0.3);
    ear.castShadow = false;
    model.rig.add(ear);
  }
}

export interface AgentGnomeOptions {
  /** Hatless (zombie): arms forward shamble. */
  hatless?: boolean;
  /** Moss stage 0..1 (0 = none). */
  stage?: number;
  /** Take the hat off. */
  hideHat?: boolean;
  /** Goblin pointed ears. */
  ears?: boolean;
  /** Height multiplier on GNOME_HEIGHT (goblins 0.9). */
  heightMul?: number;
}

/** A full model for one agent, scaled to GNOME_HEIGHT * heightMul. Shadows off. */
export function makeAgentGnome(look: GnomeLook, opts: AgentGnomeOptions = {}): GnomeModel {
  const model = createGnomeModel(look);
  model.object.scale.setScalar(measureScale() * (opts.heightMul ?? 1));
  model.object.traverse((o) => {
    if (o instanceof THREE.Mesh) o.castShadow = false;
  });
  if (opts.ears) addGoblinEars(model, look.skin);
  if (opts.stage !== undefined && opts.stage > 0) mossify(model, opts.stage, !!opts.hideHat);
  else if (opts.hideHat && model.hat) model.hat.visible = false;
  if (opts.hatless) {
    model.arms.left.rotation.x -= ARMS_FORWARD;
    model.arms.right.rotation.x -= ARMS_FORWARD;
    const baseUpdate = model.update.bind(model);
    model.update = (p, dt) => {
      // Undo last frame's offset first: the model lerps some poses from the current angle.
      model.arms.left.rotation.x += ARMS_FORWARD;
      model.arms.right.rotation.x += ARMS_FORWARD;
      baseUpdate(p, dt);
      model.arms.left.rotation.x -= ARMS_FORWARD;
      model.arms.right.rotation.x -= ARMS_FORWARD;
    };
  }
  return model;
}

/** Frees a model built by makeAgentGnome: its own geometry and cloned materials (shared clump and ear parts are kept). */
export function disposeAgentGnome(model: GnomeModel): void {
  model.object.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    if (!SHARED_GEO.has(o.geometry)) o.geometry.dispose();
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats) if (!SHARED_MAT.has(m)) m.dispose();
  });
}
