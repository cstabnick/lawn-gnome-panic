import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import type { AgentSnap } from '../game/types';
import { createAgentsView } from './agents';
import { npcLook } from './agentLooks';

const flat = () => 0;

function snap(over: Partial<AgentSnap> & { uid: number }): AgentSnap {
  return { kind: 1, sub: 0, folk: 0, x: 0, y: 0, vx: 0, vy: 0, hp: 100, state: 0, infection: 0, faction: -1, ctrl: 0, ...over };
}

/** Camera at the origin looking down -z. Snap x/y are already scene metres (play/snaps.ts), so no conversion. */
function camAt(x = 0, z = 0): THREE.PerspectiveCamera {
  const cam = new THREE.PerspectiveCamera();
  cam.position.set(x, 0, z);
  cam.updateMatrixWorld(true);
  return cam;
}

function tierOf(scene: THREE.Scene, uid: number): string | undefined {
  const o = scene.children.find((c) => c.userData.agentUid === uid);
  return o?.userData.tier as string | undefined;
}

describe('createAgentsView', () => {
  it('builds one object per agent: gnome, goblin, Hatless and an animal', () => {
    const scene = new THREE.Scene();
    const view = createAgentsView(scene, flat);
    view.update([
      snap({ uid: 1, kind: 1, folk: 0, x: 2, y: 2 }),
      snap({ uid: 2, kind: 1, folk: 1, x: 3, y: 2 }),
      snap({ uid: 3, kind: 2, folk: 0, x: 4, y: 2, infection: 200 }),
      snap({ uid: 4, kind: 3, sub: 1, folk: 0, x: 5, y: 2 }),
    ], 0.016, camAt());
    expect(scene.children.length).toBe(4);
    expect(tierOf(scene, 1)).toBe('full');
    expect(tierOf(scene, 2)).toBe('full');
    expect(tierOf(scene, 3)).toBe('full');
    expect(tierOf(scene, 4)).toBe('animal');
    view.dispose();
  });

  it('places an agent at its snap position in scene metres (no double scaling)', () => {
    const scene = new THREE.Scene();
    const view = createAgentsView(scene, flat);
    view.update([snap({ uid: 5, kind: 1, x: 12, y: -8 })], 0.016, camAt());
    const o = scene.children.find((c) => c.userData.agentUid === 5);
    expect(o).toBeDefined();
    expect(o!.position.x).toBeCloseTo(12, 5);
    expect(o!.position.z).toBeCloseTo(-8, 5);
    view.dispose();
  });

  it('switches tiers by camera distance with hysteresis', () => {
    const scene = new THREE.Scene();
    const view = createAgentsView(scene, flat);
    // Agent at x = 70 scene metres from the origin.
    const s = [snap({ uid: 9, kind: 1, x: 70, y: 0 })];
    view.update(s, 0.016, camAt(0, 0));
    expect(tierOf(scene, 9)).toBe('lod');
    view.update(s, 0.016, camAt(70 - 58, 0)); // 58 m: inside the hysteresis band, stays lod
    expect(tierOf(scene, 9)).toBe('lod');
    view.update(s, 0.016, camAt(70 - 50, 0)); // 50 m: full
    expect(tierOf(scene, 9)).toBe('full');
    view.update(s, 0.016, camAt(70 - 62, 0)); // 62 m: inside the band, stays full
    expect(tierOf(scene, 9)).toBe('full');
    view.update(s, 0.016, camAt(70 - 75, 0)); // 75 m: lod
    expect(tierOf(scene, 9)).toBe('lod');
    view.dispose();
  });

  it('hides agents beyond the LOD radius and removes agents that drop out of the snaps', () => {
    const scene = new THREE.Scene();
    const view = createAgentsView(scene, flat);
    view.update([snap({ uid: 1, x: 2, y: 0 }), snap({ uid: 2, x: 3, y: 0 })], 0.016, camAt());
    expect(scene.children.length).toBe(2);
    view.update([snap({ uid: 1, x: 2, y: 0 })], 0.016, camAt());
    expect(scene.children.length).toBe(1);
    // 500 tiles = 1000 m: beyond LOD_RADIUS_M, no body.
    view.update([snap({ uid: 1, x: 2, y: 0 }), snap({ uid: 5, x: 500, y: 0 })], 0.016, camAt());
    expect(scene.children.length).toBe(1);
    // Dead agents are skipped.
    view.update([snap({ uid: 1, x: 2, y: 0, hp: 0 })], 0.016, camAt());
    expect(scene.children.length).toBe(0);
    view.dispose();
  });

  it('npcLook is deterministic for a uid', () => {
    expect(npcLook(42)).toEqual(npcLook(42));
    expect(npcLook(42)).not.toEqual(npcLook(4242));
  });

  it('does not leak objects over 50 updates with varying snaps', () => {
    const scene = new THREE.Scene();
    const view = createAgentsView(scene, flat);
    const cam = camAt();
    let seed = 7;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
    for (let i = 0; i < 50; i++) {
      const count = 1 + Math.floor(rnd() * 10);
      const set: AgentSnap[] = [];
      for (let u = 0; u < count; u++) {
        const uid = Math.floor(rnd() * 20) + 1;
        set.push(snap({ uid, kind: 1 + Math.floor(rnd() * 3) % 3, folk: Math.floor(rnd() * 2), x: rnd() * 20, y: rnd() * 20, infection: Math.floor(rnd() * 255) }));
      }
      view.update(set, 0.016, cam);
      const unique = new Set(set.map((s) => s.uid)).size;
      expect(scene.children.length).toBeLessThanOrEqual(unique);
    }
    // Settle on a fixed set: the per-update build budget catches up in a few frames.
    const fixed = [1, 2, 3, 4].map((uid) => snap({ uid, x: 5 + uid, y: 5 }));
    for (let i = 0; i < 4; i++) view.update(fixed, 0.016, cam);
    expect(scene.children.length).toBe(4);
    view.update([], 0.016, cam);
    expect(scene.children.length).toBe(0);
    view.dispose();
    expect(scene.children.length).toBe(0);
  });

  it('react on a full-tier agent plays its clip: the pose changes after an update', () => {
    const scene = new THREE.Scene();
    const view = createAgentsView(scene, flat);
    const cam = camAt();
    const still = [snap({ uid: 11, kind: 1, x: 2, y: 0 })];
    view.update(still, 0.016, cam);
    expect(tierOf(scene, 11)).toBe('full');
    const obj = scene.children.find((c) => c.userData.agentUid === 11)!;
    const poses = (): string => {
      const out: number[] = [];
      obj.traverse((o) => { out.push(o.rotation.x, o.rotation.z); });
      return out.join(',');
    };
    view.update(still, 0.016, cam);
    const before = poses();
    expect(() => view.react(11, 'react-flinch', 1, 0)).not.toThrow();
    view.update(still, 0.05, cam);
    expect(poses()).not.toBe(before);
    view.dispose();
  });

  it('react on an unknown uid is a no-op', () => {
    const scene = new THREE.Scene();
    const view = createAgentsView(scene, flat);
    const cam = camAt();
    view.update([snap({ uid: 12, x: 2, y: 0 })], 0.016, cam);
    expect(() => view.react(999, 'react-knockdown', 1, 0)).not.toThrow();
    expect(scene.children.length).toBe(1);
    view.update([snap({ uid: 12, x: 2, y: 0 })], 0.016, cam);
    expect(scene.children.length).toBe(1);
    view.dispose();
  });

  it('LOD and animal bodies tilt on a hit and return to upright', () => {
    const scene = new THREE.Scene();
    const view = createAgentsView(scene, flat);
    const cam = camAt();
    const far = [snap({ uid: 20, kind: 1, x: 70, y: 0 }), snap({ uid: 21, kind: 3, sub: 1, x: 5, y: 0 })];
    view.update(far, 0.016, cam);
    expect(tierOf(scene, 20)).toBe('lod');
    expect(tierOf(scene, 21)).toBe('animal');
    const angleOf = (uid: number): number => {
      const o = scene.children.find((c) => c.userData.agentUid === uid)!;
      return o.quaternion.angleTo(new THREE.Quaternion());
    };
    for (const uid of [20, 21]) {
      view.react(uid, 'react-flinch', 1, 0);
      view.update(far, 0.1, cam);
      expect(angleOf(uid)).toBeGreaterThan(0.05);
      view.update(far, 0.3, cam);
      expect(angleOf(uid)).toBeCloseTo(0, 5);
    }
    view.dispose();
  });
});
