// Canvas memory: the world paints hundreds of 2D canvases at load (sign atlases, name plates, speech bubbles), once
// near 300 megapixels (over 1 GB). iOS Safari counts every canvas's pixels against the tab and kills it ("A problem
// repeatedly occurred") long before that, so on phones text is painted at a lower resolution, sign atlases and speech
// bubbles are painted only when first drawn, and every canvas texture drops its canvas pixels once three.js has copied
// them to the GPU.
import * as THREE from 'three';

const COARSE = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

/** Linear scale for text canvases (sign atlases, plates): half on phones, a quarter of the pixels. */
export const TEXT_CANVAS_SCALE = COARSE ? 0.5 : 1;

/** Most pixels a canvas that is drawn into a page (a minigame's screen) may hold on a phone. */
export const PHONE_CANVAS_MAX_PX = 1_000_000;

/**
 * The device pixel ratio to size a visible `cssW` x `cssH` canvas at: `dpr` as it is, except on phones, where it is
 * lowered until the canvas holds at most `PHONE_CANVAS_MAX_PX` pixels. `coarse` is for tests.
 */
export function canvasDpr(dpr: number, cssW: number, cssH: number, coarse: boolean = COARSE): number {
  if (!coarse || cssW <= 0 || cssH <= 0) return dpr;
  return Math.min(dpr, Math.sqrt(PHONE_CANVAS_MAX_PX / (cssW * cssH)));
}

/**
 * Shrink the texture's canvas to 1 x 1 right after its first upload, freeing its pixels (the GPU copy stays).
 * Only for textures that are painted once and never redrawn (needsUpdate again would upload the empty canvas).
 */
export function releaseCanvasAfterUpload(tex: THREE.Texture): void {
  const prev = tex.onUpdate;
  tex.onUpdate = (t: THREE.Texture) => {
    prev?.(t);
    const img = t.image as unknown;
    if (typeof HTMLCanvasElement !== 'undefined' && img instanceof HTMLCanvasElement) {
      img.width = 1;
      img.height = 1;
    }
    tex.onUpdate = prev;
  };
}

export interface LazyCanvasTexture {
  tex: THREE.Texture;
  /** Paint the canvas the first time `obj` is drawn (chained before its own onBeforeRender). */
  drawOn(obj: THREE.Object3D): void;
}

/**
 * A w x h canvas texture painted by `paint` once and released after upload. On phones the canvas stays 1 x 1 until
 * an object it was attached to (drawOn) is first rendered, so signs and bubbles nobody has seen cost no memory;
 * elsewhere it is painted right away (no first-sight hitch). The texture is not uploaded before it is painted.
 */
export function lazyCanvasTexture(w: number, h: number, paint: (ctx: CanvasRenderingContext2D) => void): LazyCanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1;
  // A plain Texture starts at version 0, which three.js does not upload; CanvasTexture would upload the 1 x 1 canvas.
  const tex = new THREE.Texture(canvas);
  let painted = false;
  const ensure = (): void => {
    if (painted) return;
    painted = true;
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (ctx) paint(ctx);
    releaseCanvasAfterUpload(tex);
    tex.needsUpdate = true;
  };
  if (!COARSE) ensure();
  return {
    tex,
    drawOn(obj) {
      if (painted) return;
      const prev = obj.onBeforeRender;
      obj.onBeforeRender = function (this: THREE.Object3D, ...args: Parameters<THREE.Object3D['onBeforeRender']>) {
        ensure();
        prev.apply(this, args);
      };
    },
  };
}
