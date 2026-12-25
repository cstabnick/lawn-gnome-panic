import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import type { Lot } from '../world/types';
import { createLights, lanternSpots, MAX_REAL_LIGHTS, type LightKind } from './lights';

const flat = () => 0;
const env = (tick = 0, night01 = 1) => ({ night01, camera: { x: 0, y: 1.6, z: 0 }, originX: 0, originY: 0, tick });
const countLights = (scene: THREE.Scene) => { let n = 0; scene.traverse((o) => { if ((o as THREE.PointLight).isPointLight) n++; }); return n; };

describe('lights budget', () => {
  it('keeps real lights at most 4 and the scene light count constant', () => {
    const scene = new THREE.Scene();
    const lights = createLights(scene, flat);
    const kinds: LightKind[] = ['candle', 'torch', 'fire', 'brazier', 'lantern'];
    const base = countLights(scene);
    for (let i = 0; i < 10; i++) lights.add({ id: `s${i}`, kind: kinds[i % 5], wx: i * 4, wz: 2, untilTick: Infinity });
    lights.setCarried({ x: 1, y: 0, z: 1 });
    for (let f = 0; f < 5; f++) {
      lights.update(0.016, env(f));
      expect(lights.realLights()).toBeLessThanOrEqual(MAX_REAL_LIGHTS);
      expect(countLights(scene)).toBe(base);
    }
    expect(lights.realLights()).toBe(MAX_REAL_LIGHTS);
    lights.dispose();
  });

  it('removes a source past untilTick and shows no real light in full day', () => {
    const scene = new THREE.Scene();
    const lights = createLights(scene, flat);
    lights.add({ id: 'a', kind: 'brazier', wx: 4, wz: 4, untilTick: 100 });
    lights.update(0.016, env(50));
    const group = scene.getObjectByName('lights')!;
    const n = group.children.length;
    lights.update(0.016, env(100));
    expect(group.children.length).toBeLessThan(n);
    expect(lights.realLights()).toBe(0);
    lights.dispose();
  });

  it('dispose leaves no lights group', () => {
    const scene = new THREE.Scene();
    const lights = createLights(scene, flat);
    lights.add({ id: 'a', kind: 'candle', wx: 0, wz: 0, untilTick: Infinity });
    lights.dispose();
    expect(scene.getObjectByName('lights')).toBeUndefined();
  });
});

describe('lanternSpots', () => {
  const lots: Lot[] = [];
  for (let i = 0; i < 40; i++) lots.push({ id: i, x: 10 + i * 12, y: 20, w: 8, h: 6, zone: i % 7 === 0 ? 'park' : 'res', door: (i % 4) as 0 | 1 | 2 | 3, seed: i, landmark: i % 11 === 0 ? 'x' : null });
  it('is deterministic, capped, unique and outside the footprint', () => {
    const a = lanternSpots(lots, 100, 200, 24);
    expect(a).toEqual(lanternSpots(lots, 100, 200, 24));
    expect(a.length).toBeLessThanOrEqual(24);
    expect(new Set(a.map((s) => s.id)).size).toBe(a.length);
    for (const s of a) {
      expect(s.id.startsWith('lot:')).toBe(true);
      const l = lots[Number(s.id.slice(4))];
      expect(l.zone).not.toBe('park');
      expect(l.landmark).toBeFalsy();
      const tx = s.wx / 2 - 100, ty = s.wz / 2 - 200;
      const inside = tx >= l.x && tx <= l.x + l.w && ty >= l.y && ty <= l.y + l.h;
      expect(inside).toBe(false);
    }
  });
});
