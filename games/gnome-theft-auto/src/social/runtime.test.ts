import * as THREE from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Npc, Npcs, Player } from '../types';

// The bubble sprite and terrain height pull in the whole town; the runtime only needs their shape here.
vi.mock('../npc/ambientGnomes', async () => {
  const THREE = await import('three');
  return { makeBubbleSprite: () => new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true })) };
});
vi.mock('../terrain/terrain', () => ({ heightAt: () => 0 }));

// The HUD needs a DOM; the test drives take() itself.
const hudState = vi.hoisted(() => ({ queued: null as 'compliment' | 'taunt' | null }));
vi.mock('./socialHud', () => ({
  createSocialHud: () => ({
    show() {},
    hide() {},
    take() {
      const a = hudState.queued;
      hudState.queued = null;
      return a;
    },
  }),
}));

// A plain nearest-in-cone picker, so the lock-on test does not depend on the lockOn tuning.
vi.mock('./lockOn', () => ({
  pickLockTarget: (cands: { id: number; x: number; z: number }[], v: { x: number; z: number; dirX: number; dirZ: number }) => {
    let best: number | null = null;
    let bestD = Infinity;
    for (const c of cands) {
      const dx = c.x - v.x, dz = c.z - v.z;
      const d = Math.hypot(dx, dz);
      if (d > 4.5 || d === 0) continue;
      if ((dx * v.dirX + dz * v.dirZ) / d < Math.cos(1.1)) continue;
      if (d < bestD) { bestD = d; best = c.id; }
    }
    return best;
  },
}));

import { createSocial, type SocialFrame } from './runtime';

function makeNpc(id: number, name: string, x: number, z: number): Npc {
  return {
    id, name, x, z, yaw: 0, state: 'idle', fleeTime: 0, fromX: 0, fromZ: 0, targetX: x, targetZ: z,
    look: {} as Npc['look'], model: {} as Npc['model'],
  };
}

function frame(over: Partial<SocialFrame> = {}): SocialFrame {
  return {
    dt: 1 / 60, canTalk: true, aimT: 0, aimDirX: 0, aimDirZ: 1, armed: false, shot: false, heat: 0, inVehicle: false, ...over,
  };
}

describe('social runtime', () => {
  let scene: THREE.Scene;
  let npcs: Npcs & { react: ReturnType<typeof vi.fn>; temperOf: ReturnType<typeof vi.fn>; memoryOf: ReturnType<typeof vi.fn> };
  let player: Player;
  let a: Npc;
  let b: Npc;

  beforeEach(() => {
    vi.stubGlobal('window', { innerWidth: 1000, innerHeight: 800 });
    hudState.queued = null;
    scene = new THREE.Scene();
    a = makeNpc(1, 'Gerald', 0, 2); // 2 m ahead of the player (facing +z)
    b = makeNpc(2, 'Mabel', 30, 30);
    npcs = {
      list: [a, b],
      update() {}, hitTest: () => null, crack() {}, spawnNamed: () => a, scare() {}, spawnFleeing: () => a,
      knock: () => false, onRunOver: null,
      react: vi.fn(), temperOf: vi.fn(() => 'normal'), memoryOf: vi.fn(() => ({ compliments: 0, taunts: 0, anger: 0 })),
    } as unknown as typeof npcs;
    player = {
      x: 0, y: 0, z: 0, yaw: 0, health: 1, hurt: vi.fn(),
    } as unknown as Player;
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function makeRuntime() {
    return createSocial({
      scene,
      camera: new THREE.PerspectiveCamera(),
      ui: {} as HTMLElement,
      npcs,
      player,
      playEmote: vi.fn(),
      toast: vi.fn(),
      unlock: vi.fn(),
      increment: vi.fn(),
    });
  }

  it('locks onto the townsgnome 2 m ahead', () => {
    const social = makeRuntime();
    social.update(frame());
    expect(social.target).toBe(a);
  });

  it('answers a queued taunt within a second', () => {
    const social = makeRuntime();
    social.update(frame());
    hudState.queued = 'taunt';
    for (let i = 0; i < 60; i++) social.update(frame());
    expect(npcs.react).toHaveBeenCalled();
    expect(npcs.react.mock.calls[0][0]).toBe(a);
  });

  it('clears the target when the player cannot talk', () => {
    const social = makeRuntime();
    social.update(frame());
    expect(social.target).toBe(a);
    social.update(frame({ canTalk: false }));
    expect(social.target).toBeNull();
  });
});
