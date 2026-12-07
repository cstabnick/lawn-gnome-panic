// Pure helpers for the crude map: mapping, seeded wobble, site detail stages. No DOM here.

export interface PaperRect { x: number; y: number; s: number }
export type SiteDetail = 'unknown' | 'name' | 'icon';

/** Radius (tiles) above which a rumoured site is only a "?" circle, and below which it shows its icon. */
export const FUZZY_RADIUS = 400;
export const CLEAR_RADIUS = 150;

/** Square paper centred in a w x h viewport, with a margin (room for the close button and the title). */
export function paperRect(w: number, h: number, margin = 10): PaperRect {
  const s = Math.max(120, Math.min(w, h) - margin * 2);
  return { x: (w - s) / 2, y: (h - s) / 2, s };
}

/** The drawable square inside the paper (the torn border takes `inset` of each side). */
export function mapArea(p: PaperRect, inset = 0.07): PaperRect {
  const d = p.s * inset;
  return { x: p.x + d, y: p.y + d, s: p.s - 2 * d };
}

/** World tile to canvas pixel inside the map area. */
export function worldToCanvas(a: PaperRect, size: number, wx: number, wy: number): { x: number; y: number } {
  return { x: a.x + (wx / size) * a.s, y: a.y + (wy / size) * a.s };
}

/** Canvas pixel back to world tile (inverse of worldToCanvas). */
export function canvasToWorld(a: PaperRect, size: number, px: number, py: number): { x: number; y: number } {
  return { x: ((px - a.x) / a.s) * size, y: ((py - a.y) / a.s) * size };
}

/** A circle radius in world tiles to pixels (never smaller than `min`, so it can be seen and tapped). */
export function radiusToPx(a: PaperRect, size: number, radiusTiles: number, min = 7): number {
  return Math.max(min, (radiusTiles / size) * a.s);
}

export function siteDetail(radius: number): SiteDetail {
  if (radius > FUZZY_RADIUS) return 'unknown';
  if (radius < CLEAR_RADIUS) return 'icon';
  return 'name';
}

/** Deterministic hash of three ints to [0, 1). */
export function hash01(seed: number, a: number, b = 0): number {
  let h = (seed ^ Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul(b | 0, 0x165667b1)) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Hash of a string to a 32-bit seed. */
export function strSeed(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Deterministic wobble in [-1, 1]. */
export function wobble(seed: number, a: number, b = 0): number {
  return hash01(seed, a, b) * 2 - 1;
}

/** A wobbly ring: n points round (cx, cy), radius r varied by up to amp (fraction). Same args, same points. */
export function wobblyRing(seed: number, cx: number, cy: number, r: number, n = 18, amp = 0.12): { x: number; y: number }[] {
  const out: { x: number; y: number }[] = [];
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2;
    const rr = r * (1 + amp * wobble(seed, i, 7));
    out.push({ x: cx + Math.cos(t) * rr, y: cy + Math.sin(t) * rr });
  }
  return out;
}

/** Cheap checksum of the parts of the knowledge that change the cached layer. */
export function inkChecksum(inked: ArrayLike<number>): number {
  let h = 2166136261;
  for (let i = 0; i < inked.length; i++) h = Math.imul(h ^ (inked[i] + 1), 16777619);
  return h >>> 0;
}

/** Screen direction of the player's arrow: forward = (sin yaw, cos yaw) (scene +Z is world +y, south). */
export function arrowDir(yaw: number): { x: number; y: number } {
  return { x: Math.sin(yaw), y: Math.cos(yaw) };
}
