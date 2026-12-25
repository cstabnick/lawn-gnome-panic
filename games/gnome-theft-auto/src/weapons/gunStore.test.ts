import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { installFakeDom } from '../testing/fakeDom';
import { createEconomy } from '../save/economy';
import { GUN_STORE, createGunStore } from './gunStore';
import type { Hud, Player } from '../types';

// gunSounds.ts loads audio.ts, which needs a window at import time.
vi.mock('../engine/audio', () => ({ play: () => undefined, getAudioOutput: () => null }));

installFakeDom();

function fakeStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => { map.set(k, v); },
  };
}

function makeStore() {
  const hud = { toast() {} } as unknown as Hud;
  return createGunStore({
    scene: new THREE.Scene(),
    ui: {} as HTMLElement,
    hud,
    economy: createEconomy(fakeStorage()),
    play() {},
    currentGun: () => 'pistol',
    heat: () => 0,
    showroom() {},
    onFit() {},
  });
}

function gnomeAt(x: number, z: number): Player {
  return { x, z, vehicle: null, airborne: false } as unknown as Player;
}

describe('gunStore', () => {
  it('has four finite storefront boxes, each with positive extent, near the store', () => {
    const { boxes } = makeStore();
    expect(boxes).toHaveLength(4);
    for (const b of boxes) {
      for (const v of [b.minX, b.maxX, b.minZ, b.maxZ, b.h]) expect(Number.isFinite(v)).toBe(true);
      expect(b.minX).toBeLessThan(b.maxX);
      expect(b.minZ).toBeLessThan(b.maxZ);
      expect(Math.abs(b.minX - GUN_STORE.x)).toBeLessThanOrEqual(8);
      expect(Math.abs(b.maxX - GUN_STORE.x)).toBeLessThanOrEqual(8);
      expect(Math.abs(b.minZ - GUN_STORE.z)).toBeLessThanOrEqual(8);
      expect(Math.abs(b.maxZ - GUN_STORE.z)).toBeLessThanOrEqual(8);
    }
  });

  it('has the counter (the last box) lower than the walls', () => {
    const { boxes } = makeStore();
    const counter = boxes[3];
    for (const wall of boxes.slice(0, 3)) expect(counter.h).toBeLessThan(wall.h);
  });

  it('has no world counter prompt any more (the counter is inside the interior)', () => {
    const store = makeStore();
    expect(store.prompt(gnomeAt(GUN_STORE.x, GUN_STORE.z))).toBeNull();
  });

  it('opens from the counter spot, and a wanted gnome gets turned away', () => {
    const toasts: string[] = [];
    const hud = { toast: (t: string) => { toasts.push(t); } } as unknown as Hud;
    const store = createGunStore({
      scene: new THREE.Scene(), ui: {} as HTMLElement, hud, economy: createEconomy(fakeStorage()),
      play() {}, currentGun: () => 'pistol', heat: () => 2, showroom() {}, onFit() {},
    });
    store.openAtCounter();
    expect(store.isOpen()).toBe(false);
    expect(toasts.join(' ')).toContain('Hat Watch');
  });

  it('reports the map blip at the store', () => {
    const store = makeStore();
    expect(store.blip).toEqual({ x: GUN_STORE.x, z: GUN_STORE.z, color: '#ff7a1a', kind: 'shop' });
    expect(store.isOpen()).toBe(false);
  });
});
