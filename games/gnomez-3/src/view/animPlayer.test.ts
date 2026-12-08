import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import type { AnimPose, AnimKey, AnimClip } from '../combat/types';
import { createAnimPlayer, type AnimRig } from './animPlayer';

// A test clip with every channel non-zero, so the player's deltas are really exercised whatever the real clip data is.
// The sampler is a plain linear interpolation of the keys (missing channels are 0).
vi.mock('../combat/anims', () => {
  const zero = (): AnimPose => ({ rArmX: 0, rArmZ: 0, lArmX: 0, lArmZ: 0, twist: 0, lean: 0, roll: 0, lunge: 0, dip: 0 });
  const testKeys: AnimKey[] = [
    { t: 0 },
    { t: 0.5, rArmX: -1.0, rArmZ: 0.4, lArmX: 0.5, lArmZ: -0.3, twist: 0.5, lean: 0.2, roll: -0.1, lunge: 0.1, dip: -0.05 },
    { t: 1 },
  ];
  const clip = (id: string, durationS: number): AnimClip => ({ id: id as AnimClip['id'], durationS, hitAt: 0.5, keys: testKeys });
  const CLIPS = { chop: clip('chop', 0.5), jab: clip('jab', 0.3) };
  const KEYS = ['rArmX', 'rArmZ', 'lArmX', 'lArmZ', 'twist', 'lean', 'roll', 'lunge', 'dip'] as const;
  function sampleClip(c: AnimClip, u: number, out: AnimPose = zero()): AnimPose {
    const keys = c.keys;
    let a = keys[0];
    let b = keys[keys.length - 1];
    for (let i = 0; i < keys.length - 1; i++) {
      if (u >= keys[i].t && u <= keys[i + 1].t) { a = keys[i]; b = keys[i + 1]; break; }
    }
    const k = b.t === a.t ? 0 : (u - a.t) / (b.t - a.t);
    for (const ch of KEYS) out[ch] = (a[ch] ?? 0) + ((b[ch] ?? 0) - (a[ch] ?? 0)) * k;
    return out;
  }
  return { CLIPS, sampleClip, zeroPose: zero };
});

const DT = 1 / 60;

function makeRig(): AnimRig {
  const rig = new THREE.Group();
  const left = new THREE.Group();
  const right = new THREE.Group();
  rig.position.set(0.1, 0.2, 0.3);
  rig.rotation.set(0.01, 0.02, 0.03);
  left.rotation.set(0.4, 0, 0.05);
  right.rotation.set(0.3, 0, -0.07);
  const object = new THREE.Group();
  return { rig, arms: { left, right }, object };
}

/** Every value the player is allowed to touch, as a flat list. */
function snapshot(r: AnimRig): number[] {
  return [
    r.rig.position.x, r.rig.position.y, r.rig.position.z,
    r.rig.rotation.x, r.rig.rotation.y, r.rig.rotation.z,
    r.arms.left.rotation.z, r.arms.right.rotation.z,
  ];
}

/** One frame of a stand-in model: it resets the arms' rotation.x to 0.3 (as the walk swing would), then the player runs. */
function frame(r: AnimRig, player: ReturnType<typeof createAnimPlayer>): void {
  r.arms.left.rotation.x = 0.3;
  r.arms.right.rotation.x = 0.3;
  r.object?.position.set(0, 0, 0); // model.update copies the player position in every frame
  player.update(DT);
}

function expectSnapshot(actual: number[], expected: number[]): void {
  expect(actual.length).toBe(expected.length);
  actual.forEach((v, i) => expect(Math.abs(v - expected[i])).toBeLessThanOrEqual(1e-9));
}

describe('createAnimPlayer', () => {
  it('applies the pose mid-clip, overriding the walk swing on the arm', () => {
    const r = makeRig();
    const player = createAnimPlayer(r);
    player.play('chop');
    // Run to the middle of the clip (0.25 s of 0.5 s).
    for (let i = 0; i < 15; i++) frame(r, player);
    expect(player.playing()).toBe('chop');
    expect(player.progress()).toBeGreaterThan(0.45);
    expect(player.progress()).toBeLessThan(0.55);
    // Full weight by now: the arm swing is the clip's, not the model's 0.3.
    expect(r.arms.right.rotation.x).toBeLessThan(-0.5);
    expect(r.arms.right.rotation.z).not.toBe(-0.07);
    expect(r.rig.rotation.y).not.toBe(0.02);
    expect(r.rig.position.z).toBe(0.3); // lunge goes on the root, not the rig
    expect(r.object!.position.z).not.toBe(0);
  });

  it('removes every offset once the clip ends, so the rig is back to its own values', () => {
    const r = makeRig();
    const before = snapshot(r);
    const player = createAnimPlayer(r);
    player.play('chop');
    for (let i = 0; i < 60 && player.playing(); i++) frame(r, player);
    expect(player.playing()).toBeNull();
    expect(player.progress()).toBe(0);
    expectSnapshot(snapshot(r), before);
  });

  it('restores the rig when play is called again mid-clip, and the new clip plays from its start', () => {
    const r = makeRig();
    const before = snapshot(r);
    const player = createAnimPlayer(r);
    player.play('chop');
    for (let i = 0; i < 20; i++) frame(r, player);
    player.play('jab');
    expect(player.playing()).toBe('jab');
    expect(player.progress()).toBe(0);
    // The old clip's offsets are gone the moment the new one starts (no jump: the new weight ramps from 0).
    expectSnapshot(snapshot(r), before);
    for (let i = 0; i < 60 && player.playing(); i++) frame(r, player);
    expect(player.playing()).toBeNull();
    expectSnapshot(snapshot(r), before);
  });

  it('restores the rig immediately on stop()', () => {
    const r = makeRig();
    const before = snapshot(r);
    const player = createAnimPlayer(r);
    player.play('chop');
    for (let i = 0; i < 15; i++) frame(r, player);
    expect(snapshot(r)).not.toEqual(before);
    player.stop();
    expect(player.playing()).toBeNull();
    expect(player.progress()).toBe(0);
    expectSnapshot(snapshot(r), before);
    // Further frames after stop change nothing.
    frame(r, player);
    expectSnapshot(snapshot(r), before);
  });

  it('plays nothing and changes nothing when no clip is playing', () => {
    const r = makeRig();
    const before = snapshot(r);
    const player = createAnimPlayer(r);
    expect(player.playing()).toBeNull();
    frame(r, player);
    expectSnapshot(snapshot(r), before);
  });
});
