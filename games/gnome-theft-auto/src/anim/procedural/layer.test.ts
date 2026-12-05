import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import type { GnomeModel } from '@lawn/gnome';
import { createAnimator, BLEND } from '../animator';
import type { AnimPose } from '../types';
import { createProceduralLayer } from './layer';
import { solveEnter } from './enter';

/** A stand-in model: the animator only touches arms, legs and rig. */
function fakeModel(): GnomeModel {
  return {
    arms: { left: new THREE.Object3D(), right: new THREE.Object3D() },
    legs: { left: new THREE.Object3D(), right: new THREE.Object3D() },
    rig: new THREE.Object3D(),
  } as unknown as GnomeModel;
}

/** A layer that always raises the left arm to -1 rad. */
function armLayer() {
  return createProceduralLayer({ id: 'test-arm', parts: ['armL'], solve: (): AnimPose => ({ armL: [-1, 0, 0] }) });
}

describe('procedural layer', () => {
  it('with no signals it poses the rest pose and never calls the solver', () => {
    const solve = vi.fn((): AnimPose => ({ armL: [-1, 0, 0] }));
    const layer = createProceduralLayer({ id: 't', parts: ['armL'], solve });
    expect(layer.update(0.016)).toEqual({});
    expect(layer.update(0.016, null)).toEqual({});
    expect(solve).not.toHaveBeenCalled();
  });

  it('with signals it returns the solver pose, and per-layer state persists between calls', () => {
    const layer = createProceduralLayer({
      id: 't',
      parts: ['armL'],
      solve: (state) => {
        state.n = (state.n ?? 0) + 1;
        return { armL: [state.n, 0, 0] };
      },
    });
    expect(layer.update(0.016, {})).toEqual({ armL: [1, 0, 0] });
    expect(layer.update(0.016, {})).toEqual({ armL: [2, 0, 0] });
  });
});

describe('procedural layer through the animator', () => {
  it('blends in over BLEND, then blends out once and ends', () => {
    const model = fakeModel();
    const an = createAnimator();
    const layer = armLayer();
    let ended = 0;
    an.playLayer(layer, () => ({}), { onEnd: () => { ended++; } });
    expect(an.layer).toBe(layer);
    expect(an.active).toBe(true);

    an.apply(model, BLEND / 2);
    expect(an.weight).toBeCloseTo(0.5, 5);
    an.apply(model, BLEND / 2);
    expect(an.weight).toBeCloseTo(1, 5);
    const arm = model.arms.left;
    expect(arm.rotation.x).toBeCloseTo(-1, 5);
    expect(arm.rotation.z).toBeCloseTo(0, 5);

    an.stop();
    an.apply(model, BLEND);
    expect(an.weight).toBeCloseTo(0, 5);
    expect(ended).toBe(1);
    expect(an.layer).toBeNull();
    expect(an.active).toBe(false);
    expect(arm.rotation.z).toBe(0);
    // The blend-out leaves rotation.x alone: model.update() rewrites it next frame, and this fake model has none.
    expect(arm.rotation.x).toBeCloseTo(-1, 5);
  });

  it('a signals function returning null poses the rest pose', () => {
    const model = fakeModel();
    const an = createAnimator();
    an.playLayer(armLayer(), () => null);
    an.apply(model, BLEND / 2);
    an.apply(model, BLEND / 2);
    expect(an.weight).toBeCloseTo(1, 5);
    expect(model.arms.left.rotation.x).toBeCloseTo(0, 5);
  });
});

describe('solveEnter', () => {
  it('a target on the left reaches with armL and swings it outward (positive z)', () => {
    const pose = solveEnter({ reach: 1, target: { x: 0.6, y: 0.9, z: 0.4 } });
    expect(pose.armL?.[2]).toBeGreaterThan(0);
    expect(pose.armR?.[2]).toBeCloseTo(0, 5);
  });

  it('a target on the right reaches with armR and swings it outward (negative z)', () => {
    const pose = solveEnter({ reach: 1, target: { x: -0.6, y: 0.9, z: 0.4 } });
    expect(pose.armR?.[2]).toBeLessThan(0);
    expect(pose.armL?.[2]).toBeCloseTo(0, 5);
  });

  it('seated, the body follows the lean and there are no arms', () => {
    const pose = solveEnter({ seated: true, lean: 0.1 });
    expect(pose.body?.[0]).toBeCloseTo(0.1, 5);
    expect(pose.armL).toBeUndefined();
    expect(pose.armR).toBeUndefined();
  });
});
