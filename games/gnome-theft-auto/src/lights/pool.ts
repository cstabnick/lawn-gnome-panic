// A fixed pool of real three.js point lights lent to the cars nearest the camera (W4-9, underglow).
// The light count never changes (three recompiles every lit material when it does): idle lights sit at intensity 0.
// Pure selection (pickLit, fadeFactor) is separate from the three.js side so it can be tested without a renderer.
import * as THREE from 'three';
import type { Tier } from '../engine/quality';

/** Lights in the pool per quality tier. Phones (min/low/medium) stay at 4 or fewer, desktop 'high' gets 8. */
export const POOL_SIZE: Record<Tier, number> = { min: 1, low: 2, medium: 2, high: 8 };
/** Distance (m) from the camera past which a car gets no light, only its emissive glow. */
export const FADE_RANGE = 45;
/** Fade starts at this fraction of FADE_RANGE. */
export const FADE_START = 0.5;
/** Light peak intensity and reach. */
export const LIGHT_INTENSITY = 6;
export const LIGHT_REACH = 7;

export interface LightSource {
  /** Stable id of the car. */
  id: number;
  x: number; y: number; z: number;
  /** Underglow colour, 0xRRGGBB. */
  color: number;
  /** 0..1.2 multiplier for the soft pulse (1 when steady). */
  pulse?: number;
}

/** 1 near the camera, falling to 0 at `range`; monotonic non-increasing in `d`. */
export function fadeFactor(d: number, range: number = FADE_RANGE): number {
  const start = range * FADE_START;
  if (d <= start) return 1;
  if (d >= range) return 0;
  const t = (d - start) / (range - start);
  return 1 - t * t * (3 - 2 * t);
}

/** The sources that get a light: nearest to (camX, camZ) first, within `range`, at most `size`. */
export function pickLit(sources: readonly LightSource[], camX: number, camZ: number, size: number, range: number = FADE_RANGE): LightSource[] {
  const scored: { s: LightSource; d: number }[] = [];
  for (const s of sources) {
    const d = Math.hypot(s.x - camX, s.z - camZ);
    if (d < range) scored.push({ s, d });
  }
  scored.sort((a, b) => a.d - b.d);
  return scored.slice(0, Math.max(0, size)).map((e) => e.s);
}

export interface LightPool {
  readonly size: number;
  /** Give lights to the nearest sources; everything else is released (intensity 0). `night` 0..1 scales the strength. */
  update(sources: readonly LightSource[], camX: number, camZ: number, night: number): void;
  /** Source ids that hold a light right now. */
  heldIds(): number[];
  /** Intensity of the light held by a source id, or 0 when it holds none. */
  intensityOf(id: number): number;
  setSize(size: number): void;
  dispose(): void;
}

export function createLightPool(scene: THREE.Scene, size: number, range: number = FADE_RANGE): LightPool {
  const lights: THREE.PointLight[] = [];
  const owner: (number | null)[] = [];
  const add = (): void => {
    const l = new THREE.PointLight(0xffffff, 0, LIGHT_REACH, 2);
    l.castShadow = false;
    l.name = 'underglow-light';
    scene.add(l);
    lights.push(l);
    owner.push(null);
  };
  for (let i = 0; i < size; i++) add();
  let active = size;
  const release = (i: number): void => { lights[i].intensity = 0; owner[i] = null; };
  const col = new THREE.Color();

  return {
    get size() { return active; },
    update(sources, camX, camZ, night) {
      const picked = pickLit(sources, camX, camZ, active, range);
      const byId = new Map(picked.map((p) => [p.id, p]));
      // A car keeps the light it holds (no colour flicker); lights of cars no longer picked are released.
      const taken = new Set<number>();
      for (let i = 0; i < lights.length; i++) {
        const o = owner[i];
        if (i >= active || o === null || !byId.has(o)) release(i);
        else taken.add(o);
      }
      for (const p of picked) {
        if (taken.has(p.id)) continue;
        const i = owner.findIndex((o, k) => o === null && k < active);
        if (i < 0) break;
        owner[i] = p.id;
        taken.add(p.id);
      }
      for (let i = 0; i < active; i++) {
        const o = owner[i];
        if (o === null) continue;
        const s = byId.get(o);
        if (!s) { release(i); continue; }
        const d = Math.hypot(s.x - camX, s.z - camZ);
        const l = lights[i];
        l.position.set(s.x, s.y + 0.35, s.z);
        l.color.copy(col.setHex(s.color));
        l.intensity = LIGHT_INTENSITY * fadeFactor(d, range) * (s.pulse ?? 1) * (0.25 + 0.75 * night);
      }
    },
    heldIds() { return owner.slice(0, active).filter((o): o is number => o !== null); },
    intensityOf(id) {
      const i = owner.indexOf(id);
      return i < 0 ? 0 : lights[i].intensity;
    },
    setSize(n) {
      while (lights.length < n) add();
      for (let i = n; i < lights.length; i++) release(i);
      active = n;
    },
    dispose() { for (const l of lights) scene.remove(l); lights.length = 0; owner.length = 0; },
  };
}
