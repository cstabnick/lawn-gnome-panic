// W4-17: paints a @lawn/signs face on a canvas (steps in packages/signs/README.md) and wraps it as a three texture.
import * as THREE from 'three';
import type { SignFace } from '@lawn/signs';
import { TEXT_CANVAS_SCALE, releaseCanvasAfterUpload } from '../engine/canvasMemory';

type Canvas = HTMLCanvasElement | OffscreenCanvas;
type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

function outlinePath(ctx: Ctx, o: SignFace['outline'], w: number, h: number): void {
  ctx.beginPath();
  switch (o) {
    case 'rect': ctx.rect(0, 0, w, h); break;
    case 'round': {
      const r = 0.12 * Math.min(w, h);
      ctx.moveTo(r, 0); ctx.arcTo(w, 0, w, h, r); ctx.arcTo(w, h, 0, h, r); ctx.arcTo(0, h, 0, 0, r); ctx.arcTo(0, 0, w, 0, r); break;
    }
    case 'swallow': ctx.moveTo(0, 0); ctx.lineTo(w, 0); ctx.lineTo(w, h); ctx.lineTo(w / 2, h * 0.88); ctx.lineTo(0, h); break;
    case 'oval': ctx.ellipse(w / 2, h / 2, w / 2, h / 2, 0, 0, Math.PI * 2); break;
    case 'scallop': {
      const N = 8, s = w / N;
      ctx.moveTo(0, 0); ctx.lineTo(w, 0); ctx.lineTo(w, h);
      for (let i = N - 1; i >= 0; i--) ctx.arc(i * s + s / 2, h, s / 2, 0, Math.PI, false);
      break;
    }
  }
  ctx.closePath();
}

/** Paint `face` over the whole canvas (the face box is scaled to the canvas size). */
export function paintSignFace(canvas: Canvas, face: SignFace): void {
  const ctx = canvas.getContext('2d') as Ctx | null;
  if (!ctx) return;
  const sx = canvas.width / face.width, sy = canvas.height / face.height;
  const scale = sx; // font sizes use the horizontal scale
  const w = canvas.width, h = canvas.height;
  ctx.clearRect(0, 0, w, h);
  ctx.save();
  outlinePath(ctx, face.outline, w, h);
  ctx.fillStyle = face.palette.bg;
  ctx.fill();
  ctx.save();
  ctx.clip();
  for (const d of face.decor) {
    ctx.fillStyle = d.colour;
    if (d.kind === 'stripes') {
      const bw = w / d.count;
      for (let i = 0; i < d.count; i += 2) ctx.fillRect(i * bw, d.y0 * sy, bw, (d.y1 - d.y0) * sy);
    } else if (d.kind === 'rivet') {
      ctx.beginPath(); ctx.arc(d.x * sx, d.y * sy, d.r * scale, 0, Math.PI * 2); ctx.fill();
    } else if (d.kind === 'rect') {
      ctx.fillRect(d.x * sx, d.y * sy, d.w * sx, d.h * sy);
    }
  }
  ctx.restore();
  if (face.borderWidth > 0) {
    const bw = face.borderWidth * scale;
    ctx.strokeStyle = face.palette.border;
    ctx.lineWidth = bw;
    ctx.setLineDash(face.border === 'dashed' ? [bw * 3, bw * 2] : []);
    outlinePath(ctx, face.outline, w, h);
    ctx.stroke();
    if (face.border === 'double') {
      const inset = bw * 2.5;
      ctx.lineWidth = bw * 0.5;
      ctx.setLineDash([]);
      ctx.save();
      ctx.translate(inset, inset);
      ctx.scale((w - 2 * inset) / w, (h - 2 * inset) / h);
      outlinePath(ctx, face.outline, w, h);
      ctx.restore();
      ctx.stroke();
    }
    ctx.setLineDash([]);
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const g of face.glyphs) {
    let px = g.size * scale;
    const font = (p: number): string => `${g.italic ? 'italic ' : ''}${g.weight} ${p}px ${g.family}`;
    ctx.font = font(px);
    const mw = ctx.measureText(g.text).width;
    const max = g.maxWidth * scale;
    if (mw > max && mw > 0) { px *= max / mw; ctx.font = font(px); }
    ctx.fillStyle = g.colour;
    if (g.glow) { ctx.shadowColor = g.colour; ctx.shadowBlur = 0.04 * scale; }
    ctx.fillText(g.text, g.x * sx, g.y * sy);
    ctx.shadowBlur = 0;
  }
  ctx.restore();
}

/** A texture of `face` at `pxPerUnit` canvas pixels per box unit; null without a DOM. */
export function signTexture(face: SignFace, pxPerUnit = 256): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  // Phones paint at half scale and drop the pixels after upload (canvasMemory.ts); desktop is unchanged.
  canvas.width = Math.max(2, Math.round(face.width * pxPerUnit * TEXT_CANVAS_SCALE));
  canvas.height = Math.max(2, Math.round(face.height * pxPerUnit * TEXT_CANVAS_SCALE));
  paintSignFace(canvas, face);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  releaseCanvasAfterUpload(tex);
  return tex;
}
