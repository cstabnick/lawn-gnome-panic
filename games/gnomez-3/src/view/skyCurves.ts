// Pure sky maths: sun/moon direction, keyframed colours and intensities, weather fog. No THREE here, so it runs in tests.
import type { Vec3 } from '../game/types';

export type SkyWeather = 'clear' | 'fog' | 'rain';

export interface SkyState {
  sunDir: Vec3;
  sunColor: number;
  sunIntensity: number;
  moonDir: Vec3;
  moonIntensity: number;
  ambientSky: number;
  ambientGround: number;
  ambientIntensity: number;
  background: number;
  fogColor: number;
  fogNear: number;
  fogFar: number;
  starsOpacity: number;
}

interface Key {
  h: number;
  bg: number; fog: number;
  sunC: number; sunI: number;
  ambSky: number; ambGround: number; ambI: number;
  stars: number;
}

// Keyframes over the day. Hour 24 wraps to hour 0 (added in keyAt).
const KEYS: Key[] = [
  { h: 0, bg: 0x1c2c62, fog: 0x34487c, sunC: 0x8fa6d6, sunI: 0, ambSky: 0x6a82c8, ambGround: 0x2c3448, ambI: 0.42, stars: 1 },
  { h: 5, bg: 0x1a2858, fog: 0x4a5a86, sunC: 0xffb07a, sunI: 0, ambSky: 0x6a7ab0, ambGround: 0x2c3040, ambI: 0.4, stars: 0.8 },
  { h: 7, bg: 0x4a6fa0, fog: 0xf2a57a, sunC: 0xffa066, sunI: 0.9, ambSky: 0x8a9ac0, ambGround: 0x3a3830, ambI: 0.5, stars: 0 },
  { h: 12, bg: 0x3f7fc0, fog: 0xc8dcea, sunC: 0xfff6e6, sunI: 1.6, ambSky: 0xb8d4ea, ambGround: 0x4a5a3a, ambI: 0.7, stars: 0 },
  { h: 17, bg: 0x4a72a8, fog: 0xf0c08a, sunC: 0xffc27a, sunI: 1.1, ambSky: 0xc0b0a0, ambGround: 0x44402e, ambI: 0.55, stars: 0 },
  { h: 19, bg: 0x1e2a50, fog: 0xe07a5a, sunC: 0xff8a5a, sunI: 0.3, ambSky: 0x6a5a7a, ambGround: 0x2a2428, ambI: 0.3, stars: 0.2 },
  { h: 21, bg: 0x1c2c62, fog: 0x34487c, sunC: 0x8fa6d6, sunI: 0, ambSky: 0x6a82c8, ambGround: 0x2c3448, ambI: 0.42, stars: 0.9 },
];

const FOG_GREY = 0xb8bec4;
const RAIN_GREY = 0x6f7880;
const DEG = Math.PI / 180;
const MOON_MAX = 0.25;

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

/** Sum of the three 8-bit channels: a cheap brightness order for the night clamp. */
function brightness(hex: number): number {
  return ((hex >> 16) & 255) + ((hex >> 8) & 255) + (hex & 255);
}

function mixHex(a: number, b: number, t: number): number {
  const ch = (shift: number): number => {
    const x = (a >> shift) & 255;
    const y = (b >> shift) & 255;
    return Math.round(x + (y - x) * t);
  };
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}

/** Keyframed values at an hour (0..24, wrapping). */
function keyAt(hour: number): Key {
  const h = ((hour % 24) + 24) % 24;
  const keys = [...KEYS, { ...KEYS[0], h: 24 }];
  let i = 0;
  while (i < keys.length - 2 && keys[i + 1].h <= h) i++;
  const a = keys[i];
  const b = keys[i + 1];
  const t = clamp((h - a.h) / (b.h - a.h), 0, 1);
  const lerp = (x: number, y: number): number => x + (y - x) * t;
  return {
    h,
    bg: mixHex(a.bg, b.bg, t), fog: mixHex(a.fog, b.fog, t),
    sunC: mixHex(a.sunC, b.sunC, t), sunI: lerp(a.sunI, b.sunI),
    ambSky: mixHex(a.ambSky, b.ambSky, t), ambGround: mixHex(a.ambGround, b.ambGround, t),
    ambI: lerp(a.ambI, b.ambI), stars: lerp(a.stars, b.stars),
  };
}

/** Sun path: east (+X) at 06:00, overhead at 12:00, west (-X) at 18:00, below ground at night.
 *  Max elevation: 65 deg in summer, 35 deg in winter (season 0 spring .. 3 winter, 1 summer). */
export function sunDirection(hour: number, season: number): Vec3 {
  const s = 0.5 + 0.5 * Math.cos((2 * Math.PI * (season - 1)) / 4); // 1 summer, 0 winter
  const maxElev = (35 + 30 * s) * DEG;
  const b = ((hour - 6) / 12) * Math.PI;
  const x = Math.cos(b);
  const y = Math.sin(b) * Math.sin(maxElev);
  const z = -Math.sin(b) * Math.cos(maxElev);
  const len = Math.hypot(x, y, z) || 1;
  return { x: x / len, y: y / len, z: z / len };
}

/** `fog01` (0..1) is the thickness of the fog or mist in effect; it pulls the clear and rain fog in. */
export function skyState(hour: number, weather: SkyWeather, season: number, fog01 = 0): SkyState {
  const fog = clamp(fog01, 0, 1);
  const k = keyAt(hour);
  const sunDir = sunDirection(hour, season);
  const moonDir: Vec3 = { x: -sunDir.x, y: -sunDir.y, z: -sunDir.z };
  const sunVis = clamp(sunDir.y * 4, 0, 1);
  const moonIntensity = MOON_MAX * clamp(moonDir.y, 0, 1) * (1 - sunVis);

  let background = k.bg;
  let fogColor = k.fog;
  let fogNear = 180;
  // Clear: 380 m at night, 560 m in full day.
  let fogFar = 380 + 180 * clamp(sunDir.y * 3, 0, 1);
  let sunMul = 1;
  let ambMul = 1;
  let starMul = 1;

  if (weather === 'fog') {
    // Pale grey wall: far 90 at night, 140 in daylight.
    const day = clamp(sunDir.y * 3, 0, 1);
    fogColor = mixHex(fogColor, FOG_GREY, 0.75);
    background = mixHex(background, FOG_GREY, 0.5);
    fogNear = 5;
    fogFar = 90 + 50 * day;
    sunMul = 0.6; ambMul = 0.9; starMul = 0.2;
    // At night the background may not be brighter than the fog it sits behind.
    if (sunDir.y <= 0 && brightness(background) > brightness(fogColor)) background = fogColor;
  } else if (weather === 'rain') {
    fogColor = mixHex(fogColor, RAIN_GREY, 0.45);
    background = mixHex(background, RAIN_GREY, 0.45);
    fogNear = 60;
    fogFar = 260;
    sunMul = 0.55; ambMul = 0.8; starMul = 0.25;
  }
  if (weather !== 'fog') {
    fogFar *= 1 - 0.45 * fog;
    fogNear *= 1 - 0.5 * fog;
  }

  return {
    sunDir,
    sunColor: k.sunC,
    sunIntensity: k.sunI * sunMul * 1.8,
    moonDir,
    moonIntensity,
    ambientSky: k.ambSky,
    ambientGround: k.ambGround,
    ambientIntensity: k.ambI * ambMul * 2.4, // three r155+ lights are dimmer than the keyframes assume
    background,
    fogColor,
    fogNear,
    fogFar,
    starsOpacity: clamp(k.stars * starMul, 0, 1),
  };
}
