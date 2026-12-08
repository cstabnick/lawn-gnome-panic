// Agents as gnomes, goblins, Hatless and animals (crowd LOD beyond 60 m). E4.4.
// Tiers: within 60 m a full @lawn/gnome model; 60..400 m a createGnomeLod stand-in; animals within 250 m only.
import * as THREE from 'three';
import { createGnomeLod, type GnomeLod, type GnomeLook, type GnomeModel, type PlayerState } from '@lawn/gnome';
import { buildPrefab } from '@lawn/prefabs';
import type { AgentSnap } from '../game/types';
import { FOLK_GOBLIN } from '../game/types';
import { KIND_ANIMAL, KIND_HUMAN, KIND_ZOMBIE } from '../world/stream/types';
import { disposeAgentGnome, goblinLook, hatlessLook, makeAgentGnome, npcLook, GNOME_HEIGHT } from './agentLooks';
import { createAnimPlayer } from './animPlayer';
import type { ReactionId } from '../combat/types';

export const FULL_RADIUS_M = 60;
const TIER_HYSTERESIS_M = 10;
export const LOD_RADIUS_M = 400;
const ANIMAL_RADIUS_M = 250;
const FULL_BUILDS_PER_UPDATE = 6;
const MAX_VISIBLE_GNOMES = 600;
const SMOOTH_RATE = 12;
const SNAP_DIST_M = 8;
const MOVE_EPS = 0.05; // m/s; below this an agent counts as standing
const GOBLIN_HEIGHT_MUL = 0.9;
const KIND_DEAD = 0;
const FLASH_S = 0.12; // white hit flash on full models
const TILT_RAD = 0.5; // cheap far-tier flinch: tilt and return
const TILT_S = 0.25;
const KNOCKDOWN_TILT_RAD = 1.2;
const KNOCKDOWN_S = 0.6;

/** Animal species (AgentSnap.sub): 0 deer, 1 wolf, 2 boar. Lengths in metres, nose to tail. */
const SPECIES_LENGTH = [1.4, 0.9, 0.8] as const;
const SPECIES_COLOUR = [0x8b5e3c, 0x6b6660, 0x4a3a2c] as const;
const DEER_PREFAB = 'deer-hind';

type Tier = 'full' | 'lod';

/** What an agent's view is built from. animate() gets the pose the model expects. */
interface Body {
  object: THREE.Object3D;
  animate(p: Pose, dt: number): void;
  dispose(): void;
  /** Plays a hit reaction (flinch, stagger, knockdown, Hatless lunge or swipe). (dirX, dirZ) is the push direction. */
  react?(r: ReactionId, dirX: number, dirZ: number): void;
}
interface Pose { speed: number; yaw: number; vx: number; vz: number }

interface Rec {
  uid: number;
  kind: number;
  sub: number;
  folk: number;
  infection: number;
  /** Current position (scene metres) and the latest kernel target. */
  x: number; z: number; tx: number; tz: number;
  /** Velocity in m/s (scene axes) and yaw (kept while standing still). */
  vx: number; vz: number; speed: number; yaw: number;
  stage: number;
  tier: Tier;
  /** Look key: a change (moss stage bucket) rebuilds the body. */
  key: string;
  body: Body | null;
  dist: number;
}

const _pos = new THREE.Vector3();
const _vel = new THREE.Vector3();
const _cam = new THREE.Vector3();
const _pose: PlayerState = {
  position: _pos, velocity: _vel, facing: 0, grounded: true, jumpsUsed: 0,
};

// ---- Animal bodies ---------------------------------------------------------------------------------------------

const animalProto = new Map<number, THREE.Object3D>();
let standInGeo: THREE.BoxGeometry | null = null;
const standInMats = new Map<number, THREE.MeshStandardMaterial>();

/** A box animal at the species length (fallback when a species has no prefab). */
function standInAnimal(sub: number): THREE.Group {
  const L = SPECIES_LENGTH[sub] ?? SPECIES_LENGTH[0];
  standInGeo ??= new THREE.BoxGeometry(1, 1, 1);
  const mat = standInMats.get(sub) ?? new THREE.MeshStandardMaterial({ color: SPECIES_COLOUR[sub] ?? 0x8b5e3c, roughness: 0.9 });
  standInMats.set(sub, mat);
  const g = new THREE.Group();
  const legH = L * 0.3;
  const body = new THREE.Mesh(standInGeo, mat);
  body.scale.set(L * 0.3, L * 0.4, L * 0.7);
  body.position.set(0, legH + L * 0.2, 0);
  const head = new THREE.Mesh(standInGeo, mat);
  head.scale.set(L * 0.22, L * 0.22, L * 0.3);
  head.position.set(0, legH + L * 0.4, L * 0.55);
  g.add(body, head);
  return g;
}

/** Deer use the prefab (scaled to length); wolves and boars the stand-in. Built once per species, then cloned. */
function animalPrototype(sub: number): THREE.Object3D {
  const cached = animalProto.get(sub);
  if (cached) return cached;
  let proto: THREE.Object3D = standInAnimal(sub);
  if (sub === 0) {
    try {
      const prefab = buildPrefab(DEER_PREFAB);
      const holder = new THREE.Group();
      holder.add(prefab);
      holder.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(holder);
      const size = box.getSize(new THREE.Vector3());
      const len = Math.max(size.x, size.z);
      if (len > 0) {
        const s = SPECIES_LENGTH[0] / len;
        prefab.scale.setScalar(s);
        holder.updateMatrixWorld(true);
        prefab.position.y -= new THREE.Box3().setFromObject(holder).min.y;
      }
      proto = holder;
    } catch {
      // No deer prefab available: keep the stand-in.
    }
  }
  proto.traverse((o) => {
    if (o instanceof THREE.Mesh) o.castShadow = false;
  });
  animalProto.set(sub, proto);
  return proto;
}

/**
 * Cheap far-tier reaction: the holder (the scene object) tilts about a world-horizontal axis perpendicular to the push,
 * out and back over the reaction's time. Kept on the holder so yaw on the inner groups does not fight it.
 */
interface Tilt { start(r: ReactionId, dirX: number, dirZ: number): void; step(obj: THREE.Object3D, dt: number): void }
function makeTilt(): Tilt {
  const axis = new THREE.Vector3(1, 0, 0);
  let t = -1; // seconds into the tilt; -1 = idle
  let dur = TILT_S;
  let max = TILT_RAD;
  return {
    start(r, dirX, dirZ) {
      const big = r === 'react-knockdown';
      max = big ? KNOCKDOWN_TILT_RAD : TILT_RAD;
      dur = big ? KNOCKDOWN_S : TILT_S;
      const len = Math.hypot(dirX, dirZ);
      // Axis = up x dir: a positive turn about it moves the top toward dir (the body falls the way it was pushed).
      if (len > 1e-6) axis.set(dirZ / len, 0, -dirX / len);
      else axis.set(1, 0, 0);
      t = 0;
    },
    step(obj, dt) {
      if (t < 0) return;
      t += dt;
      const u = Math.min(1, t / dur);
      if (u >= 1) {
        t = -1;
        obj.quaternion.identity();
        return;
      }
      obj.quaternion.setFromAxisAngle(axis, max * Math.sin(Math.PI * u));
    },
  };
}

function animalBody(sub: number): Body {
  const holder = new THREE.Group();
  const yawed = new THREE.Group();
  const inner = new THREE.Group();
  inner.add(animalPrototype(sub).clone(true));
  yawed.add(inner);
  holder.add(yawed);
  let phase = 0;
  const tilt = makeTilt();
  return {
    object: holder,
    animate(p, dt) {
      yawed.rotation.y = p.yaw;
      if (p.speed > MOVE_EPS) {
        phase += dt * p.speed * 4;
        inner.position.y = 0.04 * Math.abs(Math.sin(phase));
      } else {
        inner.position.y = 0;
      }
      tilt.step(holder, dt);
    },
    react(r, dirX, dirZ) { tilt.start(r, dirX, dirZ); },
    dispose() { /* shared geometry and materials; the prototype is freed in dispose() */ },
  };
}

// ---- Gnome bodies ----------------------------------------------------------------------------------------------

function variantKey(r: Rec): string {
  return `${r.kind}|${r.folk}|${Math.round(r.stage * 10)}`;
}

/** Materials of every mesh under root that carry an emissive colour, with their resting emissive (read once). */
function emissiveMats(root: THREE.Object3D): Array<{ mat: THREE.Material & { emissive: THREE.Color }; base: THREE.Color }> {
  const out: Array<{ mat: THREE.Material & { emissive: THREE.Color }; base: THREE.Color }> = [];
  const seen = new Set<THREE.Material>();
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      if (seen.has(m)) continue;
      seen.add(m);
      const e = (m as { emissive?: unknown }).emissive;
      if (e instanceof THREE.Color) out.push({ mat: m as THREE.Material & { emissive: THREE.Color }, base: e.clone() });
    }
  });
  return out;
}

/**
 * Pose for a model: the model faces +z at yaw 0, so its facing is the yaw and its velocity is in world space.
 * Gnome materials are made per model (makeAgentGnome, disposed by disposeAgentGnome), so the hit flash writes them in place.
 */
function fullBody(model: GnomeModel): Body {
  const player = createAnimPlayer(model);
  const flashMats = emissiveMats(model.object);
  let flashLeft = 0; // seconds of white flash left
  let flashing = false;
  const restore = (): void => {
    for (const f of flashMats) f.mat.emissive.copy(f.base);
    flashing = false;
  };
  return {
    object: model.object,
    animate(p, dt) {
      _pos.copy(model.object.position);
      _vel.set(p.vx, 0, p.vz);
      _pose.facing = p.yaw;
      model.update(_pose, dt);
      player.update(dt);
      if (flashLeft > 0) {
        flashLeft -= dt;
        if (flashLeft > 0) {
          const k = flashLeft / FLASH_S;
          for (const f of flashMats) f.mat.emissive.setRGB(k, k, k);
          flashing = true;
        } else if (flashing) {
          restore();
        }
      }
    },
    react(r) {
      player.play(r, { speed: 1 });
      if (r === 'react-flinch' || r === 'react-stagger' || r === 'react-knockdown') flashLeft = FLASH_S;
    },
    dispose() { disposeAgentGnome(model); },
  };
}

let lodOk = true;
function lodBody(look: GnomeLook, hatless: boolean, scale: number): Body | null {
  if (!lodOk) return null;
  let lod: GnomeLod;
  try {
    lod = createGnomeLod(look, { hatless });
  } catch {
    // The LOD is not built yet (E4.7): stop asking and fall back to full models.
    lodOk = false;
    return null;
  }
  lod.object.scale.setScalar(scale);
  const holder = new THREE.Group();
  holder.add(lod.object);
  const tilt = makeTilt();
  return {
    object: holder,
    animate(p, dt) {
      lod.object.rotation.y = p.yaw;
      lod.update(p.speed, dt);
      tilt.step(holder, dt);
    },
    react(r, dirX, dirZ) { tilt.start(r, dirX, dirZ); },
    dispose() { lod.dispose(); },
  };
}

function lookFor(r: Rec): GnomeLook {
  if (r.kind === KIND_ZOMBIE) return hatlessLook(r.uid);
  if (r.folk === FOLK_GOBLIN) return goblinLook(r.uid);
  return npcLook(r.uid);
}

function buildGnomeFull(r: Rec): Body {
  const look = lookFor(r);
  if (r.kind === KIND_ZOMBIE) {
    return fullBody(makeAgentGnome(look, { hatless: true, stage: r.stage, hideHat: true }));
  }
  if (r.folk === FOLK_GOBLIN) {
    return fullBody(makeAgentGnome(look, { ears: true, hideHat: true, heightMul: GOBLIN_HEIGHT_MUL }));
  }
  return fullBody(makeAgentGnome(look, { stage: r.stage, hideHat: r.stage > 0.5 }));
}

function buildGnomeLod(r: Rec): Body | null {
  const scale = r.folk === FOLK_GOBLIN && r.kind !== KIND_ZOMBIE ? GOBLIN_HEIGHT_MUL : 1;
  return lodBody(lookFor(r), r.kind === KIND_ZOMBIE, scale);
}

/** Moss stage: Hatless are mostly full moss; infected humans grow into it (hat stays on until past half). */
function stageFor(kind: number, infection: number): number {
  if (kind === KIND_ZOMBIE) return 0.8 + 0.2 * (infection / 255);
  if (kind === KIND_HUMAN && infection > 0) return (infection / 255) * 0.6;
  return 0;
}

function isDead(s: AgentSnap): boolean {
  return s.hp <= 0 || s.kind === KIND_DEAD;
}

export function createAgentsView(scene: THREE.Scene, heightAt: (x: number, z: number) => number): {
  update(snaps: AgentSnap[], dt: number, camera: THREE.Camera): void;
  react(uid: number, r: ReactionId, dirX: number, dirZ: number): void;
  dispose(): void;
} {
  const recs = new Map<number, Rec>();

  function dropBody(r: Rec): void {
    if (!r.body) return;
    scene.remove(r.body.object);
    r.body.dispose();
    r.body = null;
  }

  function setBody(r: Rec, body: Body | null, tier: Tier): void {
    dropBody(r);
    if (!body) return;
    body.object.userData.agentUid = r.uid;
    body.object.userData.tier = r.kind === KIND_ANIMAL ? 'animal' : tier;
    body.object.traverse((o) => {
      if (o instanceof THREE.Mesh) o.castShadow = false;
    });
    scene.add(body.object);
    r.body = body;
    r.tier = tier;
  }

  return {
    update(snaps, dt, camera) {
      camera.getWorldPosition(_cam);

      // 1. Index the living snaps; create or refresh their records.
      const seenNow = new Set<number>();
      for (const s of snaps) {
        if (isDead(s)) continue;
        seenNow.add(s.uid);
        // Snaps are already scene-local metres and m/s (see play/snaps.ts, net/codec.ts worldToSnap): no TILE_M here.
        const X = s.x, Z = s.y;
        let r = recs.get(s.uid);
        if (!r) {
          r = {
            uid: s.uid, kind: s.kind, sub: s.sub, folk: s.folk, infection: s.infection,
            x: X, z: Z, tx: X, tz: Z, vx: 0, vz: 0, speed: 0, yaw: 0,
            stage: 0, tier: 'full', key: '', body: null, dist: 0,
          };
          recs.set(s.uid, r);
        }
        r.kind = s.kind; r.sub = s.sub; r.folk = s.folk; r.infection = s.infection;
        r.tx = X; r.tz = Z;
        r.vx = s.vx; r.vz = s.vy;
        r.speed = Math.hypot(r.vx, r.vz);
        if (r.speed > MOVE_EPS) r.yaw = Math.atan2(r.vx, r.vz);
        r.stage = stageFor(s.kind, s.infection);
      }

      // 2. Remove agents no longer in the snaps (dead, put down, or gone).
      for (const [uid, r] of recs) {
        if (seenNow.has(uid)) continue;
        dropBody(r);
        recs.delete(uid);
      }

      // 3. Smooth each position toward its target, set Y from the ground, measure distance to the camera.
      const alpha = 1 - Math.exp(-dt * SMOOTH_RATE);
      for (const r of recs.values()) {
        const ddx = r.tx - r.x, ddz = r.tz - r.z;
        if (Math.hypot(ddx, ddz) > SNAP_DIST_M) {
          r.x = r.tx; r.z = r.tz;
        } else {
          r.x += ddx * alpha; r.z += ddz * alpha;
        }
        const y = heightAt(r.x, r.z);
        r.dist = Math.hypot(r.x - _cam.x, y - _cam.y, r.z - _cam.z);
      }

      // 4. Candidates, nearest first. Gnomes cap at MAX_VISIBLE_GNOMES within LOD_RADIUS_M; animals within ANIMAL_RADIUS_M.
      const list = [...recs.values()].sort((a, b) => a.dist - b.dist);
      let gnomesShown = 0;
      let budget = FULL_BUILDS_PER_UPDATE;
      for (const r of list) {
        const isAnimal = r.kind === KIND_ANIMAL;
        const limit = isAnimal ? ANIMAL_RADIUS_M : LOD_RADIUS_M;
        if (r.dist > limit || (!isAnimal && gnomesShown >= MAX_VISIBLE_GNOMES)) {
          dropBody(r);
          continue;
        }
        if (!isAnimal) gnomesShown++;

        // Animals: one body per species-agnostic instance; rebuilt only when first shown.
        if (isAnimal) {
          if (!r.body) setBody(r, animalBody(r.sub), 'full');
          r.body!.object.position.set(r.x, heightAt(r.x, r.z), r.z);
          r.body!.animate({ speed: r.speed, yaw: r.yaw, vx: r.vx, vz: r.vz }, dt);
          continue;
        }

        // Gnomes: hysteresis on the tier switch.
        const half = TIER_HYSTERESIS_M / 2;
        const wantFull = r.body
          ? (r.tier === 'full' ? r.dist < FULL_RADIUS_M + half : r.dist < FULL_RADIUS_M - half)
          : r.dist < FULL_RADIUS_M;
        const key = variantKey(r);
        const stale = !r.body || r.key !== key || (r.tier === 'full') !== wantFull;
        if (stale) {
          if (wantFull) {
            if (budget > 0) {
              budget--;
              setBody(r, buildGnomeFull(r), 'full');
              r.key = key;
            } else if (!r.body) {
              continue; // out of build budget this frame: appears next update
            }
          } else {
            const lod = buildGnomeLod(r);
            if (lod) {
              setBody(r, lod, 'lod');
              r.key = key;
            } else if (budget > 0) {
              // The LOD is not available yet: a full model stands in for the far tier.
              budget--;
              setBody(r, buildGnomeFull(r), 'lod');
              r.key = key;
            } else if (!r.body) {
              continue;
            }
          }
        }
        if (!r.body) continue;
        r.body.object.position.set(r.x, heightAt(r.x, r.z), r.z);
        r.body.animate({ speed: r.speed, yaw: r.yaw, vx: r.vx, vz: r.vz }, dt);
      }

    },

    react(uid, r, dirX, dirZ) {
      const rec = recs.get(uid);
      if (!rec) return;
      // A hit turns the agent to face its attacker (the push comes from the source, so the source is -dir).
      if (r.startsWith('react-') && (dirX !== 0 || dirZ !== 0)) rec.yaw = Math.atan2(-dirX, -dirZ);
      // No body yet: the reaction is dropped (not queued); the agent appears without it.
      rec.body?.react?.(r, dirX, dirZ);
    },

    dispose() {
      for (const r of recs.values()) dropBody(r);
      recs.clear();
      for (const proto of animalProto.values()) {
        proto.traverse((o) => {
          if (o instanceof THREE.Mesh) {
            o.geometry.dispose();
            const mats = Array.isArray(o.material) ? o.material : [o.material];
            mats.forEach((m) => m.dispose());
          }
        });
      }
      animalProto.clear();
    },
  };
}
