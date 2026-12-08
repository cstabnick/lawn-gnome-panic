import { describe, expect, it } from 'vitest';
import { CLIPS, clipTiming, sampleClip, zeroPose } from './anims';
import { CLIP_IDS } from './types';
import type { AnimClip, AnimPose } from './types';

const ATTACKS = CLIP_IDS.slice(0, 14);
const CH = Object.keys(zeroPose()) as (keyof AnimPose)[];
const RANGE: Record<keyof AnimPose, [number, number]> = {
  rArmX: [-3.2, 1.2], lArmX: [-3.2, 1.2], rArmZ: [-3.2, 1.2], lArmZ: [-3.2, 1.2],
  lean: [-1.3, 1.0], roll: [-0.6, 0.6], lunge: [-0.6, 0.6], dip: [-0.35, 0.3], twist: [-1.6, 1.6],
};

describe('clips', () => {
  it('has a well-formed clip per id', () => {
    for (const id of CLIP_IDS) {
      const c = CLIPS[id];
      expect(c.id).toBe(id);
      expect(c.durationS).toBeGreaterThan(0);
      expect(c.hitAt).toBeGreaterThanOrEqual(0);
      expect(c.hitAt).toBeLessThanOrEqual(1);
      for (let i = 0; i < c.keys.length; i++) {
        expect(c.keys[i].t).toBeGreaterThanOrEqual(0);
        expect(c.keys[i].t).toBeLessThanOrEqual(1);
        if (i > 0) expect(c.keys[i].t).toBeGreaterThanOrEqual(c.keys[i - 1].t);
      }
      expect(clipTiming(id)).toEqual({ durationS: c.durationS, hitAt: c.hitAt });
    }
  });
  it('attack clips have a trail window containing hitAt', () => {
    for (const id of ATTACKS) {
      const t = CLIPS[id].trail;
      expect(t, id).toBeDefined();
      expect(t![0]).toBeLessThanOrEqual(CLIPS[id].hitAt);
      expect(t![1]).toBeGreaterThanOrEqual(CLIPS[id].hitAt);
    }
  });
  it('rests at both ends', () => {
    for (const id of CLIP_IDS) for (const u of [0, 1]) {
      const p = sampleClip(CLIPS[id], u);
      for (const ch of CH) expect(Math.abs(p[ch]), `${id}.${ch}@${u}`).toBeLessThan(1e-9);
    }
  });
  it('stays within channel ranges', () => {
    const p = zeroPose();
    for (const id of CLIP_IDS) for (let i = 0; i <= 50; i++) {
      sampleClip(CLIPS[id], i / 50, p);
      for (const ch of CH) {
        expect(p[ch], `${id}.${ch}`).toBeGreaterThanOrEqual(RANGE[ch][0]);
        expect(p[ch], `${id}.${ch}`).toBeLessThanOrEqual(RANGE[ch][1]);
      }
    }
  });
});

describe('sampleClip', () => {
  const clip: AnimClip = { id: 'jab', durationS: 1, hitAt: 0.5, keys: [{ t: 0, rArmX: 0 }, { t: 1, rArmX: 2, twist: 1 }] };
  it('uses smoothstep between keys', () => {
    expect(sampleClip(clip, 0.5).rArmX).toBeCloseTo(1);
    expect(sampleClip(clip, 0.25).rArmX).toBeCloseTo(2 * (0.25 * 0.25 * (3 - 0.5)));
  });
  it('clamps u and holds a key at t 0 or t 1', () => {
    expect(sampleClip(clip, -3).rArmX).toBe(0);
    expect(sampleClip(clip, 9).rArmX).toBe(2);
  });
  it('treats an implicit 0 at t 0 and t 1', () => {
    const c: AnimClip = { ...clip, keys: [{ t: 0.5, lean: 1 }] };
    expect(sampleClip(c, 0).lean).toBe(0);
    expect(sampleClip(c, 0.25).lean).toBeCloseTo(0.5);
    expect(sampleClip(c, 0.5).lean).toBe(1);
    expect(sampleClip(c, 0.75).lean).toBeCloseTo(0.5);
    expect(sampleClip(c, 1).lean).toBe(0);
    expect(sampleClip(c, 0.5).twist).toBe(0);
  });
  it('writes into out and returns it', () => {
    const out = zeroPose();
    expect(sampleClip(clip, 0.5, out)).toBe(out);
  });
});
