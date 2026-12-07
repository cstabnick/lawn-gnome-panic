import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { skyState } from './skyCurves';
import { createSky } from './sky';

describe('skyState', () => {
  it('is brighter at noon than at midnight', () => {
    const noon = skyState(12, 'clear', 1);
    const midnight = skyState(0, 'clear', 1);
    expect(noon.sunIntensity).toBeGreaterThan(midnight.sunIntensity);
    expect(noon.ambientIntensity).toBeGreaterThan(midnight.ambientIntensity);
  });

  it('has the sun above the ground at noon and below at midnight', () => {
    expect(skyState(12, 'clear', 1).sunDir.y).toBeGreaterThan(0);
    expect(skyState(0, 'clear', 1).sunDir.y).toBeLessThan(0);
  });

  it('rises east (+X) and sets west (-X), with the moon opposite', () => {
    const dawn = skyState(6, 'clear', 1).sunDir;
    expect(dawn.x).toBeGreaterThan(0.9);
    const dusk = skyState(18, 'clear', 1).sunDir;
    expect(dusk.x).toBeLessThan(-0.9);
    const sun = skyState(12, 'clear', 1);
    expect(sun.moonDir.y).toBeCloseTo(-sun.sunDir.y, 6);
  });

  it('reaches a higher noon sun in summer than in winter', () => {
    expect(skyState(12, 'clear', 1).sunDir.y).toBeGreaterThan(skyState(12, 'clear', 3).sunDir.y);
  });

  it('keeps intensities continuous across the day, including midnight', () => {
    for (let h = 0; h < 24; h += 0.01) {
      const a = skyState(h, 'clear', 1);
      const b = skyState(h + 0.01, 'clear', 1);
      expect(Math.abs(a.sunIntensity - b.sunIntensity)).toBeLessThan(0.05);
      expect(Math.abs(a.ambientIntensity - b.ambientIntensity)).toBeLessThan(0.05);
      expect(Math.abs(a.sunDir.y - b.sunDir.y)).toBeLessThan(0.01);
    }
  });

  it('fog is nearer in fog weather than clear, and rain sun is dimmer', () => {
    const clear = skyState(12, 'clear', 1);
    const fog = skyState(12, 'fog', 1);
    expect(clear.fogFar).toBe(560);
    expect(fog.fogFar).toBeLessThan(clear.fogFar);
    expect(fog.fogNear).toBe(5);
    expect(skyState(12, 'rain', 1).fogFar).toBe(260);
    expect(skyState(12, 'rain', 1).sunIntensity).toBeLessThan(clear.sunIntensity);
  });
});

describe('night and fog', () => {
  it('midnight is lit: ambient at least 0.45 and a moon in clear weather', () => {
    const night = skyState(0, 'clear', 1);
    expect(night.ambientIntensity).toBeGreaterThanOrEqual(0.45);
    expect(night.moonIntensity).toBeGreaterThan(0);
  });

  it('midnight fog and background are dark blue-grey, not near-black', () => {
    const { fogColor, background } = skyState(0, 'clear', 1);
    for (const c of [fogColor, background]) {
      const r = (c >> 16) & 255;
      const g = (c >> 8) & 255;
      const b = c & 255;
      expect(r).toBeGreaterThanOrEqual(0x10);
      expect(g).toBeGreaterThanOrEqual(0x10);
      expect(b).toBeGreaterThan(r);
      expect(b).toBeGreaterThan(g);
    }
    const fc = skyState(0, 'clear', 1).fogColor;
    expect((fc >> 16) & 255).toBeGreaterThanOrEqual(0x18);
    expect((fc >> 8) & 255).toBeGreaterThanOrEqual(0x18);
    expect(fc & 255).toBeGreaterThanOrEqual(0x18);
  });

  it('clear night fog is nearer than clear noon fog', () => {
    expect(skyState(0, 'clear', 1).fogFar).toBeLessThan(skyState(12, 'clear', 1).fogFar);
  });

  it('fog01 = 1 shortens the clear fog distance', () => {
    expect(skyState(12, 'clear', 1, 1).fogFar).toBeLessThan(skyState(12, 'clear', 1, 0).fogFar);
    expect(skyState(12, 'clear', 1, 1).fogNear).toBeLessThan(skyState(12, 'clear', 1, 0).fogNear);
  });

  it('fog weather keeps its near 5 and far at most 140 whatever fog01 is', () => {
    for (const f of [0, 0.5, 1]) {
      const s = skyState(3, 'fog', 1, f);
      expect(s.fogNear).toBe(5);
      expect(s.fogFar).toBeLessThanOrEqual(140);
    }
  });

  it('fog weather at night never has a background brighter than its fog', () => {
    for (const h of [22, 0, 2, 4]) {
      const s = skyState(h, 'fog', 1);
      const sum = (c: number): number => ((c >> 16) & 255) + ((c >> 8) & 255) + (c & 255);
      expect(sum(s.background)).toBeLessThanOrEqual(sum(s.fogColor));
    }
  });
});

describe('createSky', () => {
  it('leaves exactly one DirectionalLight and one HemisphereLight after repeated updates', () => {
    const scene = new THREE.Scene();
    const sky = createSky(scene, {} as THREE.WebGLRenderer);
    const clock = { tick: 0, day: 0, hour: 12, season: 1 };
    sky.update(clock, 'clear');
    sky.update({ ...clock, hour: 19 }, 'fog');
    const dirs = scene.children.filter((c) => c instanceof THREE.DirectionalLight);
    const hemis = scene.children.filter((c) => c instanceof THREE.HemisphereLight);
    expect(dirs.length).toBe(1);
    expect(hemis.length).toBe(1);
    expect(scene.fog).toBeInstanceOf(THREE.Fog);
    expect(scene.background).toBeInstanceOf(THREE.Color);
  });
});
