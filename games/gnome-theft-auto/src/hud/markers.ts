// Gnome Theft Auto HUD map markers: pins, edge pointers, the search circle. Moved verbatim from hud.ts.
import { Blip, WatchSearch } from '../types';
import { drawPlaceIcon, isPlace } from '../map/mapIcons';

export const hexColor = (n: number) => '#' + n.toString(16).padStart(6, '0');

/** Minimap colours for roads, water, buildings: pushed apart so objects read at a glance. Region colours come from the ground, in src/map/palette.ts. */
export const MAP = {
  road: 0x23272e, roadEdge: 0xfff1c2, sand: 0xf3dc98, wall: 0x3b2f14, runway: 0x23272e, runwayEdge: 0xffffff,
  building: 0x9aa6b4, outline: 0x0c0f13, water: 0x3d8fd6,
} as const;
export const OUTLINE = hexColor(MAP.outline);
export const PIN = '#ffd23f';
export const TAXI_YELLOW = '#f2c230';
export const TAU = Math.PI * 2;

/** Vertical bob of an objective pin, in CSS px: a slow lift and drop. */
export const pinBob = (t: number, r: number) => Math.sin(t * 4) * r * 0.25;

/** An objective pin: a gold star that turns and bobs, with a ring rippling out from it. `dot` is the colour at its heart. */
function drawPin(g: CanvasRenderingContext2D, x: number, y: number, r: number, t: number, dot: string): void {
  const cy = y + pinBob(t, r);
  const f = (t * 0.8) % 1;
  g.globalAlpha = 1 - f;
  g.strokeStyle = PIN;
  g.lineWidth = 1.5;
  g.beginPath();
  g.arc(x, cy, r + f * r, 0, TAU);
  g.stroke();
  g.globalAlpha = 1;
  g.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = t * 1.6 + (i * Math.PI) / 4;
    const rr = i % 2 === 0 ? r : r * 0.55;
    if (i === 0) g.moveTo(x + Math.cos(a) * rr, cy + Math.sin(a) * rr);
    else g.lineTo(x + Math.cos(a) * rr, cy + Math.sin(a) * rr);
  }
  g.closePath();
  g.fillStyle = PIN;
  g.fill();
  g.strokeStyle = OUTLINE;
  g.lineWidth = 1.2;
  g.stroke();
  g.fillStyle = dot;
  g.beginPath();
  g.arc(x, cy, r * 0.3, 0, TAU);
  g.fill();
}

/** An objective off the edge of the minimap: an arrow on the rim (at x, y) pointing away from the centre (cx, cy). */
export function drawEdgePointer(
  g: CanvasRenderingContext2D, x: number, y: number, cx: number, cy: number, t: number, color = PIN,
): void {
  const len = Math.hypot(x - cx, y - cy) || 1;
  const ux = (x - cx) / len;
  const uy = (y - cy) / len;
  const push = Math.sin(t * 4) * 1.5; // bobs in and out along its ray
  const bx = x - ux * push;
  const by = y - uy * push;
  const px = -uy;
  const py = ux;
  g.beginPath();
  g.moveTo(bx + ux * 6, by + uy * 6);
  g.lineTo(bx - ux * 3 + px * 4.5, by - uy * 3 + py * 4.5);
  g.lineTo(bx - ux * 3 - px * 4.5, by - uy * 3 - py * 4.5);
  g.closePath();
  g.fillStyle = color;
  g.fill();
  g.strokeStyle = OUTLINE;
  g.lineWidth = 1.2;
  g.stroke();
}

/** The colour an edge pointer or pulse takes for a quest blip: gold for a story giver or an untyped blip, else its own. */
export function kindColor(b: Blip): string {
  return b.kind === undefined || b.kind === 'main' ? PIN : b.color;
}

/** A ring that fades out from a marker, in `color`. */
function pulseRing(g: CanvasRenderingContext2D, x: number, y: number, r: number, t: number, color: string): void {
  const f = (t * 0.8) % 1;
  g.globalAlpha = 1 - f;
  g.strokeStyle = color;
  g.lineWidth = 1.5;
  g.beginPath();
  g.arc(x, y, r + f * r, 0, TAU);
  g.stroke();
  g.globalAlpha = 1;
}

/**
 * A quest blip by its kind: story = gold star, side = coloured "?" diamond, objective = orange target rings, taxi =
 * yellow "T" square. A blip with no kind is drawn as the plain objective pin. Bobs and pulses unless `still`.
 */
export function drawMarker(g: CanvasRenderingContext2D, x: number, y: number, r: number, t: number, b: Blip, still = false): void {
  if (!b.kind) {
    drawPin(g, x, y, r, t, b.color);
    return;
  }
  if (isPlace(b)) {
    drawPlaceIcon(g, x, y, r, b.kind);
    return;
  }
  const cy = still ? y : y + pinBob(t, r);
  if (!still) pulseRing(g, x, cy, r, t, b.kind === 'main' ? PIN : b.kind === 'taxi' ? TAXI_YELLOW : b.color);
  if (b.kind === 'main') {
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const rr = i % 2 === 0 ? r * 1.25 : r * 0.5;
      if (i === 0) g.moveTo(x + Math.cos(a) * rr, cy + Math.sin(a) * rr);
      else g.lineTo(x + Math.cos(a) * rr, cy + Math.sin(a) * rr);
    }
    g.closePath();
    g.fillStyle = PIN;
    g.fill();
    g.strokeStyle = OUTLINE;
    g.lineWidth = 1.2;
    g.stroke();
  } else if (b.kind === 'side') {
    const d = r * 1.15;
    g.beginPath();
    g.moveTo(x, cy - d);
    g.lineTo(x + d, cy);
    g.lineTo(x, cy + d);
    g.lineTo(x - d, cy);
    g.closePath();
    g.fillStyle = b.color;
    g.fill();
    g.strokeStyle = OUTLINE;
    g.lineWidth = 1.2;
    g.stroke();
    g.font = `700 ${Math.round(r * 1.4)}px system-ui,sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = '#fff';
    g.fillText('?', x, cy);
    g.textBaseline = 'alphabetic';
  } else if (b.kind === 'objective') {
    g.strokeStyle = b.color;
    g.lineWidth = 2;
    g.beginPath();
    g.arc(x, cy, r, 0, TAU);
    g.stroke();
    g.beginPath();
    g.arc(x, cy, r * 0.45, 0, TAU);
    g.fillStyle = b.color;
    g.fill();
    g.strokeStyle = OUTLINE;
    g.lineWidth = 1.2;
    g.stroke();
  } else {
    const h = r * 0.9;
    const rr = 2;
    g.beginPath();
    g.moveTo(x - h + rr, cy - h);
    g.arcTo(x + h, cy - h, x + h, cy + h, rr);
    g.arcTo(x + h, cy + h, x - h, cy + h, rr);
    g.arcTo(x - h, cy + h, x - h, cy - h, rr);
    g.arcTo(x - h, cy - h, x + h, cy - h, rr);
    g.closePath();
    g.fillStyle = TAXI_YELLOW;
    g.fill();
    g.strokeStyle = OUTLINE;
    g.lineWidth = 1.2;
    g.stroke();
    g.font = `800 ${Math.round(r * 1.3)}px system-ui,sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = '#000';
    g.fillText('T', x, cy);
    g.textBaseline = 'alphabetic';
  }
}

/** The pulsing search circle, centre and radius in the context's current (CSS pixel) units. */
export function drawSearchCircle(g: CanvasRenderingContext2D, cx: number, cy: number, r: number, s: WatchSearch, t: number, lw: number) {
  g.save();
  g.beginPath();
  g.arc(cx, cy, r, 0, Math.PI * 2);
  g.fillStyle = s.level >= 4 ? 'rgba(212,175,55,0.18)' : 'rgba(47,85,212,0.16)';
  g.fill();
  g.setLineDash([5 * lw, 4 * lw]);
  g.lineWidth = 1.5 * lw;
  g.globalAlpha = 0.55 + 0.35 * Math.sin(t * 4);
  g.strokeStyle = s.seen ? '#ff5a4d' : s.level >= 4 ? '#d4af37' : '#5b7bff';
  g.stroke();
  g.restore();
}
