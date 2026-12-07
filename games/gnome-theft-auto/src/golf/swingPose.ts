// Golf swing pose: the gnome addresses the ball side-on, both hands on the club (a per-kind prefab: driver, iron,
// wedge, putter), swings back with the meter, whips through the ball and holds a high finish. The pure maths
// (swingAngles) is tested without a rendered model; createSwingPose wires it to a gnome model.
//
// How it is built: each pose is a key (body angles, right-hand spot, club direction) in the "stance frame" (the
// model object's own frame: +z toward the ball, +x toward the target, y up). The arms are solved straight to the
// hands (each arm pivot points at its hand spot and stretches a little to reach it), the legs stay planted under
// the bent body, and the club is placed on the hands, never below the ground.
import * as THREE from 'three';
import { buildGear, type GnomeModel } from '@lawn/gnome';
import { getPrefab } from '@lawn/prefabs';
import { resetParts } from '../anim/animator';
import type { AnimPose } from '../anim';
import type { ClubId } from '@lawn/golf';
import { CLUB_PREFAB, clubKind, type ClubKind, type RoundPhase } from './types';

/** Seconds the whole follow-through takes (downswing, through the ball, the held finish, easing back to address). */
export const FOLLOW_S = 1.1;
export const BACKSWING_S = 0.35;
const DOWN_S = 0.12, THROUGH_S = 0.18, HOLD_S = 0.5;
const READY_S = 0.35;
/** Metres from the ball to the gnome's feet at address (across the target line). */
export const STANCE_BACK = 0.55;
const ARM_LEN = 0.32;
/** The held club is fattened across its shaft so it reads at golf-camera distance. */
const THICK = 1.6;
const MAX_REACH = 1.7;
const HIP = new THREE.Vector3(0, 0.3, 0);
const SHOULDER_R = new THREE.Vector3(-0.27, 0.62, 0);
const SHOULDER_L = new THREE.Vector3(0.27, 0.62, 0);
// local on purpose: Math.max(0, Math.min(1, k)) nests the other way round from the shared clamp01
const clamp01 = (k: number): number => Math.max(0, Math.min(1, k));
const ease = (k: number): number => { const c = clamp01(k); return c * c * (3 - 2 * c); };

type V3 = [number, number, number];
/** The arm, leg and body angles plus what the club needs. Positions are in the stance frame. */
export type SwingAngles = AnimPose & {
  armL: V3; armR: V3; body: V3; legL: V3; legR: V3;
  /** Arm stretch (scale.y) to reach the hands. */
  reachL: number; reachR: number;
  /** Where the rig sits (the hips stay over the feet while the body bends and turns). */
  rigPos: V3;
  /** The right hand (on the grip) and the club head's lowest point. */
  hand: V3; head: V3;
};

/** Per kind: the prefab's grip height, the scale it is held at and how far the shaft leans at address (radians). */
const KINDS: Readonly<Record<ClubKind, { grip: number; scale: number; lean: number }>> = {
  driver: { grip: 0.9, scale: 0.52, lean: 0.36 },
  iron: { grip: 0.8, scale: 0.58, lean: 0.42 },
  wedge: { grip: 0.66, scale: 0.62, lean: 0.5 },
  putter: { grip: 0.6, scale: 0.72, lean: 0.35 },
};
/** The scale a club prefab is held at (the held prefab is shrunk to the gnome's reach). */
export function clubScale(kind: ClubKind): number { return KINDS[kind].scale; }

interface Key { body: V3; hR: THREE.Vector3; hL: THREE.Vector3; up: THREE.Vector3 }
interface Keys { carry: Key; address: Key; top: Key; impact: Key; finish: Key; len: number }

const rigMatrix = (body: V3, out = new THREE.Matrix4()): THREE.Matrix4 => {
  const R = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(body[0], body[1], body[2], 'XYZ'));
  const h = HIP.clone().applyMatrix4(R);
  return out.copy(R).setPosition(HIP.clone().sub(h));
};
const rigToStance = (body: V3, p: THREE.Vector3): THREE.Vector3 => p.clone().applyMatrix4(rigMatrix(body));

const keyCache = new Map<ClubKind, Keys>();
function keysFor(kind: ClubKind): Keys {
  const hit = keyCache.get(kind);
  if (hit) return hit;
  const k = KINDS[kind];
  const len = k.grip * k.scale;
  const P = new THREE.Vector3(-0.05, 0.045, STANCE_BACK); // the head's lowest point, just behind the ball
  const up = (lean: number, fwd: number): THREE.Vector3 => new THREE.Vector3(fwd, Math.cos(lean), -Math.sin(lean)).normalize();
  const mk = (body: V3, hR: THREE.Vector3, upV: THREE.Vector3): Key => ({ body, hR, up: upV, hL: hR.clone().addScaledVector(upV, 0.06) });
  const upA = up(k.lean, 0.1);
  const address = mk([0.45, 0, 0], P.clone().addScaledVector(upA, len), upA);
  const upI = up(k.lean * 0.8, 0.35);
  const impact = mk([0.45, kind === 'putter' ? 0 : 0.28, 0], P.clone().addScaledVector(upI, len), upI);
  const carry: Key = {
    body: [0, 0, 0], hR: new THREE.Vector3(-0.3, 0.32, 0.12), up: new THREE.Vector3(0, 0.5, -0.86).normalize(),
    hL: new THREE.Vector3(0.3, 0.3, 0.04),
  };
  let top: Key, finish: Key;
  if (kind === 'putter') {
    // A pendulum: the hands and the head swing back and through, the body stays put.
    const swung = (dx: number, dHead: number): Key => {
      const hand = address.hR.clone().add(new THREE.Vector3(dx, 0.02, 0));
      return mk([0.45, 0, 0], hand, hand.clone().sub(P.clone().add(new THREE.Vector3(dHead, 0.01, 0))).normalize());
    };
    top = swung(-0.1, -0.16);
    finish = swung(0.1, 0.16);
  } else {
    const tb: V3 = [0.35, -0.95, 0.05];
    top = mk(tb, rigToStance(tb, new THREE.Vector3(-0.12, 0.93, 0.15)), new THREE.Vector3(-0.85, 0.45, -0.1).normalize());
    const fb: V3 = [0.15, 1.0, -0.05];
    finish = mk(fb, rigToStance(fb, new THREE.Vector3(0, 0.86, 0.2)), new THREE.Vector3(0.35, 0.85, 0.4).normalize());
  }
  const keys = { carry, address, top, impact, finish, len };
  keyCache.set(kind, keys);
  return keys;
}

const lerpV = (a: THREE.Vector3, b: THREE.Vector3, k: number): THREE.Vector3 => a.clone().lerp(b, k);
const lerpB = (a: V3, b: V3, k: number): V3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
function blendKey(a: Key, b: Key, k: number): Key {
  return { body: lerpB(a.body, b.body, k), hR: lerpV(a.hR, b.hR, k), hL: lerpV(a.hL, b.hL, k), up: lerpV(a.up, b.up, k).normalize() };
}

/** The key for one moment. charge 0..1 is the backswing height; follow is seconds since the hit (or -1). */
function keyAt(keys: Keys, phase: RoundPhase, charge: number, follow: number): Key {
  const { address, top, impact, finish } = keys;
  const back = blendKey(address, top, ease(charge));
  if (follow >= 0) {
    if (follow < DOWN_S) return blendKey(back, impact, ease(follow / DOWN_S));
    if (follow < DOWN_S + THROUGH_S) return blendKey(impact, finish, ease((follow - DOWN_S) / THROUGH_S));
    if (follow < DOWN_S + THROUGH_S + HOLD_S) return finish;
    return blendKey(finish, address, ease((follow - DOWN_S - THROUGH_S - HOLD_S) / (FOLLOW_S - DOWN_S - THROUGH_S - HOLD_S)));
  }
  if (phase === 'swing') return back;
  return address;
}

/** Aim an arm pivot (hanging = -y) at a hand spot in the rig frame: Euler angles and the stretch to reach it. */
function armTo(shoulder: THREE.Vector3, hand: THREE.Vector3): { rot: V3; reach: number } {
  const d = hand.clone().sub(shoulder);
  const dist = Math.max(1e-4, d.length());
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), d.multiplyScalar(1 / dist));
  const e = new THREE.Euler().setFromQuaternion(q, 'XYZ');
  return { rot: [e.x, e.y, e.z], reach: Math.max(0.7, Math.min(MAX_REACH, dist / ARM_LEN)) };
}

/**
 * The arm, leg and body angles for one moment. charge 0..1 is the backswing height; follow is seconds since the hit
 * (or -1); ready 0..1 blends from carrying the club (0) to the address stance (1).
 */
export function swingAngles(phase: RoundPhase, charge: number, follow: number, kind: ClubKind = 'iron', ready = 1): SwingAngles {
  const keys = keysFor(kind);
  const e = ease(ready);
  const at = keyAt(keys, phase, clamp01(charge), follow);
  const k = e >= 1 ? at : blendKey(keys.carry, at, e);
  const M = rigMatrix(k.body);
  const inv = M.clone().invert();
  const toRig = (p: THREE.Vector3): THREE.Vector3 => p.clone().applyMatrix4(inv);
  // Lift the whole club when the head would dip under the ground.
  const hR = k.hR.clone();
  const hL = k.hL.clone();
  const head = hR.clone().addScaledVector(k.up, -keys.len);
  const lift = Math.max(0, 0.03 - head.y);
  if (lift > 0) { hR.y += lift; hL.y += lift; head.y += lift; }
  const aR = armTo(SHOULDER_R, toRig(hR));
  const aL = armTo(SHOULDER_L, toRig(hL));
  const qInv = new THREE.Quaternion().setFromRotationMatrix(inv);
  const leg = (side: number): V3 => {
    const q = qInv.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), side * 0.1 * e));
    const eu = new THREE.Euler().setFromQuaternion(q, 'XYZ');
    return [eu.x, eu.y, eu.z];
  };
  const pos = new THREE.Vector3().setFromMatrixPosition(M);
  return {
    armR: aR.rot, armL: aL.rot, body: k.body, legL: leg(1), legR: leg(-1),
    reachR: aR.reach, reachL: aL.reach, rigPos: [pos.x, pos.y, pos.z],
    hand: [hR.x, hR.y, hR.z], head: [head.x, head.y, head.z],
  };
}

/** The two tee markers of a hole (greens.ts places them 2 m either side of the first leg). */
export function teeMarkerSpots(h: { tee: { x: number; z: number }; path: readonly { x: number; z: number }[] }): { x: number; z: number }[] {
  const a = h.path[0], b = h.path[1];
  if (!a || !b) return [];
  const dx = b.x - a.x, dz = b.z - a.z;
  const len = Math.hypot(dx, dz) || 1;
  const px = -dz / len, pz = dx / len;
  return [-1, 1].map((side) => ({ x: h.tee.x + px * 2 * side, z: h.tee.z + pz * 2 * side }));
}

/** Push (x, z) away from any marker closer than `r` metres, along the line from the marker. */
export function nudgeOffMarkers(x: number, z: number, markers: readonly { x: number; z: number }[], r = 0.7): { x: number; z: number } {
  let ox = x, oz = z;
  for (const m of markers) {
    const dx = ox - m.x, dz = oz - m.z;
    const d = Math.hypot(dx, dz);
    if (d >= r) continue;
    if (d < 1e-6) { ox = m.x + r; continue; }
    ox = m.x + (dx / d) * r;
    oz = m.z + (dz / d) * r;
  }
  return { x: ox, z: oz };
}

/** HB2: where the gnome stands to address a ball at (bx, bz) aimed along aimYaw, and the yaw it faces. A right-handed
 *  side-on stance: facing aimYaw - PI/2 (the target on its left), STANCE_BACK metres back from the ball, so the ball is
 *  in front of its feet and the club head rests just behind the ball. */
export function stanceSpot(bx: number, bz: number, aimYaw: number): { x: number; z: number; yaw: number } {
  const yaw = aimYaw - Math.PI / 2;
  return { x: bx - Math.sin(yaw) * STANCE_BACK, z: bz - Math.cos(yaw) * STANCE_BACK, yaw };
}

export interface SwingPose {
  /** Every frame while a round is on: pose by phase; charge 0..1 is the meter. Holds the club for `club` (HB2; the
   *  iron when left out). */
  apply(model: GnomeModel, phase: RoundPhase, charge: number, dt: number, club?: ClubId): void;
  /** The ball was hit: play the follow-through. */
  swing(): void;
  /** Put the arms back and drop the club (the round ended). */
  clear(model: GnomeModel): void;
}

export function createSwingPose(): SwingPose {
  let holder: THREE.Object3D | null = null;
  let heldKind: ClubKind | null = null;
  let ready = 0;
  let follow = -1;
  let charge = 0;
  let hitCharge = 0;
  const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3();
  const FWD = new THREE.Vector3(0, 0, 1);
  const basis = new THREE.Matrix4();
  const qBasis = new THREE.Quaternion();
  const qRig = new THREE.Quaternion();
  const qLeg = new THREE.Quaternion();
  const eul = new THREE.Euler();

  function hold(model: GnomeModel, kind: ClubKind): void {
    if (holder && heldKind === kind && holder.parent === model.rig) return;
    holder?.removeFromParent();
    holder = null;
    const id = getPrefab(CLUB_PREFAB[kind]) ? CLUB_PREFAB[kind] : 'golf-club';
    try { holder = buildGear('hand', id); } catch { holder = null; }
    heldKind = kind;
    if (holder) { holder.visible = true; model.rig.add(holder); }
  }

  return {
    apply(model, phase, charge01, dt, club) {
      const kind = clubKind(club ?? '7I');
      hold(model, kind);
      if (follow >= 0) { follow += dt; if (follow > FOLLOW_S) follow = -1; }
      // The backswing follows the meter (smoothed a little); after the hit it stays where the hit left it.
      if (phase === 'swing' && follow < 0) { charge += (clamp01(charge01) - charge) * Math.min(1, dt / 0.06); hitCharge = charge; }
      else if (phase !== 'swing' && follow < 0) { charge = 0; hitCharge = 0; }
      const carrying = phase === 'walk' && follow < 0;
      if (carrying || phase === 'holed' || phase === 'done') ready = Math.max(0, ready - dt / READY_S);
      else ready = Math.min(1, ready + dt / READY_S);
      const a = swingAngles(phase, follow >= 0 ? hitCharge : charge, follow, kind, ready);
      const e = ease(ready);
      model.arms.right.rotation.set(a.armR[0], a.armR[1], a.armR[2]);
      model.arms.left.rotation.set(a.armL[0], a.armL[1], a.armL[2]);
      model.arms.right.scale.y = a.reachR;
      model.arms.left.scale.y = a.reachL;
      model.rig.rotation.set(a.body[0], a.body[1], a.body[2]);
      model.rig.position.x = a.rigPos[0];
      model.rig.position.z = a.rigPos[2];
      if (e > 0) {
        model.rig.position.y = a.rigPos[1];
        for (const [leg, ang] of [[model.legs?.left, a.legL], [model.legs?.right, a.legR]] as const) {
          if (!leg) continue;
          // From whatever the walk cycle gave the leg to planted under the bent body.
          qLeg.setFromEuler(eul.set(leg.rotation.x, 0, 0));
          leg.quaternion.copy(qLeg.slerp(new THREE.Quaternion().setFromEuler(eul.set(ang[0], ang[1], ang[2], 'XYZ')), e));
        }
      } else if (model.legs) {
        model.legs.left.rotation.set(model.legs.left.rotation.x, 0, 0);
        model.legs.right.rotation.set(model.legs.right.rotation.x, 0, 0);
      }
      if (!holder) return;
      // The club: shaft from the head up through the hand, the blade's long side across the line to the ball.
      model.rig.updateMatrix();
      const inv = model.rig.matrix.clone().invert();
      Y.set(a.hand[0] - a.head[0], a.hand[1] - a.head[1], a.hand[2] - a.head[2]).normalize();
      Z.copy(FWD).addScaledVector(Y, -FWD.dot(Y));
      if (Z.lengthSq() < 1e-6) Z.set(1, 0, 0);
      Z.normalize();
      X.crossVectors(Y, Z);
      qBasis.setFromRotationMatrix(basis.makeBasis(X, Y, Z));
      qRig.setFromRotationMatrix(inv);
      holder.quaternion.copy(qRig).multiply(qBasis);
      holder.position.set(a.hand[0], a.hand[1], a.hand[2]).applyMatrix4(inv);
      const s = clubScale(kind);
      holder.scale.set(s * THICK, s, s * THICK);
    },
    swing() { follow = 0; hitCharge = charge; },
    clear(model) {
      resetParts(model, ['armL', 'armR', 'legL', 'legR', 'body']);
      model.arms.left.scale.y = 1;
      model.arms.right.scale.y = 1;
      model.rig.position.x = 0;
      model.rig.position.z = 0;
      for (const leg of [model.legs?.left, model.legs?.right]) leg?.rotation.set(leg.rotation.x, 0, 0);
      holder?.removeFromParent();
      holder = null; heldKind = null;
      ready = 0; follow = -1; charge = 0; hitCharge = 0;
    },
  };
}
