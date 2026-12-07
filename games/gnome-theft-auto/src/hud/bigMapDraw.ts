// The big map's frame: the background tiles, the 3D bonus, badges, names, the legend and the player arrow. Moved verbatim
// from hud.ts (epic 5).
import type { HudState, Blip, World } from '../types';
import { REGIONS, REGION_IDS } from '../worldBuild/levels';
import { filterBlips, ROUTE_KEY } from '../map/mapLegend';
import { extrudeBuildings, extrusionFaces, getMapBuildings, raisePx, RAISE_MIN_ZOOM } from '../map/mapBuildings';
import { clampView } from '../map/bigMapView';
import { BIG_BADGE_R, type BadgeSpot, drawPlaceIcon, isPlace, labelCase, layoutMapLabels, type MapLabelObstacle, thinBadges, PLACE_STYLE, RIM_PLACES, type MapLabelWish } from '../map/mapIcons';
import { drawRoute } from '../highways/routeDraw';
import { drawMarker, drawSearchCircle, hexColor, MAP, OUTLINE, pinBob } from './markers';
import { clamp01 } from './hudText';
import { legendRowsFor, type LegendRow } from './legendRows';
import type { BigMapState, MapBackdrop } from './bigMapState';
import { bigVp, BIG_NAMES_ZOOM, layoutBig } from './bigMapInput';
import { TILE_PX, TILE_S0, tileFor } from './bigMapTiles';

const MAP_BLANK = '#0b0d10';
/** Big-map name positions where the average of the border would land on a corner (world coordinates). */
const LABEL_AT: Partial<Record<string, [number, number]>> = { 'loch-moss': [-720, -720], 'tallgrass-commons': [-720, 720] };
const averagePoint = (pts: [number, number][]): [number, number] => {
  let x = 0;
  let z = 0;
  for (const [px, pz] of pts) {
    x += px;
    z += pz;
  }
  return [x / pts.length, z / pts.length];
};

export interface DrawDeps {
  /** The big map's canvas (its size is set by the layout). */
  canvas: HTMLCanvasElement;
  backdrop: MapBackdrop;
  clock: () => number;
  reduceMotion: boolean;
  /** Lay the map out for the window (a resize, or the first open). */
  layout: () => void;
  /** Paint the legend for the blips in view. */
  paintLegend: (rows: LegendRow[]) => void;
}

export function drawBig(bm: BigMapState, d: DrawDeps, orig: HudState) {
  const bgCanvas = d.backdrop.canvas;
  const bgWorld: World | null = bm.bgWorld;
  if (!bgCanvas || !bgWorld) return;
  bm.bigLast = orig;
  const s: HudState = bm.hiddenKinds.size === 0 ? orig
    : { ...orig, blips: filterBlips(orig.blips, bm.hiddenKinds) as Blip[], route: bm.hiddenKinds.has(ROUTE_KEY) ? null : orig.route };
  const t = d.clock();
  d.layout();
  const pw = bm.bigW;
  const ph = bm.bigH;
  const dpr = window.devicePixelRatio || 1;
  const canvas = d.canvas;
  const gc = canvas.getContext('2d');
  if (!gc) return;
  const vp = bigVp(bm, d.backdrop);
  bm.view = clampView(bm.view, vp);
  const H = d.backdrop.half;
  const W = 2 * H;
  const sc = bm.view.scale;
  const SX = (x: number) => pw / 2 + (bm.view.cx - x) * sc; // mirrored, as on the minimap
  const SY = (z: number) => ph / 2 + (bm.view.cz - z) * sc;
  // The background, in device pixels with snapped tile edges so no seams show.
  gc.setTransform(1, 0, 0, 1, 0, 0);
  gc.fillStyle = MAP_BLANK;
  gc.fillRect(0, 0, canvas.width, canvas.height);
  gc.imageSmoothingEnabled = true;
  const uc = H - bm.view.cx; // the picture column at the screen centre
  const vc = H - bm.view.cz;
  const halfU = pw / 2 / sc; // world units from the centre to the edge of the view, across and down
  const halfV = ph / 2 / sc;
  const u0 = Math.max(0, uc - halfU);
  const u1 = Math.min(W, uc + halfU);
  const v0 = Math.max(0, vc - halfV);
  const v1 = Math.min(H * 2, vc + halfV);
  const toDev = (u: number) => Math.round((pw / 2 + (u - uc) * sc) * dpr);
  const toDevY = (v: number) => Math.round((ph / 2 + (v - vc) * sc) * dpr);
  const picPx = bgCanvas.width / W; // whole-world picture px per world unit
  // Draw the whole-world picture's part of the rectangle (ua..ub, va..vb): the fallback while a tile is made.
  const blitPic = (ua: number, va: number, ub: number, vb: number) => {
    const ca = Math.max(ua, 0);
    const cb = Math.min(ub, W);
    const cc = Math.max(va, 0);
    const cd = Math.min(vb, W);
    if (cb <= ca || cd <= cc) return;
    gc.drawImage(bgCanvas, ca * picPx, cc * picPx, (cb - ca) * picPx, (cd - cc) * picPx, toDev(ca), toDevY(cc), toDev(cb) - toDev(ca), toDevY(cd) - toDevY(cc));
  };
  const need = sc * dpr; // device px per world unit
  if (u1 > u0 && v1 > v0) {
    if (need <= picPx) {
      blitPic(u0, v0, u1, v1);
    } else {
      let level = 0;
      while (TILE_S0 * 2 ** level < need && level < 7) level++;
      const T = TILE_PX / (TILE_S0 * 2 ** level);
      const i0 = Math.floor(u0 / T);
      const i1 = Math.floor((u1 - 1e-6) / T);
      const j0 = Math.floor(v0 / T);
      const j1 = Math.floor((v1 - 1e-6) / T);
      // Missing tiles, nearest the centre first: make one (two when few are visible) per frame, blur the rest.
      const missing: { i: number; j: number; d: number }[] = [];
      for (let j = j0; j <= j1; j++) {
        for (let i = i0; i <= i1; i++) {
          const ua = i * T;
          const va = j * T;
          const tile = tileFor(bm, level, i, j, false);
          if (tile) {
            const dx0 = toDev(ua);
            const dy0 = toDevY(va);
            gc.drawImage(tile, dx0, dy0, toDev(ua + T) - dx0, toDevY(va + T) - dy0);
          } else {
            missing.push({ i, j, d: Math.hypot(ua + T / 2 - uc, va + T / 2 - vc) });
          }
        }
      }
      missing.sort((a, b) => a.d - b.d);
      let made = 0;
      const t0 = performance.now();
      for (const m of missing) {
        if (made === 0 || (performance.now() - t0 < 5 && made < 2)) {
          const tile = tileFor(bm, level, m.i, m.j, true);
          made++;
          if (tile) {
            const dx0 = toDev(m.i * T);
            const dy0 = toDevY(m.j * T);
            gc.drawImage(tile, dx0, dy0, toDev((m.i + 1) * T) - dx0, toDevY((m.j + 1) * T) - dy0);
            continue;
          }
        }
        blitPic(m.i * T, m.j * T, (m.i + 1) * T, (m.j + 1) * T);
      }
    }
  }

  gc.setTransform(dpr, 0, 0, dpr, 0, 0);
  gc.imageSmoothingEnabled = true;
  // The bonus 3D view: buildings in view lifted into oblique extrusions over the flat picture, once zoomed in.
  if (getMapBuildings() === 'raised' && sc / vp.minScale >= RAISE_MIN_ZOOM) {
    const inV = bgWorld.boxes.filter((bx) =>
      SX(bx.minX) > -60 && SX(bx.maxX) < pw + 60 && SY(bx.minZ) > -60 && SY(bx.maxZ) < ph + 60);
    const shades = { roof: hexColor(MAP.building), light: '#9a9588', dark: '#6f6b62' };
    gc.strokeStyle = OUTLINE;
    gc.lineWidth = 1;
    for (const ex of extrudeBuildings(inV)) {
      for (const f of extrusionFaces(ex.box, SX, SY, raisePx(ex.h, sc / vp.minScale))) {
        gc.fillStyle = shades[f.shade];
        gc.beginPath();
        f.pts.forEach(([px, py], i) => (i ? gc.lineTo(px, py) : gc.moveTo(px, py)));
        gc.closePath();
        gc.fill();
        gc.stroke();
      }
    }
  }
  const onScreen = (x: number, y: number, m: number) => x > -m && x < pw + m && y > -m && y < ph + m;
  if (s.search) {
    gc.save();
    gc.beginPath();
    gc.rect(0, 0, pw, ph);
    gc.clip();
    drawSearchCircle(gc, SX(s.search.x), SY(s.search.z), s.search.r * sc, s.search, t, 1);
    gc.restore();
  }
  if (s.route && s.route.points.length >= 2) {
    drawRoute(gc, s.route.points, (x, z) => [SX(x), SY(z)], s.route.color, t, false);
  }
  // Badges and markers first (they keep their pixel size at every zoom); their names are laid out after (mapIcons.ts
  // layoutMapLabels), so no two names print on top of each other (G9#2): the active quest's first, then the region
  // names, the other quests' nearest first, the services', and (zoomed in past BIG_NAMES_ZOOM) the other places' and the
  // landmarks'. Each is kept inside the map and skipped where another name sits. Another player's name is the only one
  // drawn outside the layout, small, over their dot.
  const zoomed = sc / vp.minScale;
  const allNames = zoomed >= BIG_NAMES_ZOOM;
  const wishes: MapLabelWish[] = [];
  const badgeRects: MapLabelObstacle[] = []; // names keep off these (G9#2)
  const inView: Blip[] = [];
  const players: { text: string; x: number; y: number }[] = [];
  // The legend lists what is in view before the hidden kinds are taken out, so a hidden kind keeps its chip to turn back on.
  const inViewAll: Blip[] = bm.hiddenKinds.size === 0 ? inView : orig.blips.filter((b) => onScreen(SX(b.x), SY(b.z), 0));
  // Badges that would overlap another are left out, services first (G9 N5); the legend still lists them.
  const badgeSpots: BadgeSpot[] = [];
  s.blips.forEach((b, i) => {
    if (!isPlace(b) || (b.kind === 'tower' && !allNames)) return;
    const bx = SX(b.x);
    const by = SY(b.z);
    if (onScreen(bx, by, 40)) badgeSpots.push({ i, x: bx, y: by, prio: RIM_PLACES.has(b.kind) ? 0 : 1 });
  });
  const keptBadges = thinBadges(badgeSpots);
  s.blips.forEach((b, i) => {
    const bx = SX(b.x);
    const by = SY(b.z);
    if (!onScreen(bx, by, 40)) return;
    if (onScreen(bx, by, 0)) inView.push(b);
    if (isPlace(b)) {
      if (b.kind === 'tower' && !allNames) return; // downtown's skyline waits for the zoom
      if (!keptBadges.has(i)) return;
      drawPlaceIcon(gc, bx, by, BIG_BADGE_R, b.kind);
      badgeRects.push({ x: bx - BIG_BADGE_R, y: by - BIG_BADGE_R, w: 2 * BIG_BADGE_R, h: 2 * BIG_BADGE_R });
      const label = b.label ?? (b.kind === 'shop' ? PLACE_STYLE.shop.name : undefined);
      const service = RIM_PLACES.has(b.kind);
      if (label && (service || allNames)) {
        wishes.push({ text: labelCase(label), x: bx, y: by, side: 'below', size: 11, prio: (service ? 500 : 1000) + i });
      }
      return;
    }
    if (b.quest) {
      drawMarker(gc, bx, by, 8, t, b);
      const dist = Math.hypot(b.x - s.player.x, b.z - s.player.z);
      wishes.push({
        text: labelCase(b.quest), x: bx, y: by, side: 'above', size: 12, pad: 2,
        prio: b.kind === 'objective' ? 0 : 1 + Math.min(dist, 9e4) / 1e5,
      });
      return;
    }
    gc.fillStyle = b.color;
    gc.beginPath();
    gc.arc(bx, by, b.player ? 2 : 2.6, 0, Math.PI * 2);
    gc.fill();
    if (!b.player && b.label) {
      gc.strokeStyle = OUTLINE;
      gc.lineWidth = 1;
      gc.stroke();
    }
    if (!b.label) return;
    if (b.player) players.push({ text: b.label, x: bx, y: by - 5 });
    else if (allNames) wishes.push({ text: labelCase(b.label), x: bx, y: by, side: 'below', size: 11, prio: 1500 + i });
  });
  // One name per region, at its label point (the average of its border; two corner regions use an inner point), in the
  // layout like the rest. They fade out as you zoom in past about 2.5x the fitted view.
  const regionAlpha = clamp01(1 - (zoomed - 2.5) / 2.5);
  const regionSize = pw < 360 ? 10 : 12;
  if (regionAlpha > 0.02) {
    for (const id of REGION_IDS) {
      const r = REGIONS[id];
      const lp = LABEL_AT[id] ?? averagePoint(r.border);
      const rx = SX(lp[0]);
      const ry = SY(lp[1]);
      if (!onScreen(rx, ry, 0)) continue;
      // `below` puts the baseline LABEL_BELOW (20 px) under the point; lift the point so the name sits on it.
      wishes.push({ text: labelCase(r.name), x: rx, y: ry - 20, side: 'below', size: regionSize, prio: 0.5 });
    }
  }
  const regionNames = new Set(REGION_IDS.map((id) => labelCase(REGIONS[id].name)));
  const spots = layoutMapLabels(wishes, (text, size) => {
    gc.font = `700 ${size}px system-ui,sans-serif`;
    return gc.measureText(text).width;
  }, pw, ph, badgeRects);
  gc.textAlign = 'center';
  gc.lineWidth = 3;
  for (const sp of spots) {
    gc.font = `700 ${sp.wish.size}px system-ui,sans-serif`;
    if (sp.wish.prio === 0.5 && regionNames.has(sp.text)) {
      // A region's name: dark ink on the ground, no halo.
      gc.fillStyle = `rgba(0,0,0,${(0.65 * regionAlpha).toFixed(3)})`;
      gc.fillText(sp.text, sp.x, sp.y);
      continue;
    }
    // Quest names bob with their pin (the layout left room for it).
    const ly = sp.y + (sp.wish.pad ? pinBob(t, 8) : 0);
    gc.strokeStyle = 'rgba(0,0,0,.8)';
    gc.fillStyle = '#fff';
    gc.strokeText(sp.text, sp.x, ly);
    gc.fillText(sp.text, sp.x, ly);
  }
  gc.font = '700 11px system-ui,sans-serif';
  for (const p of players) {
    gc.strokeStyle = 'rgba(0,0,0,.8)';
    gc.strokeText(p.text, p.x, p.y);
    gc.fillStyle = '#fff';
    gc.fillText(p.text, p.x, p.y);
  }
  d.paintLegend(legendRowsFor(inViewAll, !!orig.route && orig.route.points.length >= 2));
  if (bm.flash && t > bm.flash.until && !d.reduceMotion) bm.flash = null;
  if (bm.flash && (d.reduceMotion || t <= bm.flash.until)) {
    const f = bm.flash;
    if (s.blips.some((b) => b.x === f.x && b.z === f.z)) {
      const fx = SX(f.x);
      const fy = SY(f.z);
      if (onScreen(fx, fy, 30)) {
        gc.lineWidth = 3;
        gc.strokeStyle = '#ffd23f';
        for (const off of [0, 0.5]) {
          const ph = d.reduceMotion ? 0.5 : (t * 1.2 + off) % 1;
          gc.globalAlpha = 1 - ph * 0.7;
          gc.beginPath();
          gc.arc(fx, fy, 14 + 10 * ph, 0, Math.PI * 2);
          gc.stroke();
        }
        gc.globalAlpha = 1;
      }
    }
  }
  // Player arrow.
  const cx = SX(s.player.x);
  const cy = SY(s.player.z);
  if (!onScreen(cx, cy, 12)) return;
  const fx = -Math.sin(s.player.yaw);
  const fy = -Math.cos(s.player.yaw);
  gc.beginPath();
  gc.moveTo(cx + fx * 9, cy + fy * 9);
  gc.lineTo(cx - fx * 4 - fy * 5, cy - fy * 4 + fx * 5);
  gc.lineTo(cx - fx * 4 + fy * 5, cy - fy * 4 - fx * 5);
  gc.closePath();
  gc.fillStyle = '#fff';
  gc.fill();
  gc.strokeStyle = 'rgba(0,0,0,.7)';
  gc.lineWidth = 1.5;
  gc.stroke();
}
