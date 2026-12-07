// The minimap: the surface map around the player, redrawn every 2nd frame (about 30 Hz). Moved verbatim from hud.ts (epic 5).
import type { HudState } from '../types';
import { currentInterior } from '../interiors/runtime';
import { drawRoute } from '../highways/routeDraw';
import { drawPlaceIcon, isPlace, PlaceKind, RIM_PLACES } from '../map/mapIcons';
import { clamp01 } from './hudText';
import { capMinimapPins, minimapPlaces, minimapPx } from './minimapLogic';
import { drawEdgePointer, drawMarker, drawSearchCircle, kindColor, OUTLINE } from './markers';
import type { MapBackdrop } from './bigMapState';

const MAP_RANGE = 150;            // the minimap shows this far from the player, each way
const MAP_VIEW = MAP_RANGE * 2;   // world units across the minimap
/** Longest side of the map background picture, px (a phone-sized texture); the world is drawn scaled to fit. */
const MAP_BLANK = '#0b0d10';

export interface MinimapDeps {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D | null;
  tr: HTMLElement;
  backdrop: MapBackdrop;
  /** Seconds for the pins' turn and bob (0 when the player asks for less motion). */
  clock: () => number;
}

export interface Minimap {
  sizeMap(px: number): void;
  /** Once per frame: true when the minimap should be drawn now (every 2nd frame, or at once after a resize). */
  due(mapWant: number): boolean;
  draw(s: HudState): void;
}

export function createMinimap(d: MinimapDeps): Minimap {
  const mapCanvas = d.canvas;
  const mapCtx = d.ctx;
  const tr = d.tr;
  const backdrop = d.backdrop;
  const clock = d.clock;
  let size = 0;
  let mapDpr = 1;
  // The minimap is redrawn every 2nd frame (about 30 Hz): it was 2 % of a phone's frame.
  let mapFrame = 0;
  let mapHidden = false;

  function sizeMap(px: number) {
    size = px;
    // The right-hand column hangs off the minimap's size (see the CSS). The settings gear reads the same variable.
    document.documentElement.style.setProperty('--gta-map', `${px}px`);
    mapDpr = window.devicePixelRatio || 1;
    mapCanvas.style.width = `${px}px`;
    mapCanvas.style.height = `${px}px`;
    mapCanvas.width = Math.round(px * mapDpr);
    mapCanvas.height = Math.round(px * mapDpr);
  }

  function drawMap(s: HudState) {
    if (!mapCtx) return;
    // Inside a room the surface map means nothing (D58, G6#30): the minimap steps away until you are back outside.
    const indoors = currentInterior() !== null;
    if (indoors !== mapHidden) {
      mapHidden = indoors;
      tr.style.display = indoors ? 'none' : '';
    }
    if (indoors) return;
    const want = minimapPx();
    if (want !== size) sizeMap(want);
    const g = mapCtx;
    const dev = mapCanvas.width;
    const px0 = s.player.x;
    const pz0 = s.player.z;
    const t = clock();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, dev, dev);
    if (backdrop.canvas) {
      const H = backdrop.half;
      const picPx = backdrop.canvas.width / (2 * H); // picture px per world unit
      const k = dev / MAP_VIEW; // device pixels per world unit
      // Window in world units: left edge, top edge. The picture is mirrored in x, so the window starts at the
      // player's mirrored column.
      const bx0 = H - px0 - MAP_RANGE;
      const by0 = H - pz0 - MAP_RANGE;
      g.fillStyle = MAP_BLANK;
      g.fillRect(0, 0, dev, dev);
      const cx0 = Math.max(bx0, 0);
      const cy0 = Math.max(by0, 0);
      const cx1 = Math.min(bx0 + MAP_VIEW, 2 * H);
      const cy1 = Math.min(by0 + MAP_VIEW, 2 * H);
      if (cx1 > cx0 && cy1 > cy0) {
        g.drawImage(
          backdrop.canvas, cx0 * picPx, cy0 * picPx, (cx1 - cx0) * picPx, (cy1 - cy0) * picPx,
          (cx0 - bx0) * k, (cy0 - by0) * k, (cx1 - cx0) * k, (cy1 - cy0) * k,
        );
      }
      // Blips in range, in CSS pixels. Screen x is mirrored like the picture: east (-x) is on the right.
      g.setTransform(mapDpr, 0, 0, mapDpr, 0, 0);
      const ks = size / MAP_VIEW;
      const half = size / 2;
      if (s.search) {
        g.save();
        g.beginPath();
        g.rect(0, 0, size, size);
        g.clip();
        drawSearchCircle(g, half - (s.search.x - px0) * ks, half - (s.search.z - pz0) * ks, s.search.r * ks, s.search, t, 1);
        g.restore();
      }
      if (s.route && s.route.points.length >= 2) {
        drawRoute(g, s.route.points, (x, z) => [half - (x - px0) * ks, half - (z - pz0) * ks], s.route.color, t, true);
      }
      // Places first, so quest objectives draw on top of them (G9#15): the services and the few nearest other places,
      // farthest first so the nearest sit on top, fading toward the edge.
      const shown = minimapPlaces(s.blips, px0, pz0, MAP_RANGE);
      for (let i = shown.length - 1; i >= 0; i--) {
        const { b, d } = shown[i];
        g.globalAlpha = 0.35 + 0.65 * clamp01((MAP_RANGE - d) / 40);
        drawPlaceIcon(g, half - (b.x - px0) * ks, half - (b.z - pz0) * ks, size < 110 ? 6 : 7, b.kind as PlaceKind);
      }
      g.globalAlpha = 1;
      for (const b of s.blips) {
        if (!isPlace(b)) continue;
        const dx = b.x - px0;
        const dz = b.z - pz0;
        if (Math.abs(dx) < MAP_RANGE && Math.abs(dz) < MAP_RANGE) {
          continue;
        } else if (RIM_PLACES.has(b.kind)) {
          // A service off the map sits on the rim, dimmed, so you can still see which way it is.
          const k3 = Math.max(Math.abs(dx), Math.abs(dz)) / (MAP_RANGE - 8);
          g.globalAlpha = 0.75;
          drawPlaceIcon(g, half - (dx / k3) * ks, half - (dz / k3) * ks, 4.5, b.kind);
          g.globalAlpha = 1;
        }
      }
      const fullPins = capMinimapPins(s.blips.filter((b) => !isPlace(b)), px0, pz0);
      for (const b of s.blips) {
        if (isPlace(b)) continue;
        const dx = b.x - px0;
        const dz = b.z - pz0;
        if (b.quest) {
          // Objectives always show. One off the map sits on its edge as an arrow pointing the way to it.
          const lim = MAP_RANGE - 14;
          const k2 = Math.max(1, Math.abs(dx) / lim, Math.abs(dz) / lim);
          const qx = half - (dx / k2) * ks;
          const qy = half - (dz / k2) * ks;
          if (k2 > 1) drawEdgePointer(g, qx, qy, half, half, t, kindColor(b));
          else drawMarker(g, qx, qy, size < 110 ? 5 : 6, t, b);
          continue;
        }
        // Another player past the map's edge sits on the rim, dimmed, so you can still see which way they are.
        let ex = dx;
        let ez = dz;
        let far = false;
        if (Math.abs(dx) > MAP_RANGE || Math.abs(dz) > MAP_RANGE) {
          if (!b.player) continue;
          const k3 = Math.max(Math.abs(dx), Math.abs(dz)) / (MAP_RANGE - 6);
          ex = dx / k3;
          ez = dz / k3;
          far = true;
        }
        // Beyond the nearest few, living pins sit back (a calm downtown).
        g.globalAlpha = far ? 0.6 : b.player || fullPins.has(b) ? 1 : 0.35;
        g.beginPath();
        g.arc(half - ex * ks, half - ez * ks, far ? 1.5 : 1.8, 0, Math.PI * 2);
        g.fillStyle = b.color;
        g.fill();
        g.strokeStyle = OUTLINE;
        g.lineWidth = 0.8;
        g.stroke();
        g.globalAlpha = 1;
      }
    }
    // Player: white arrow at the centre along yaw. Forward in world (sin, cos) is (sin, -cos) on the map.
    g.setTransform(mapDpr, 0, 0, mapDpr, 0, 0);
    const cx = size / 2;
    const cy = size / 2;
    const fx = -Math.sin(s.player.yaw);
    const fy = -Math.cos(s.player.yaw);
    const perpX = -fy;
    const perpY = fx;
    g.beginPath();
    g.moveTo(cx + fx * 7, cy + fy * 7);
    g.lineTo(cx - fx * 3 + perpX * 4, cy - fy * 3 + perpY * 4);
    g.lineTo(cx - fx * 3 - perpX * 4, cy - fy * 3 - perpY * 4);
    g.closePath();
    g.fillStyle = '#fff';
    g.fill();
    g.strokeStyle = 'rgba(0,0,0,.6)';
    g.lineWidth = 1;
    g.stroke();
  }

  return {
    sizeMap,
    due: (mapWant: number) => (mapFrame++ & 1) === 0 || mapWant !== size,
    draw: drawMap,
  };
}

