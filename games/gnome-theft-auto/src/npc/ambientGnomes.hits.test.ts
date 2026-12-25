import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { createAmbientGnomes, AMBIENT_GNOMES } from './ambientGnomes';
import { runOverHit } from '../police/runOver';
import { canRespawn, TALKER_RESPAWN_DELAY } from './ambientRespawn';
import type { Vehicle } from '../types';

const defs = AMBIENT_GNOMES.slice(0, 2);
const g0 = defs[0];

function car(x: number, z: number): Vehicle {
  return { x, y: 0, z, yaw: 0, speed: 12, spec: { radius: 1.5 } } as unknown as Vehicle;
}

describe('ambient talker hits (vehicle and barrel)', () => {
  it('a vehicle run-over reaches a killable talker, which then stops speaking', () => {
    const amb = createAmbientGnomes(new THREE.Scene(), defs, { killable: true });
    const v = car(g0.x, g0.z - 1);
    const hit = amb.hitWhere((x, z) => runOverHit(v, x, z, 0.4, 0.1));
    expect(hit.map((h) => h.id)).toContain(g0.id);
    amb.kill(hit[0].id);
    expect(amb.hitWhere(() => true).map((h) => h.id)).not.toContain(hit[0].id);
    expect(amb.hitTest(g0.x, 0.5, g0.z)).toBeNull();
  });

  it('a barrel blast radius reaches talkers through the same kill path', () => {
    const amb = createAmbientGnomes(new THREE.Scene(), defs, { killable: true });
    const hit = amb.hitWhere((x, z) => Math.hypot(x - g0.x - 3, z - g0.z) < 8);
    expect(hit.map((h) => h.id)).toContain(g0.id);
    for (const t of hit) amb.kill(t.id);
    expect(amb.hitWhere(() => true).map((h) => h.id)).not.toContain(g0.id);
  });

  it('a non-killable ambient gnome is untouched', () => {
    const amb = createAmbientGnomes(new THREE.Scene(), defs);
    expect(amb.hitWhere(() => true)).toEqual([]);
    amb.kill(g0.id);
    expect(amb.hitWhere(() => true)).toEqual([]);
  });

  it('the respawn still waits 300 s', () => {
    expect(TALKER_RESPAWN_DELAY).toBe(300);
    const c = { diedAt: 0, spot: { x: 0, z: 0 }, player: { x: 100, z: 0 }, inView: false };
    expect(canRespawn({ ...c, now: 299 })).toBe(false);
    expect(canRespawn({ ...c, now: 300 })).toBe(true);
  });
});
