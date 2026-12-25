// Sky, sun, fog, dusk and night light (V1). Colours and sun strength ease toward the target for the day phase and weather.
import * as THREE from 'three';
import type { ViewCtx, ViewSystem } from './types';
import type { DayPhase, SpellKind } from '../types';
import { DAY_LEN } from '../config';

const HEMI_SKY = 0xbfd9ff;
const HEMI_GROUND = 0x5a6b3a;
const HEMI_I = 0.8;
const FOG_NEAR = 60;
const FOG_FAR = 260;
const SUN_R = 60;          // sun distance from the carrier, metres
const SHADOW_HALF = 40;    // shadow camera reaches +-40 m around the carrier
const EASE_S = 1;          // time constant of the colour and strength easing, seconds

const PHASE_LOOK: Record<DayPhase, { sky: number; sun: number; mul: number }> = {
  dawn: { sky: 0xf4c9a0, sun: 0xffc58a, mul: 1.4 },
  day: { sky: 0xa9cbe8, sun: 0xfff3e0, mul: 2.2 },
  dusk: { sky: 0xe89a6a, sun: 0xff9a5a, mul: 1.2 },
  night: { sky: 0x1c2438, sun: 0x6a7bb0, mul: 0.25 },
};
/** sky: colour the sky moves toward by w; sun: sun strength factor; fog: fog far factor. */
const WEATHER: Record<SpellKind, { sky: number; w: number; sun: number; fog: number }> = {
  clear: { sky: 0x000000, w: 0, sun: 1, fog: 1 },
  overcast: { sky: 0xa7aeb5, w: 0.6, sun: 0.5, fog: 1 },
  drizzle: { sky: 0x8d969e, w: 0.8, sun: 0.35, fog: 0.5 },
  rain: { sky: 0x8d969e, w: 0.8, sun: 0.35, fog: 0.5 },
};

export function createSky(v: ViewCtx): ViewSystem {
  const hemi = new THREE.HemisphereLight(HEMI_SKY, HEMI_GROUND, HEMI_I);
  const sun = new THREE.DirectionalLight(PHASE_LOOK.day.sun, PHASE_LOOK.day.mul);
  sun.castShadow = true;
  const size = v.quality === 0 ? 1024 : 2048;
  sun.shadow.mapSize.set(size, size);
  sun.shadow.bias = -0.0005;
  const sc = sun.shadow.camera;
  sc.left = -SHADOW_HALF; sc.right = SHADOW_HALF; sc.top = SHADOW_HALF; sc.bottom = -SHADOW_HALF;
  sc.near = 1; sc.far = 200;
  sc.updateProjectionMatrix();
  v.scene.add(hemi, sun, sun.target);
  v.renderer.shadowMap.enabled = true;

  const skyCol = new THREE.Color(PHASE_LOOK.day.sky);
  const tSky = new THREE.Color();
  const tSun = new THREE.Color();
  const tmp = new THREE.Color();
  const fog = new THREE.Fog(skyCol, FOG_NEAR, FOG_FAR);
  v.scene.background = skyCol;
  v.scene.fog = fog;

  let mul = PHASE_LOOK.day.mul;
  let fogFar = FOG_FAR;

  return {
    update(dt) {
      const env = v.sim.env;
      const look = PHASE_LOOK[env.phase];
      const wx = WEATHER[env.spell.kind];
      tSky.set(look.sky);
      tmp.set(wx.sky);
      tSky.lerp(tmp, wx.w);
      tSun.set(look.sun);

      // the first two sim seconds snap to the target (the phase is only set once the sim has run), then ease
      const k = v.sim.t < 2 ? 1 : 1 - Math.exp(-Math.max(0, dt) / EASE_S);
      skyCol.lerp(tSky, k);
      sun.color.lerp(tSun, k);
      mul += (look.mul * wx.sun - mul) * k;
      fogFar += (FOG_FAR * wx.fog - fogFar) * k;
      sun.intensity = mul;
      fog.far = fogFar;

      // the sun swings east (dawn) to west (dusk) over the day; below the horizon at night
      const c = v.sim.carrier.pos;
      const th = (v.sim.world.clock / DAY_LEN - 0.25) * Math.PI * 2;
      sun.position.set(c[0] + Math.cos(th) * SUN_R, c[1] + Math.sin(th) * SUN_R, c[2] + SUN_R * 0.5);
      sun.target.position.set(c[0], c[1], c[2]);
      sun.target.updateMatrixWorld();
    },
  };
}
