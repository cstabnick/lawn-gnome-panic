// The Big Tent (FX16 T1): it reads as a tent inside: a centre pole, sloping canvas panels, reed mats, the Lady's ribbon.
import { describe, expect, it } from 'vitest';
import type * as THREE from 'three';
import { interiorById } from '../../interiors';
import { createKit } from '../../interiors/kit';
import { SOCIETY_INTERIORS } from '../config';
import './tent';

describe('the Big Tent', () => {
  const placed = interiorById(SOCIETY_INTERIORS.tent)!;
  const { kit, build } = createKit(placed);
  placed.def.build(kit);

  it('keeps its residents and its way out', () => {
    expect(build.npcs.map((n) => n.id).sort()).toEqual(['pipit', 'plover']);
    expect(build.spots.some((s) => s.id === 'exit')).toBe(true);
    expect(build.spawn).not.toBeNull();
  });

  it('has a centre pole and at least eight sloped canvas panels', () => {
    const sloped: THREE.Object3D[] = [];
    let pole = false;
    kit.group.traverse((o) => {
      if (o.name === 'tent-pole') pole = true;
      if (o.name === 'tent-panel' && (o.rotation.x !== 0 || o.rotation.z !== 0)) sloped.push(o);
    });
    expect(pole).toBe(true);
    expect(sloped.length).toBeGreaterThanOrEqual(8);
  });

  it('lays eight reed mats', () => {
    let mats = 0;
    kit.group.traverse((o) => { if (o.name === 'tent-mat') mats++; });
    expect(mats).toBe(8);
  });
});
