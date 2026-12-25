// L95: the Tattler Building stands in its district (Turfton Park & Arts) in the built world, mural and water tank included.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { installFakeDom } from '../testing/fakeDom';
import { districtAt } from '../worldBuild/districts';
import { LANDMARKS } from './landmarks';

describe('the Tattler Building', () => {
  it('is a landmark of Park & Arts with its tank and mower mural', () => {
    const t = LANDMARKS.find((l) => l.id === 'tattler-building');
    expect(t).toBeTruthy();
    expect(t!.style.crown).toBe('water-tank');
    expect(t!.style.mural).toBeGreaterThanOrEqual(0);
    expect(districtAt(t!.blockX, t!.blockZ)).toBe('park-arts');
  });

  it('is built into the world: a tower stands on its block, inside Park & Arts', async () => {
    installFakeDom();
    const { buildWorld } = await import('../worldBuild/world');
    const { landmarkPlaces } = await import('./index');
    const world = buildWorld(new THREE.Scene(), null as unknown as THREE.WebGLRenderer);
    const place = landmarkPlaces().find((p) => p.id === 'tattler-building');
    expect(place).toBeTruthy();
    expect(districtAt(place!.x, place!.z)).toBe('park-arts');
    const box = world.boxes.find((b) => place!.x >= b.minX && place!.x <= b.maxX && place!.z >= b.minZ && place!.z <= b.maxZ && b.h >= 20);
    expect(box).toBeTruthy();
  }, 120000);
});
