// Lanterns, fires, braziers and the carried torch: a light budget over a few real PointLights and many glow sprites.
import * as THREE from 'three';
import { buildPrefab } from '@lawn/prefabs';
import type { Vec3 } from '../game/types';
import type { Lot } from '../world/types';

export type LightKind = 'candle' | 'torch' | 'fire' | 'brazier' | 'lantern';
/** Positions are WORLD metres (world tile * 2), so a window shift needs no rebase. `untilTick` = Infinity burns forever. */
export interface LightSource { id: string; kind: LightKind; wx: number; wz: number; untilTick: number }

export interface Lights {
  add(s: LightSource): void;
  remove(id: string): void;
  /** The player's torch: null = not lit. Scene-local metres (it follows the carrier). */
  setCarried(pos: Vec3 | null): void;
  /** `night01`: 0 full day .. 1 dark (glow strength). origin = window origin in world tiles. */
  update(dt: number, env: { night01: number; camera: Vec3; originX: number; originY: number; tick: number }): void;
  /** Real PointLights currently on (budget check, at most MAX_REAL_LIGHTS). */
  realLights(): number;
  dispose(): void;
}
export const MAX_REAL_LIGHTS = 4;
const MAX_GLOWS = 64;
const GUTTER_TICKS = 200;
const BRAZIER_SCALE = 0.9 / 0.4; // prefab is 0.4 tall

interface KindSpec { color: number; range: number; intensity: number; lift: number; glow: number }
const KINDS: Record<LightKind, KindSpec> = {
  candle: { color: 0xffa04a, range: 9, intensity: 3, lift: 0.3, glow: 1.2 },
  torch: { color: 0xffa04a, range: 14, intensity: 5, lift: 1.3, glow: 2.4 },
  fire: { color: 0xffa04a, range: 18, intensity: 6, lift: 0.6, glow: 3.4 },
  brazier: { color: 0xffa04a, range: 14, intensity: 5, lift: 1.0, glow: 2.6 },
  lantern: { color: 0xffd890, range: 10, intensity: 3.5, lift: 1.6, glow: 2.0 },
};
const CARRIED = '\0carried';

interface Entry {
  src: LightSource; phase: number; sprite: THREE.Sprite | null; mesh: THREE.Object3D | null;
  x: number; y: number; z: number; d2: number; carried: boolean;
}

function hash(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return (h >>> 0) / 4294967296;
}

/** One lantern per ordinary built lot, just outside its door. Lots are WINDOW-LOCAL tiles; output is WORLD metres. */
export function lanternSpots(lots: readonly Lot[], originX: number, originY: number, maxCount = 24): LightSource[] {
  const list = lots.filter((l) => !l.landmark && (l.zone === 'res' || l.zone === 'com' || l.zone === 'ind' || l.zone === 'mil'));
  list.sort((a, b) => a.id - b.id);
  const out: LightSource[] = [];
  for (const l of list) {
    if (out.length >= maxCount) break;
    let tx = l.x + l.w / 2, ty = l.y + l.h / 2;
    if (l.door === 0) ty = l.y - 1.5;
    else if (l.door === 2) ty = l.y + l.h + 1.5;
    else if (l.door === 1) tx = l.x + l.w + 1.5;
    else tx = l.x - 1.5;
    out.push({ id: `lot:${l.id}`, kind: 'lantern', wx: (originX + tx) * 2, wz: (originY + ty) * 2, untilTick: Infinity });
  }
  return out;
}

export function createLights(scene: THREE.Scene, heightAt: (x: number, z: number) => number): Lights {
  const group = new THREE.Group();
  group.name = 'lights';
  scene.add(group);

  // Pool: always MAX_REAL_LIGHTS lights in the scene (never added or removed), unused ones sit at intensity 0.
  const pool: THREE.PointLight[] = [];
  for (let i = 0; i < MAX_REAL_LIGHTS; i++) {
    const l = new THREE.PointLight(0xffa04a, 0, 10, 2);
    l.castShadow = false;
    group.add(l);
    pool.push(l);
  }

  // Shared soft glow texture and one material per kind.
  const N = 32;
  const px = new Uint8Array(N * N * 4);
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      const r = Math.min(1, Math.hypot(i + 0.5 - N / 2, j + 0.5 - N / 2) / (N / 2));
      const a = Math.pow(1 - r, 2);
      const o = (j * N + i) * 4;
      px[o] = px[o + 1] = px[o + 2] = 255;
      px[o + 3] = Math.round(255 * a);
    }
  }
  const tex = new THREE.DataTexture(px, N, N, THREE.RGBAFormat);
  tex.needsUpdate = true;
  const mats = {} as Record<LightKind, THREE.SpriteMaterial>;
  for (const k of Object.keys(KINDS) as LightKind[]) {
    mats[k] = new THREE.SpriteMaterial({
      map: tex, color: KINDS[k].color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: true, opacity: 0,
    });
  }

  const entries = new Map<string, Entry>();
  const sorted: Entry[] = [];
  let real = 0;
  let carried: Entry | null = null;

  function disposeMesh(m: THREE.Object3D): void {
    group.remove(m);
    m.traverse((o) => { if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).geometry.dispose(); });
  }
  function drop(e: Entry): void {
    if (e.sprite) group.remove(e.sprite);
    if (e.mesh) disposeMesh(e.mesh);
  }

  return {
    add(s) {
      const old = entries.get(s.id);
      if (old) drop(old);
      const e: Entry = { src: s, phase: hash(s.id) * 100, sprite: null, mesh: null, x: 0, y: 0, z: 0, d2: 0, carried: false };
      e.sprite = new THREE.Sprite(mats[s.kind]);
      e.sprite.visible = false;
      group.add(e.sprite);
      if (s.kind === 'brazier') {
        e.mesh = buildPrefab('sourgrass-brazier', { lights: false });
        e.mesh.scale.multiplyScalar(BRAZIER_SCALE);
        group.add(e.mesh);
      }
      entries.set(s.id, e);
    },
    remove(id) {
      const e = entries.get(id);
      if (!e) return;
      drop(e);
      entries.delete(id);
    },
    setCarried(pos) {
      if (!pos) { carried = null; return; }
      if (!carried) carried = { src: { id: CARRIED, kind: 'torch', wx: 0, wz: 0, untilTick: Infinity }, phase: 3.7, sprite: null, mesh: null, x: 0, y: 0, z: 0, d2: 0, carried: true };
      carried.x = pos.x; carried.y = pos.y + KINDS.torch.lift; carried.z = pos.z;
    },
    update(_dt, env) {
      const t = performance.now() / 1000;
      const cam = env.camera;
      sorted.length = 0;
      for (const e of [...entries.values()]) {
        if (env.tick >= e.src.untilTick) { drop(e); entries.delete(e.src.id); continue; }
        const lx = e.src.wx - env.originX * 2, lz = e.src.wz - env.originY * 2;
        const spec = KINDS[e.src.kind];
        e.x = lx; e.z = lz;
        const gy = heightAt(lx, lz);
        e.y = gy + spec.lift;
        if (e.mesh) e.mesh.position.set(lx, gy, lz);
        const dx = lx - cam.x, dy = e.y - cam.y, dz = lz - cam.z;
        e.d2 = dx * dx + dy * dy + dz * dz;
        sorted.push(e);
      }
      sorted.sort((a, b) => a.d2 - b.d2);

      const night = Math.max(0, Math.min(1, env.night01));
      for (const k of Object.keys(mats) as LightKind[]) mats[k].opacity = 0.25 + 0.75 * night;

      real = 0;
      const flick = (e: Entry): number => {
        const f = 1 + 0.12 * 0.5 * (Math.sin(t * 9.1 + e.phase) + Math.sin(t * 15.7 + e.phase * 1.7));
        const left = e.src.untilTick - env.tick;
        if (left < GUTTER_TICKS) {
          const k = Math.max(0, left / GUTTER_TICKS);
          return f * (0.25 + 0.75 * k) * (0.6 + 0.4 * Math.sin(t * 31 + e.phase * 3));
        }
        return f;
      };
      const useLight = (e: Entry, spec: KindSpec, f: number): void => {
        const l = pool[real++];
        l.color.setHex(spec.color);
        l.distance = spec.range;
        l.position.set(e.x, e.y, e.z);
        l.intensity = spec.intensity * night * f;
      };
      if (carried) {
        const f = flick(carried);
        useLight(carried, KINDS.torch, f);
      }
      let glows = 0;
      for (const e of sorted) {
        const spec = KINDS[e.src.kind];
        const f = flick(e);
        if (real < MAX_REAL_LIGHTS) useLight(e, spec, f);
        const sp = e.sprite;
        if (sp) {
          if (glows < MAX_GLOWS) {
            glows++;
            sp.visible = true;
            sp.position.set(e.x, e.y, e.z);
            const s = spec.glow * Math.max(0.2, f);
            sp.scale.set(s, s, 1);
          } else sp.visible = false;
        }
      }
      for (let i = real; i < MAX_REAL_LIGHTS; i++) pool[i].intensity = 0;
    },
    realLights: () => real,
    dispose() {
      for (const e of entries.values()) drop(e);
      entries.clear();
      carried = null;
      scene.remove(group);
      for (const l of pool) l.dispose();
      for (const k of Object.keys(mats) as LightKind[]) mats[k].dispose();
      tex.dispose();
    },
  };
}
