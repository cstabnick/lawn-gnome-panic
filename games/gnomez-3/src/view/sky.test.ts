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
