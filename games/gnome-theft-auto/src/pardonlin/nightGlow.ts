// Pardonlin at night (FX10, G2#19): window glow, lamp pools and terrace glow, all emissive or additive decals, no
// real lights. town.ts builds the meshes (buildPardonlinNight); life.ts steps the night factor every frame.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { getPrefab } from '@lawn/prefabs';
import { LAYER, flatLayer } from '@lawn/depth';
import { registerCull, STATIC_CELL } from '../engine/cull';
import { heightAt } from '../terrain/terrain';

/** A placed building: what town.ts hands to the static cells (y is the ground under it). */
export interface NightBuilding { id: string; x: number; z: number; yaw?: number; scale?: number; y?: number }
/** One warm lit window: its centre and size in world space, and the yaw its quad faces. */
export interface LitWindow { x: number; y: number; z: number; w: number; h: number; yaw: number }
/** A pane of a prefab in its own space: its front face centre (z is the face), size, and the side it faces. */
export interface PaneDef { x: number; y: number; z: number; w: number; h: number; side: 1 | -1 }

/** Offset in front of the pane, so the quad never z-fights the glass (metres, before the placement scale). */
export const WINDOW_LIFT = 0.012;
/** Lamp pool radius (metres). */
export const LAMP_POOL_R = 3.2;

/** Stable 0..1 hash of two numbers and a salt. */
export function hash01(a: number, b: number, salt = 0): number {
  let h = Math.imul(Math.round(a * 31) ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(Math.round(b * 31) + salt * 7919, 0xc2b2ae35);
  h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12; h = Math.imul(h, 0x297a2d39); h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

const paneCache = new Map<string, PaneDef[]>();
/** The flat glass panes of a prefab (thin boxes facing front or back, not already glowing). Mirrored ones included. */
export function panesOf(id: string): PaneDef[] {
  const hit = paneCache.get(id);
  if (hit) return hit;
  const out: PaneDef[] = [];
  const def = getPrefab(id);
  for (const p of def?.parts ?? []) {
    if (p.c !== 'glass' || p.s !== 'box' || p.glow) continue;
    if (p.rot && p.rot.some((r) => r !== 0)) continue;
    const [w, h, d] = p.d as [number, number, number];
    if (d > 0.15 || w < 0.2 || h < 0.3) continue; // thin panes only; skip attic slits and thick blocks
    const at = p.at ?? [0, 0, 0];
    const side: 1 | -1 = at[2] >= 0 ? 1 : -1;
    const z = at[2] + side * d / 2;
    out.push({ x: at[0], y: at[1], z, w, h, side });
    if (p.mirror && at[0] !== 0) out.push({ x: -at[0], y: at[1], z, w, h, side });
  }
  paneCache.set(id, out);
  return out;
}

/** Windows of one building that are lit tonight (stable: a hash of the building and the pane). */
export function litWindows(b: NightBuilding): LitWindow[] {
  const panes = panesOf(b.id);
  const out: LitWindow[] = [];
  const s = b.scale ?? 1;
  const y0 = b.y ?? 0;
  const yaw = b.yaw ?? 0;
  const cos = Math.cos(yaw), sin = Math.sin(yaw);
  // Each building has its own appetite for light (about 30-45%; ground-floor shop windows lean on it).
  const appetite = 0.3 + 0.15 * hash01(b.x, b.z, 1);
  panes.forEach((p, i) => {
    const chance = p.y < 2.2 ? Math.min(0.9, appetite + 0.15) : appetite;
    if (hash01(b.x + i * 0.37, b.z - i * 0.61, 2) >= chance) return;
    const lx = p.x * s, lz = (p.z + p.side * WINDOW_LIFT) * s;
    out.push({
      x: b.x + lx * cos + lz * sin,
      y: y0 + p.y * s,
      z: b.z - lx * sin + lz * cos,
      w: p.w * s, h: p.h * s,
      yaw: p.side === 1 ? yaw : yaw + Math.PI,
    });
  });
  return out;
}

/** Every lit window of the buildings. */
export function allLitWindows(buildings: readonly NightBuilding[]): LitWindow[] {
  return buildings.flatMap(litWindows);
}

// ---- Materials and state -------------------------------------------------------------------------------------------
let night = 0;
let first = true;
const EASE_S = 3;
let windowMat: THREE.MeshBasicMaterial | null = null;
let poolMat: THREE.MeshBasicMaterial | null = null;
let glowMat: THREE.MeshBasicMaterial | null = null;
const nightMeshes: THREE.Mesh[] = [];

let poolTex: THREE.CanvasTexture | null | undefined;
function poolTexture(): THREE.CanvasTexture | null {
  if (poolTex !== undefined) return poolTex;
  poolTex = null;
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  if (!g) return null;
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.4, 'rgba(255,255,255,0.45)');
  grad.addColorStop(0.75, 'rgba(255,255,255,0.1)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  poolTex = new THREE.CanvasTexture(c);
  return poolTex;
}

let paneTex: THREE.CanvasTexture | null | undefined;
/** A window pane: a soft vertical gradient, a darker mullion cross and a dark frame inset. Null without a document. */
function paneTexture(): THREE.CanvasTexture | null {
  if (paneTex !== undefined) return paneTex;
  paneTex = null;
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 128;
  const g = c.getContext('2d');
  if (!g) return null;
  const grad = g.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, 'rgb(150,150,150)');
  grad.addColorStop(0.45, 'rgb(255,255,255)');
  grad.addColorStop(1, 'rgb(225,225,225)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 128);
  g.fillStyle = 'rgb(70,60,50)';
  g.fillRect(32 - 2, 0, 5, 128); // vertical mullion, 5 px wide at x=32
  g.fillRect(0, Math.round(128 * 0.45) - 3, 64, 6); // horizontal transom, 6 px high at 45 % height
  g.strokeStyle = 'rgb(90,80,70)';
  g.lineWidth = 3;
  g.strokeRect(1.5, 1.5, 61, 125); // 3 px frame inset round the edge
  paneTex = new THREE.CanvasTexture(c);
  paneTex.colorSpace = THREE.SRGBColorSpace;
  return paneTex;
}

const WARM_A = new THREE.Color(0xffc878);
const WARM_B = new THREE.Color(0xffe0a8);

function windowGeometry(ws: readonly LitWindow[]): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const m = new THREE.Matrix4();
  const e = new THREE.Euler();
  ws.forEach((w, i) => {
    const g = new THREE.PlaneGeometry(w.w, w.h);
    e.set(0, w.yaw, 0);
    m.makeRotationFromEuler(e).setPosition(w.x, w.y, w.z);
    g.applyMatrix4(m);
    const c = WARM_A.clone().lerp(WARM_B, hash01(w.x, w.z, 3 + i));
    const dim = 0.75 + 0.25 * hash01(w.y, w.x, 5);
    const n = g.getAttribute('position').count;
    const col = new Float32Array(n * 3);
    for (let k = 0; k < n; k++) { col[k * 3] = c.r * dim; col[k * 3 + 1] = c.g * dim; col[k * 3 + 2] = c.b * dim; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    parts.push(g);
  });
  return mergeGeometries(parts, false)!;
}

function discGeometry(spots: readonly { x: number; z: number; r: number }[]): THREE.BufferGeometry {
  const parts = spots.map((s) => {
    const g = new THREE.PlaneGeometry(s.r * 2, s.r * 2);
    g.rotateX(-Math.PI / 2);
    g.translate(s.x, heightAt(s.x, s.z) + 0.03, s.z);
    return g;
  });
  return mergeGeometries(parts, false)!;
}

function perCell<T extends { x: number; z: number }>(items: readonly T[]): T[][] {
  const cells = new Map<string, T[]>();
  for (const it of items) {
    const k = `${Math.floor(it.x / STATIC_CELL)},${Math.floor(it.z / STATIC_CELL)}`;
    let list = cells.get(k);
    if (!list) cells.set(k, (list = []));
    list.push(it);
  }
  return [...cells.values()];
}

/**
 * The night group: lit windows (one mesh per cell), lamp pools and terrace / bandstand glows. Everything is hidden by
 * day and fades in and out through stepPardonlinNight. No real lights.
 */
export function buildPardonlinNight(
  buildings: readonly NightBuilding[],
  lamps: readonly { x: number; z: number }[],
  glows: readonly { x: number; z: number; r: number }[],
): THREE.Group {
  const root = new THREE.Group();
  root.name = 'pardonlin-night';
  const map = poolTexture();
  windowMat = flatLayer(new THREE.MeshBasicMaterial({ vertexColors: true, color: 0x000000, map: paneTexture() }), LAYER.decal);
  poolMat = flatLayer(new THREE.MeshBasicMaterial({
    color: 0xffc27a, map, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending,
  }), LAYER.decal);
  glowMat = flatLayer(new THREE.MeshBasicMaterial({
    color: 0xffa85c, map, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending,
  }), LAYER.decal);
  nightMeshes.length = 0;
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, name: string, order: number) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = name;
    mesh.renderOrder = order;
    root.add(mesh);
    nightMeshes.push(mesh);
  };
  for (const cell of perCell(allLitWindows(buildings))) add(windowGeometry(cell), windowMat, 'pardonlin-windows', 1);
  for (const cell of perCell(lamps)) add(discGeometry(cell.map((l) => ({ ...l, r: LAMP_POOL_R }))), poolMat, 'pardonlin-lamp-pools', 2);
  for (const cell of perCell(glows)) add(discGeometry(cell), glowMat, 'pardonlin-glows', 3);
  for (const m of nightMeshes) registerCull(m, 'cell');
  applyNight();
  return root;
}

function applyNight(): void {
  if (windowMat) windowMat.color.setScalar(0.88 * night);
  if (poolMat) poolMat.opacity = 0.7 * night;
  if (glowMat) glowMat.opacity = 0.5 * night;
  const on = night > 0.02;
  for (const m of nightMeshes) m.visible = on;
}

/** Called every frame (while the player is in or near town) with the sky's night factor, 0 day .. 1 night. */
export function stepPardonlinNight(target: number, dt: number): void {
  const t = Math.min(1, Math.max(0, target));
  const was = night;
  const step = dt / EASE_S;
  night = first ? t : t > night ? Math.min(t, night + step) : Math.max(t, night - step);
  first = false;
  if (night !== was) applyNight();
}
