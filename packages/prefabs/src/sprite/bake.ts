// Sprite baker: renders a prefab's colour and normal passes offscreen, runs the style post-pass, keeps the result in memory.
// One shared offscreen WebGL renderer, lazily created. Without WebGL every function returns null (or the emoji span).
import * as THREE from 'three';
import { buildPrefab } from '../build';
import { getPrefab } from '../registry';
import type { PrefabDef } from '../types';
import type { SpriteOptions, SpriteSheet, SpriteSheetOptions } from './types';
import { resolveSpriteStyle, spriteKey } from './types';
import { applyStyleUniforms, createStyleMaterial } from './styles';

const DEG = Math.PI / 180;

interface Bake {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  normalMat: THREE.MeshNormalMaterial;
  postScene: THREE.Scene;
  postCamera: THREE.OrthographicCamera;
  postMat: THREE.ShaderMaterial;
  encodeMime: 'image/webp' | 'image/png';
  lastSize: number;
}

let bake: Bake | null | undefined;
const targets = new Map<number, { color: THREE.WebGLRenderTarget; normal: THREE.WebGLRenderTarget }>();
const canvasCache = new Map<string, HTMLCanvasElement>();
const urlCache = new Map<string, string>();
const sheetCache = new Map<string, SpriteSheet>();
const _box = new THREE.Box3();
const _dims = new THREE.Vector3();
const _sphere = new THREE.Sphere();
const _dir = new THREE.Vector3();
const _corner = new THREE.Vector3();
// Sheet frames share one rotation-invariant framing (the bounding sphere) so the model keeps its size while it turns.
let sphereFraming = false;

function setup(): Bake | null {
  if (bake !== undefined) return bake;
  try {
    const renderer = new THREE.WebGLRenderer({
      canvas: document.createElement('canvas'),
      alpha: true,
      antialias: false,
      premultipliedAlpha: false,
      preserveDrawingBuffer: true,
    });
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    // WebP encoding with alpha is 2-4x faster than PNG and produces smaller data URLs.
    let encodeMime: 'image/webp' | 'image/png' = 'image/png';
    try {
      const probe = document.createElement('canvas');
      probe.width = probe.height = 1;
      if (probe.toDataURL('image/webp', 0.92).startsWith('data:image/webp')) encodeMime = 'image/webp';
    } catch {
      encodeMime = 'image/png';
    }

    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xffffff, 0x6a5a48, 2.2));
    const sun = new THREE.DirectionalLight(0xffffff, 2.2);
    sun.position.set(2, 4, 3);
    scene.add(sun);
    const camera = new THREE.PerspectiveCamera(30, 1, 0.01, 100);

    const postScene = new THREE.Scene();
    const postMat = createStyleMaterial();
    postScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), postMat));
    const postCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    bake = {
      renderer,
      scene,
      camera,
      normalMat: new THREE.MeshNormalMaterial(),
      postScene,
      postCamera,
      postMat,
      encodeMime,
      lastSize: 0,
    };
    return bake;
  } catch {
    bake = null;
    return null;
  }
}

function targetsFor(size: number): { color: THREE.WebGLRenderTarget; normal: THREE.WebGLRenderTarget } {
  let t = targets.get(size);
  if (!t) {
    t = {
      color: new THREE.WebGLRenderTarget(size, size, { samples: 4, colorSpace: THREE.SRGBColorSpace }),
      normal: new THREE.WebGLRenderTarget(size, size, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }),
    };
    targets.set(size, t);
  }
  return t;
}

function emojiSpan(fallbackEmoji: string, px: number): HTMLElement {
  const span = document.createElement('span');
  span.className = 'prefab-icon';
  span.textContent = fallbackEmoji;
  span.style.fontSize = `${px}px`;
  span.style.lineHeight = '1';
  return span;
}

/** The styled sprite as a canvas (cached; do not draw on it), or null without WebGL / unknown id. */
export function bakePrefabSprite(idOrDef: string | PrefabDef, opts: SpriteOptions = {}): HTMLCanvasElement | null {
  const def = typeof idOrDef === 'string' ? getPrefab(idOrDef) : idOrDef;
  if (!def) return null;
  const size = opts.size ?? 64;
  const key = spriteKey(def.id, opts) + (sphereFraming ? '|sphere' : '');
  const hit = canvasCache.get(key);
  if (hit) return hit;
  const b = setup();
  if (!b) return null;

  const style = resolveSpriteStyle(opts.style);
  const yaw = opts.yaw ?? 35;
  const model = buildPrefab(def, { tint: opts.tint, shadows: false, lights: false });
  // Long upright things (swords, staffs) read better lying diagonally across the slot.
  _box.setFromObject(model);
  _box.getSize(_dims);
  const tall = def.uses.includes('hold') && _dims.y > 1.8 * Math.max(_dims.x, _dims.z);
  const pivot = new THREE.Group();
  pivot.add(model);
  if (tall) pivot.rotation.z = -Math.PI / 4;
  pivot.rotation.y = yaw * DEG;
  b.scene.add(pivot);

  // Leave room for the outline so it is not clipped at the picture edge.
  const pad = style.outline * (style.name === 'pixel' ? style.pixelSize : 1) + 1;

  try {
    _box.setFromObject(pivot).getBoundingSphere(_sphere);
    const dist = (_sphere.radius / Math.sin((b.camera.fov / 2) * DEG)) * 1.02 * (sphereFraming ? 1 + (4 * pad) / size : 1);
    _dir.set(0, tall ? 0.15 : 0.55, 1).normalize();
    b.camera.position.copy(_sphere.center).addScaledVector(_dir, dist);
    b.camera.lookAt(_sphere.center);
    b.camera.zoom = 1;
    b.camera.clearViewOffset();
    b.camera.updateProjectionMatrix();
    b.camera.updateMatrixWorld();
    // The bounding sphere leaves flat or long things tiny: fit the projected box instead, then zoom and centre on it,
    // keeping `pad` pixels free on every side for the outline.
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (let i = 0; i < 8; i++) {
      _corner.set(i & 1 ? _box.max.x : _box.min.x, i & 2 ? _box.max.y : _box.min.y, i & 4 ? _box.max.z : _box.min.z).project(b.camera);
      x0 = Math.min(x0, _corner.x); x1 = Math.max(x1, _corner.x);
      y0 = Math.min(y0, _corner.y); y1 = Math.max(y1, _corner.y);
    }
    const half = Math.max(x1 - x0, y1 - y0) / 2;
    if (!sphereFraming && half > 1e-4 && Number.isFinite(half)) {
      const zoom = (1 - (2 * (pad + 1)) / size) / half;
      const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
      b.camera.zoom = zoom;
      b.camera.setViewOffset(size, size, (cx * zoom * size) / 2, (-cy * zoom * size) / 2, size, size);
      b.camera.updateProjectionMatrix();
    }

    const t = targetsFor(size);
    const r = b.renderer;
    r.setRenderTarget(t.color);
    r.clear();
    r.render(b.scene, b.camera);
    b.scene.overrideMaterial = b.normalMat;
    r.setRenderTarget(t.normal);
    r.clear();
    r.render(b.scene, b.camera);
    b.scene.overrideMaterial = null;

    r.setRenderTarget(null);
    if (b.lastSize !== size) {
      r.setSize(size, size, false);
      b.lastSize = size;
    }
    applyStyleUniforms(b.postMat, style, t.color.texture, t.normal.texture, size);
    r.render(b.postScene, b.postCamera);

    const out = document.createElement('canvas');
    out.width = out.height = size;
    const ctx = out.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(r.domElement, 0, 0, size, size);
    canvasCache.set(key, out);
    return out;
  } finally {
    b.scene.overrideMaterial = null;
    b.scene.remove(pivot);
  }
}

/** The styled sprite as a data URL (cached), or null. */
export function prefabSprite(idOrDef: string | PrefabDef, opts: SpriteOptions = {}): string | null {
  const def = typeof idOrDef === 'string' ? getPrefab(idOrDef) : idOrDef;
  if (!def) return null;
  const key = spriteKey(def.id, opts);
  const hit = urlCache.get(key);
  if (hit) return hit;
  const canvas = bakePrefabSprite(def, opts);
  if (!canvas) return null;
  const mime = bake?.encodeMime ?? 'image/png';
  const url = mime === 'image/webp' ? canvas.toDataURL('image/webp', 0.92) : canvas.toDataURL('image/png');
  urlCache.set(key, url);
  return url;
}

/** <img class="prefab-icon"> sized px CSS pixels (baked at 2x), or the emoji in a <span class="prefab-icon">. */
export function prefabSpriteElement(id: string | undefined, fallbackEmoji: string, px = 24, opts: Omit<SpriteOptions, 'size'> = {}): HTMLElement {
  try {
    const url = id ? prefabSprite(id, { ...opts, size: Math.max(32, Math.ceil(px * 2)) }) : null;
    if (!url) return emojiSpan(fallbackEmoji, px);
    const img = document.createElement('img');
    img.className = 'prefab-icon';
    img.src = url;
    img.alt = fallbackEmoji;
    img.draggable = false;
    img.width = img.height = px;
    img.style.width = img.style.height = `${px}px`;
    img.style.display = 'block';
    img.style.pointerEvents = 'none';
    if (resolveSpriteStyle(opts.style).name === 'pixel') img.style.imageRendering = 'pixelated';
    return img;
  } catch {
    return emojiSpan(fallbackEmoji, px);
  }
}

/** A turntable sprite sheet (cached), or null. */
export function prefabSpriteSheet(idOrDef: string | PrefabDef, opts: SpriteSheetOptions = {}): SpriteSheet | null {
  const def = typeof idOrDef === 'string' ? getPrefab(idOrDef) : idOrDef;
  if (!def) return null;
  const frames = Math.max(1, Math.floor(opts.frames ?? 8));
  const size = opts.size ?? 64;
  const key = `${spriteKey(def.id, opts)}|sheet${frames}`;
  const hit = sheetCache.get(key);
  if (hit) return hit;

  const canvas = document.createElement('canvas');
  canvas.width = frames * size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const baseYaw = opts.yaw ?? 35;
  for (let i = 0; i < frames; i++) {
    sphereFraming = true;
    let cell: HTMLCanvasElement | null;
    try { cell = bakePrefabSprite(def, { ...opts, yaw: baseYaw + (i * 360) / frames }); } finally { sphereFraming = false; }
    if (!cell) return null;
    ctx.drawImage(cell, i * size, 0);
  }
  const sheet: SpriteSheet = { canvas, frames, frameSize: size };
  sheetCache.set(key, sheet);
  return sheet;
}

/** Bakes sprites in idle-time chunks so a later prefabSprite() is a cache hit. Returns cancel. */
export function prewarmPrefabSprites(ids: readonly string[], opts: SpriteOptions & { chunkSize?: number } = {}): () => void {
  const chunkSize = Math.max(1, opts.chunkSize ?? 4);
  const { chunkSize: _ignored, ...spriteOpts } = opts;
  void _ignored;
  let index = 0;
  let cancelled = false;
  let handle: number | ReturnType<typeof setTimeout> | undefined;

  const schedule = (fn: () => void): void => {
    if (typeof requestIdleCallback === 'function') {
      handle = requestIdleCallback(() => fn(), { timeout: 250 });
    } else {
      handle = setTimeout(fn, 16);
    }
  };

  const step = (): void => {
    if (cancelled) return;
    const end = Math.min(ids.length, index + chunkSize);
    for (; index < end; index++) {
      prefabSprite(ids[index], spriteOpts);
    }
    if (index < ids.length) schedule(step);
  };

  if (ids.length > 0) schedule(step);

  return () => {
    cancelled = true;
    if (handle !== undefined) {
      if (typeof cancelIdleCallback === 'function' && typeof handle === 'number') {
        cancelIdleCallback(handle);
      } else {
        clearTimeout(handle as ReturnType<typeof setTimeout>);
      }
    }
  };
}

/** Drops every cached sprite (frees memory). */
export function clearPrefabSprites(): void {
  canvasCache.clear();
  urlCache.clear();
  sheetCache.clear();
}
