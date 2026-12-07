// Gnome Theft Auto HUD: Hat Watch hats, health bar, gun and ammo, flight readout, cracked count, crosshair, prompts,
// toasts, a biome label, a big banner and a minimap. Everything lives in one #gta-hud container appended to #ui.
import { prefabIconElement } from '@lawn/prefabs';
import { GUNS } from './config';
import { REGIONS, REGION_IDS } from './worldBuild/levels';
import { Blip, GunKind, Hud, HudState, World } from './types';
import { isTyping, KEYS } from './engine/keys';
import { BIG_BADGE_R, type BadgeSpot, drawPlaceIcon, isPlace, labelCase, layoutMapLabels, type MapLabelObstacle, thinBadges, PLACE_STYLE, RIM_PLACES, type MapLabelWish, type PlaceKind } from './map/mapIcons';
import { touchClusterTop } from './engine/input';
import { setToastRect } from './npc/bubbleClamp';
import { activityHidesGun, currentTouchActivity } from './engine/activityMode';
import { currentInterior } from './interiors/runtime';
import { drawRoute } from './highways/routeDraw';
import { filterBlips, legendKeyOf, PLAYER_KEY, ROUTE_KEY, toggleHidden, VEHICLE_KEY } from './map/mapLegend';
import { searchBlips } from './map/mapSearch';
import { extrudeBuildings, extrusionFaces, getMapBuildings, setMapBuildings, raisePx, RAISE_MIN_ZOOM } from './map/mapBuildings';
import { clampView, fitScale, fitView, panBy, zoomAt, type MapView, type MapViewport } from './map/bigMapView';
import { registerAction } from './ui/actions';
import { controlsFor, esc, fillHint, glyphHtml, glyphText } from './ui/glyphs';
import { currentGlyphSet, onInputSourceChange } from './ui/inputSource';
import { drawMeter, pipsSvg } from './hud/faces';
import { HUD_CSS } from './hud/hudCss';
import { clamp01, dryColor, evadeLabel, regionCardText, richNodes } from './hud/hudText';
import { LegendRow, drawLegendIcon, groupLegendRows, legendRowsFor } from './hud/legendRows';
import { MAP, OUTLINE, drawEdgePointer, drawMarker, drawSearchCircle, hexColor, kindColor, pinBob } from './hud/markers';
import { capMinimapPins, minimapPlaces, minimapPx } from './hud/minimapLogic';
import { buildBackground, paintWorld } from './hud/paintWorld';
import { el } from './core/dom';
export { HEAT_PIPS, heatPips } from './hud/faces';
export { evadeLabel, regionCardText } from './hud/hudText';
export { groupLegendRows } from './hud/legendRows';
export { MINIMAP_PINS, MINIMAP_PLACES, MINIMAP_SERVICES, capMinimapPins, minimapPlaces } from './hud/minimapLogic';
export { wobblyBorder } from './hud/worldLayers';

// Centred crosshair: a dot with four ticks. A dark halo under a white line reads on light and dark ground.
const TICKS = 'M12 3.5V8.5M12 15.5V20.5M3.5 12H8.5M15.5 12H20.5';
const CROSS_SVG =
  '<svg viewBox="0 0 24 24" aria-hidden="true">' +
  `<path d="${TICKS}" fill="none" stroke="rgba(0,0,0,.65)" stroke-width="3.4" stroke-linecap="round"/>` +
  '<circle cx="12" cy="12" r="2.4" fill="rgba(0,0,0,.65)"/>' +
  `<path d="${TICKS}" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/>` +
  '<circle cx="12" cy="12" r="1.3" fill="#fff"/></svg>';

const MAP_RANGE = 150;            // the minimap shows this far from the player, each way
const MAP_VIEW = MAP_RANGE * 2;   // world units across the minimap
/** Longest side of the map background picture, px (a phone-sized texture); the world is drawn scaled to fit. */
const MAP_BLANK = '#0b0d10';
const BIOME_SHOW_MS = 3000;
/** D38: how long Kiln-Debt shows after it changes, and the stunt count after a landing, ms. */
const DEBT_SHOW_MS = 4000;
const STUNTS_SHOW_MS = 5000;
/** G7#22: how long a vehicle's name pill shows after you get in, ms. */
const VEHICLE_NAME_MS = 3000;
/** Toasts on screen at once (desktop, phone), and the most that may wait. */
const TOAST_MAX = 3;
const TOAST_MAX_PHONE = 2;
const TOAST_QUEUE_MAX = 6;
const HELP_TOUCH = 'Stick to move · drag to look · Aim · Fire · Reload · Enter / Exit';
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


export function createHud(ui: HTMLElement): Hud {
  const root = el('div');
  root.id = 'gta-hud';
  const style = el('style');
  style.textContent = HUD_CSS;
  root.append(style);

  // Top-left: acorns, then only what matters now (D38): Kiln-Debt after it changes, Cracked under the watch, stunts after
  // one lands, the flight readout, a buff, the clock on its own line and the objective.
  const tl = el('div', 'gta-tl');
  // The status, under the minimap's button row (G9#16): Clay's face and bar, then (under the watch only) the Hat Watch's
  // face, its hat pips and how to lose it. Read-outs, not buttons: no round chrome.
  const statusEl = el('div', 'gta-status');
  const lifeRow = el('div', 'gta-srow');
  const lifeEl = el('span', 'gta-meter');
  lifeEl.setAttribute('aria-label', 'Clay');
  const clayBar = el('div', 'gta-clay');
  const clayFill = el('div', 'gta-clay-fill');
  clayBar.append(clayFill);
  lifeRow.append(clayBar, lifeEl);
  const wantedRow = el('div', 'gta-srow gta-wanted');
  const wantedEl = el('span', 'gta-meter');
  wantedEl.setAttribute('aria-label', 'Hat Watch');
  const pipsEl = el('div', 'gta-pips');
  wantedRow.append(pipsEl, wantedEl);
  // E23: how to lose the Hat Watch, under the pips.
  const evadeEl = el('div', 'gta-evade');
  const evadeBar = el('div', 'gta-evade-bar');
  const evadeFill = el('div', 'gta-evade-fill');
  const evadeLabelEl = el('div', 'gta-evade-label');
  evadeBar.append(evadeFill);
  evadeEl.append(evadeLabelEl, evadeBar);
  statusEl.append(lifeRow, wantedRow, evadeEl);
  // Under the status: the gun with its ammo over it, then the gun's name (and RELOADING, when it applies).
  const gunBlock = el('div', 'gta-gunblock');
  const gunName = el('span', 'gta-gunname');
  const gunBox = el('span', 'gta-gunbox');
  const gunIcon = el('span', 'gta-gunicon');
  const ammoEl = el('span', 'gta-ammo', '0 / 0');
  gunBox.append(gunIcon, ammoEl);
  const reloadEl = el('span', 'gta-reload', 'RELOADING');
  gunBlock.append(gunBox, gunName, reloadEl);
  const hoaEl = el('div', 'gta-hoa', 'HOA ENFORCEMENT');
  const flightEl = el('div', 'gta-flight');
  const altEl = el('div');
  const spdEl = el('div');
  const chuteEl = el('div', 'gta-chute', 'PARACHUTE');
  flightEl.append(altEl, spdEl, chuteEl);
  flightEl.style.display = 'none';
  chuteEl.style.display = 'none';
  const acornsEl = el('div', 'gta-acorns');
  acornsEl.style.display = 'none';
  const debtEl = el('div', 'gta-debt');
  debtEl.style.display = 'none';
  const crackedEl = el('div', 'gta-cracked', 'Cracked: 0');
  crackedEl.style.display = 'none';
  const stuntsEl = el('div', 'gta-stunts');
  stuntsEl.style.display = 'none';
  const timeEl = el('div', 'gta-time');
  const buffEl = el('div', 'gta-buff');
  buffEl.style.display = 'none';
  const questEl = el('div', 'gta-quest');
  tl.append(hoaEl, flightEl, acornsEl, debtEl, crackedEl, stuntsEl, buffEl, timeEl, questEl);
  // The help line is the first eight foot controls, each with its device's glyph (touch: the touch words).
  const help = el('div', 'gta-help');
  const helpSet = currentGlyphSet();
  if (helpSet === 'touch') {
    help.textContent = HELP_TOUCH;
  } else {
    help.innerHTML = controlsFor(helpSet, 'foot')
      .slice(0, 8)
      .map((r) => `${r.html} ${esc(r.label)}`)
      .join(' · ');
  }
  tl.append(help);
  setTimeout(() => help.remove(), 8000);

  // Top-right: minimap.
  const tr = el('div', 'gta-tr');
  const mapCanvas = el('canvas', 'gta-map');
  tr.append(mapCanvas);
  const mapCtx = mapCanvas.getContext('2d');

  const toasts = el('div', 'gta-toasts');
  const cross = el('div', 'gta-cross');
  cross.innerHTML = CROSS_SVG;
  const biomeEl = el('div', 'gta-biome');
  const bannerBox = el('div', 'gta-banner');
  const calloutBox = el('div', 'gta-callout');
  const flashEl = el('div', 'gta-flash');

  // Bottom-centre: vehicle name, boost bar and prompt.
  const bottom = el('div', 'gta-bottom');
  const vehicleEl = el('div', 'gta-pill gta-fade');
  const boostWrap = el('div', 'gta-boost-wrap');
  const boostFill = el('div', 'gta-boost-fill');
  boostWrap.append(boostFill);
  // The prompt is a glyph (the interact key on this device; empty on touch) then the text.
  const promptEl = el('div', 'gta-pill');
  const promptGlyph = el('span');
  const promptText = el('span');
  promptEl.append(promptGlyph, promptText);
  const paintPromptGlyph = () => {
    const g = glyphHtml('interact');
    promptGlyph.innerHTML = g ? `${g} ` : '';
  };
  paintPromptGlyph();
  // Shown the first time the player enters a vehicle or aircraft (keyboard / pad only), then hidden after a few seconds.
  const vhintEl = el('div', 'gta-pill gta-vhint');
  vhintEl.style.display = 'none';
  vehicleEl.style.display = 'none';
  promptEl.style.display = 'none';
  bottom.append(vehicleEl, boostWrap, promptEl, vhintEl);

  const online = el('div', 'gta-online');
  online.style.display = 'none';

  // Big map: click or tap the minimap, or press the map key (M), to see the whole world. Drag pans, wheel / pinch /
  // double-tap zooms; the X button, M or Esc closes it.
  const big = el('div', 'gta-big');
  const bigStage = el('div', 'gta-bigstage col');
  const bigCol = el('div', 'gta-bigcol');
  const bigMapBox = el('div', 'gta-bigmap');
  const bigCanvas = el('canvas');
  const bigBar = el('div', 'gta-bigbar');
  const bigHint = el('div', 'gta-bighint');
  const paintBigHint = () => {
    bigHint.textContent = `Drag to move, pinch or wheel to zoom, ${glyphText('map')} or ${glyphText('close')} to close`;
  };
  paintBigHint();
  // The glyphs change when the player switches device (keyboard, pad, touch).
  onInputSourceChange(() => {
    paintPromptGlyph();
    paintBigHint();
  });
  // The legend is a toggle: on by default only when both sides of the screen are 700 px or more, off on phones.
  let legendOn = Math.min(window.innerWidth, window.innerHeight) >= 700;
  const legendBtn = el('button', 'gta-legendbtn', 'Legend');
  legendBtn.type = 'button';
  legendBtn.setAttribute('aria-pressed', String(legendOn));
  const legendPanel = el('div', 'gta-legendpanel');
  const bigBtn = (cls: string, label: string, text: string, run: () => void): HTMLButtonElement => {
    const b = el('button', `gta-bmbtn ${cls}`, text);
    b.type = 'button';
    b.setAttribute('aria-label', label);
    b.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      e.preventDefault();
      run();
    });
    return b;
  };
  // The buttons are wired after the view code below; each one calls through these.
  const bigActs = { zoomIn: () => {}, zoomOut: () => {}, home: () => {}, close: () => {}, legend: () => {} };
  legendBtn.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    e.preventDefault();
    bigActs.legend();
  });
  bigMapBox.append(
    bigCanvas,
    bigBtn('gta-bmclose', 'Close map', '✕', () => bigActs.close()),
    bigBtn('gta-bmhome', 'Centre on me', '◎', () => bigActs.home()),
    bigBtn('gta-bmout', 'Zoom out', '−', () => bigActs.zoomOut()),
    bigBtn('gta-bmin', 'Zoom in', '+', () => bigActs.zoomIn()),
  );
  const b3dBtn = el('button', 'gta-b3d', '3D');
  b3dBtn.type = 'button';
  b3dBtn.setAttribute('aria-label', '3D buildings');
  const paint3d = () => b3dBtn.setAttribute('aria-pressed', String(getMapBuildings() === 'raised'));
  paint3d();
  window.addEventListener('gta:map-buildings', paint3d);
  b3dBtn.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    e.preventDefault();
    setMapBuildings(getMapBuildings() === 'raised' ? 'flat' : 'raised');
  });
  bigBar.append(legendBtn, b3dBtn, bigHint);
  const searchRow = el('div', 'gta-bmsearch');
  const searchInput = el('input');
  searchInput.type = 'search';
  searchInput.setAttribute('enterkeyhint', 'search');
  searchInput.autocomplete = 'off';
  searchInput.placeholder = 'Search the map';
  searchInput.setAttribute('aria-label', 'Search the map');
  const searchRes = el('div', 'gta-bmres');
  searchRow.append(searchInput, searchRes);
  bigCol.append(searchRow, bigMapBox, bigBar);
  bigStage.append(bigCol, legendPanel);
  big.append(bigStage);

  const rcol = el('div', 'gta-rcol');
  rcol.append(statusEl, gunBlock, online);
  root.append(tl, tr, rcol, toasts, cross, biomeEl, bannerBox, calloutBox, flashEl, bottom, big);
  ui.append(root);

  // ---- Minimap -------------------------------------------------------------------------------------------------
  // Objective pins turn and bob; players who ask for less motion get them still.
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clock = () => (reduceMotion ? 0 : performance.now() / 1000);
  let size = 0;
  let mapDpr = 1;
  let bgCanvas: HTMLCanvasElement | null = null;
  let bgHalf = 0; // the world half the background picture covers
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
    if (bgCanvas) {
      const H = bgHalf;
      const picPx = bgCanvas.width / (2 * H); // picture px per world unit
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
          bgCanvas, cx0 * picPx, cy0 * picPx, (cx1 - cx0) * picPx, (cy1 - cy0) * picPx,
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

  sizeMap(minimapPx());

  // ---- Big map ---------------------------------------------------------------------------------------------------
  let bigOpen = false;
  // The map's viewport, CSS px: a square on a desktop, the whole safe area on a phone (G9#13, `bigFull`).
  let bigW = 0;
  let bigH = 0;
  let bigFull = false;
  let bigLast: HudState | null = null;
  let hiddenKinds: ReadonlySet<string> = new Set(); // legend keys the player turned off (in memory only)
  let flash: { x: number; z: number; until: number } | null = null;
  let view: MapView = { cx: 0, cz: 0, scale: 0.1 };
  let bgWorld: World | null = null;
  const BIG_ZOOM_MAX = 12; // times the fitted scale
  /** Zoom (times the fitted view) from which the big map names the ordinary places and landmarks (G9#2). */
  const BIG_NAMES_ZOOM = 1.6;
  const bigVp = (): MapViewport => {
    const minScale = fitScale(bigW, bigH, bgHalf);
    return { w: bigW, h: bigH, half: bgHalf, minScale, maxScale: Math.max(minScale * BIG_ZOOM_MAX, 1.5) };
  };

  // Tiles: the map is re-drawn per zoom level into 512 px tiles (a small LRU), so it stays sharp at every zoom. Up to the
  // whole-world picture's own detail the picture itself is drawn.
  const TILE_PX = 512;
  const TILE_MAX = 64;
  const TILE_S0 = 0.125; // level 0: px per world unit; each level doubles it
  const tiles = new Map<string, HTMLCanvasElement>();
  function tileFor(level: number, i: number, j: number, make: boolean): HTMLCanvasElement | null {
    const key = `${level}/${i}/${j}`;
    const have = tiles.get(key);
    if (have) {
      tiles.delete(key); // most recently used goes last
      tiles.set(key, have);
      return have;
    }
    if (!make || !bgWorld) return null;
    let c: HTMLCanvasElement | undefined;
    if (tiles.size >= TILE_MAX) {
      const oldest = tiles.keys().next().value as string;
      c = tiles.get(oldest);
      tiles.delete(oldest);
    }
    if (!c) {
      c = document.createElement('canvas');
      c.width = TILE_PX;
      c.height = TILE_PX;
    }
    const g = c.getContext('2d');
    if (!g) return null;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, TILE_PX, TILE_PX);
    const s = TILE_S0 * 2 ** level;
    const T = TILE_PX / s;
    paintWorld(g, bgWorld, s, i * TILE_PX, j * TILE_PX, { u0: i * T, v0: j * T, u1: (i + 1) * T, v1: (j + 1) * T });
    tiles.set(key, c);
    return c;
  }

  /** Lay the big map out for the window: the map's viewport, and where the legend goes (beside it, below it, or over it). */
  type LegendSpot = 'side' | 'below' | 'over';
  let legendSpot: LegendSpot = 'over';
  let layoutKey = '';
  let legendRoomSide = 0;
  // A phone (a coarse pointer, or a short side under 600 px) gets the whole safe area as the map (G9#13).
  const coarse = matchMedia('(pointer: coarse)');
  function layoutBig(): void {
    const iw = window.innerWidth;
    const ih = window.innerHeight;
    const dpr = window.devicePixelRatio || 1;
    const key = `${iw}x${ih}@${dpr}`;
    if (key === layoutKey && bigW > 0) return;
    layoutKey = key;
    const landscape = iw >= ih;
    const full = coarse.matches || Math.min(iw, ih) < 600;
    let w: number;
    let h: number;
    if (full) {
      // The overlay's padding is the safe area (at least 6 px); the map takes the rest, a rectangle.
      const cs = getComputedStyle(big);
      const padX = (parseFloat(cs.paddingLeft) || 6) + (parseFloat(cs.paddingRight) || 6);
      const padY = (parseFloat(cs.paddingTop) || 6) + (parseFloat(cs.paddingBottom) || 6);
      w = Math.max(160, Math.floor(iw - padX - 4));
      h = Math.max(160, Math.floor(ih - padY - 4 - 52)); // minus the search row
    } else {
      w = h = Math.max(160, Math.floor(Math.min(iw - 24, ih - 90 - 52)));
    }
    const fitted = bigW === 0 || view.scale <= fitScale(bigW, bigH, bgHalf) * 1.001;
    if (full !== bigFull) {
      bigFull = full;
      big.classList.toggle('full', full);
      (full ? bigMapBox : bigCol).append(bigBar);
    }
    if (w !== bigW || h !== bigH || Math.round(w * dpr) !== bigCanvas.width || Math.round(h * dpr) !== bigCanvas.height) {
      bigW = w;
      bigH = h;
      bigCanvas.style.width = `${w}px`;
      bigCanvas.style.height = `${h}px`;
      bigCanvas.width = Math.round(w * dpr);
      bigCanvas.height = Math.round(h * dpr);
      const vp = bigVp();
      view = fitted ? fitView(vp) : clampView(view, vp);
    }
    // Room for the legend outside the map square (a phone keeps it over the map, as a sheet at the bottom).
    const roomSide = iw - w - 24 - 12;
    const roomBelow = ih - h - 90 - 52 - 12;
    let spot: LegendSpot = 'over';
    if (!full && landscape && roomSide >= 210) spot = 'side';
    else if (!full && !landscape && roomBelow >= 110) spot = 'below';
    legendRoomSide = roomSide;
    if (spot !== legendSpot || legendPanel.parentElement === null) {
      legendSpot = spot;
      (spot === 'over' ? bigMapBox : bigStage).append(legendPanel);
    }
    bigStage.className = `gta-bigstage ${landscape ? 'row' : 'col'}`;
    legendPanel.className = `gta-legendpanel ${spot}${legendOn ? ' on' : ''}`;
    if (spot === 'side') legendPanel.style.maxHeight = `${h + 4}px`;
    else if (spot === 'below') legendPanel.style.maxHeight = `${Math.min(260, roomBelow)}px`;
    else legendPanel.style.maxHeight = '';
    legendPanel.style.width = spot === 'below' ? `${w + 4}px` : '';
    bigHint.style.maxWidth = `${Math.max(120, w - 70)}px`;
    searchRow.style.width = `${w + 4}px`;
    legendKey = ''; // the side legend's columns depend on the height
  }

  // The legend list (G9#14): only the kinds in view, in groups; beside the map it takes two columns when one would run
  // past the map's height. Rebuilt only when the set changes.
  let legendKey = '';
  const rowKey = (row: LegendRow): string =>
    row.place ?? row.blip?.kind ?? (row.route ? ROUTE_KEY : row.dot === '#7cf0ff' ? PLAYER_KEY : VEHICLE_KEY);
  function paintLegend(rows: LegendRow[]): void {
    const key = rows.map((r) => `${r.text}:${hiddenKinds.has(rowKey(r)) ? 0 : 1}`).join('|');
    if (key === legendKey) return;
    legendKey = key;
    const groups = groupLegendRows(rows);
    const kids: HTMLElement[] = [];
    if (hiddenKinds.size > 0) {
      const all = el('button', 'gta-chip allon', 'All on');
      all.type = 'button';
      all.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        e.preventDefault();
        hiddenKinds = new Set();
        if (bigLast && bigOpen) drawBig(bigLast);
      });
      kids.push(all);
    }
    // All off: hide every legend row, so one or two can be switched back on by tapping them.
    if (rows.some((r) => !hiddenKinds.has(rowKey(r)))) {
      const none = el('button', 'gta-chip alloff', 'All off');
      none.type = 'button';
      none.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        e.preventDefault();
        hiddenKinds = new Set(rows.map((r) => rowKey(r)));
        if (bigLast && bigOpen) drawBig(bigLast);
      });
      kids.push(none);
    }
    for (const g of groups) {
      const box = el('div', 'gta-lgroup');
      box.append(el('div', 'gta-lhead', g.name));
      for (const row of g.rows) {
        const k = rowKey(row);
        const shown = !hiddenKinds.has(k);
        const chip = el('button', `gta-chip${shown ? '' : ' off'}`);
        chip.type = 'button';
        chip.setAttribute('aria-pressed', String(shown));
        const c = el('canvas');
        drawLegendIcon(c, row);
        chip.append(c, el('span', undefined, row.text));
        chip.title = row.text;
        chip.addEventListener('pointerdown', (e) => {
          e.stopPropagation();
          e.preventDefault();
          hiddenKinds = toggleHidden(hiddenKinds, k);
          if (bigLast && bigOpen) drawBig(bigLast);
        });
        box.append(chip);
      }
      kids.push(box);
    }
    const closeMark = el('button', 'gta-legendclose', '✕');
    closeMark.type = 'button';
    closeMark.setAttribute('aria-label', 'Close legend');
    closeMark.addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); bigActs.legend(); });
    legendPanel.replaceChildren(closeMark, ...kids);
    if (legendSpot === 'side') {
      // A chip is about 44 px tall and a heading about 20: two columns when one would not fit, if there is room for them.
      const tall = rows.length * 48 + groups.length * 26;
      const cols = tall > bigH && legendRoomSide >= 460 ? 2 : 1;
      legendPanel.style.columnCount = String(cols);
      legendPanel.style.columnGap = '10px';
      legendPanel.style.width = `${Math.min(cols * 250, Math.max(210, legendRoomSide))}px`;
    } else {
      legendPanel.style.columnCount = '';
    }
  }

  // Search: the results are a dropdown over the top of the map.
  const KIND_NAMES: Record<string, string> = { main: 'Story mission', side: 'Side quest', objective: 'Objective', taxi: 'Taxi' };
  const kindName = (k: string): string | undefined => KIND_NAMES[k] ?? (PLACE_STYLE as Record<string, { name: string } | undefined>)[k]?.name;
  function clearSearch(): void {
    searchInput.value = '';
    searchRes.replaceChildren();
    searchRes.classList.remove('on');
    searchInput.blur();
  }
  function runSearch(): void {
    const text = searchInput.value;
    const hits = text.trim() === '' ? [] : searchBlips(bigLast?.blips ?? [], text, {
      max: 12, kindName,
    });
    searchRes.replaceChildren(...hits.map((h) => {
      const btn = el('button');
      btn.type = 'button';
      const kn = h.blip.kind ? kindName(h.blip.kind) : undefined;
      btn.append(el('small', undefined, kn ?? 'Marker'), document.createTextNode(h.name));
      const pick = (e: Event) => {
        e.stopPropagation();
        e.preventDefault();
        const b = h.blip;
        const key = legendKeyOf(b);
        if (hiddenKinds.has(key)) hiddenKinds = toggleHidden(hiddenKinds, key);
        const vp = bigVp();
        view = clampView({ cx: b.x, cz: b.z, scale: Math.max(view.scale, vp.minScale * 3) }, vp);
        flash = { x: b.x, z: b.z, until: clock() + 2500 };
        clearSearch();
        if (bigLast && bigOpen) drawBig(bigLast);
      };
      btn.addEventListener('pointerdown', pick);
      return btn;
    }));
    searchRes.classList.toggle('on', hits.length > 0);
  }
  searchInput.addEventListener('input', runSearch);
  for (const type of ['keydown', 'keyup', 'keypress']) {
    searchInput.addEventListener(type, (e) => {
      e.stopPropagation(); // typing never reaches the game's key handling (the map key would close the map)
      if (type === 'keydown' && (e as KeyboardEvent).key === 'Escape') {
        e.preventDefault();
        clearSearch();
      }
    });
  }

  function setBig(open: boolean) {
    if (open === bigOpen) return;
    bigOpen = open;
    big.classList.toggle('open', open);
    document.body.classList.toggle('gta-bigmap-open', open); // the touch buttons and dock sit above the HUD; hide them
    ptrs.clear();
    if (!open) clearSearch();
    if (open) {
      if (document.pointerLockElement) document.exitPointerLock();
      layoutBig();
      const vp = bigVp();
      // A phone opens the map filling its screen round you (the world is square, the screen is not); pinch out for all of it.
      view = bigFull && bigLast
        ? clampView({ cx: bigLast.player.x, cz: bigLast.player.z, scale: Math.max(bigW, bigH) / (2 * bgHalf) }, vp)
        : fitView(vp);
    }
  }
  registerAction('map', { run: () => setBig(!bigOpen) });
  mapCanvas.addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); setBig(true); });
  window.addEventListener('keydown', (e) => {
    if (isTyping(e) || e.repeat) return;
    // The map key only opens and closes the map: it never touches sound (mute is KEYS.mute, in audio.ts).
    if (e.code === KEYS.map) setBig(!bigOpen);
    else if (e.code === KEYS.close) setBig(false);
  });

  // Input: one pointer drags, two pinch, the wheel and a double tap zoom. Nothing reaches the game underneath.
  const ptrs = new Map<number, { x: number; y: number }>();
  let tap: { t: number; x: number; y: number; moved: boolean } | null = null;
  let lastTap: { t: number; x: number; y: number } | null = null;
  const local = (e: PointerEvent): { x: number; y: number } => {
    const r = bigCanvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const zoomBy = (sx: number, sy: number, f: number) => { view = zoomAt(view, bigVp(), sx, sy, f); };
  bigCanvas.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    e.preventDefault();
    try { bigCanvas.setPointerCapture(e.pointerId); } catch { /* a synthetic pointer */ }
    const p = local(e);
    ptrs.set(e.pointerId, p);
    tap = ptrs.size === 1 ? { t: performance.now(), x: p.x, y: p.y, moved: false } : null;
  });
  bigCanvas.addEventListener('pointermove', (e) => {
    e.stopPropagation();
    const prev = ptrs.get(e.pointerId);
    if (!prev) return;
    e.preventDefault();
    const p = local(e);
    const vp = bigVp();
    if (ptrs.size === 1) {
      view = panBy(view, vp, p.x - prev.x, p.y - prev.y);
      if (tap && Math.hypot(p.x - tap.x, p.y - tap.y) > 8) tap.moved = true;
    } else if (ptrs.size === 2) {
      let other: { x: number; y: number } | null = null;
      for (const [id, q] of ptrs) if (id !== e.pointerId) other = q;
      if (other) {
        const d0 = Math.hypot(prev.x - other.x, prev.y - other.y);
        const d1 = Math.hypot(p.x - other.x, p.y - other.y);
        const m0 = { x: (prev.x + other.x) / 2, y: (prev.y + other.y) / 2 };
        const m1 = { x: (p.x + other.x) / 2, y: (p.y + other.y) / 2 };
        if (d0 > 1) view = zoomAt(view, vp, m0.x, m0.y, d1 / d0);
        view = panBy(view, vp, m1.x - m0.x, m1.y - m0.y);
      }
    }
    ptrs.set(e.pointerId, p);
  });
  const endPointer = (e: PointerEvent) => {
    e.stopPropagation();
    if (!ptrs.has(e.pointerId)) return;
    const p = local(e);
    ptrs.delete(e.pointerId);
    if (tap && !tap.moved && e.type === 'pointerup' && performance.now() - tap.t < 350) {
      const now = performance.now();
      if (lastTap && now - lastTap.t < 380 && Math.hypot(p.x - lastTap.x, p.y - lastTap.y) < 30) {
        zoomBy(p.x, p.y, 2);
        lastTap = null;
      } else {
        lastTap = { t: now, x: p.x, y: p.y };
      }
    }
    tap = null;
  };
  bigCanvas.addEventListener('pointerup', endPointer);
  bigCanvas.addEventListener('pointercancel', endPointer);
  bigCanvas.addEventListener('wheel', (e) => {
    e.stopPropagation();
    e.preventDefault();
    const r = bigCanvas.getBoundingClientRect();
    const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaMode === 2 ? e.deltaY * 400 : e.deltaY;
    zoomBy(e.clientX - r.left, e.clientY - r.top, Math.exp(-dy * (e.ctrlKey ? 0.01 : 0.0018)));
  }, { passive: false });
  // The backdrop eats its input (a tap there no longer closes the map), so the game underneath hears nothing.
  for (const type of ['pointerdown', 'pointerup', 'pointermove', 'mousedown', 'mouseup', 'touchstart', 'touchmove', 'touchend', 'wheel', 'click', 'contextmenu']) {
    big.addEventListener(type, (e) => { e.stopPropagation(); if (e.target === big || e.target === bigStage) e.preventDefault(); }, { passive: false });
  }
  bigActs.zoomIn = () => zoomBy(bigW / 2, bigH / 2, 1.6);
  bigActs.zoomOut = () => zoomBy(bigW / 2, bigH / 2, 1 / 1.6);
  bigActs.home = () => {
    if (!bigLast) return;
    view = clampView({ cx: bigLast.player.x, cz: bigLast.player.z, scale: Math.max(view.scale, bigVp().minScale * 3) }, bigVp());
  };
  bigActs.close = () => setBig(false);
  bigActs.legend = () => {
    legendOn = !legendOn;
    legendBtn.setAttribute('aria-pressed', String(legendOn));
    legendPanel.classList.toggle('on', legendOn);
  };

  function drawBig(orig: HudState) {
    if (!bgCanvas || !bgWorld) return;
    bigLast = orig;
    const s: HudState = hiddenKinds.size === 0 ? orig
      : { ...orig, blips: filterBlips(orig.blips, hiddenKinds) as Blip[], route: hiddenKinds.has(ROUTE_KEY) ? null : orig.route };
    const t = clock();
    layoutBig();
    const pw = bigW;
    const ph = bigH;
    const dpr = window.devicePixelRatio || 1;
    const g = bigCanvas.getContext('2d');
    if (!g) return;
    const vp = bigVp();
    view = clampView(view, vp);
    const H = bgHalf;
    const W = 2 * H;
    const sc = view.scale;
    const SX = (x: number) => pw / 2 + (view.cx - x) * sc; // mirrored, as on the minimap
    const SY = (z: number) => ph / 2 + (view.cz - z) * sc;
    // The background, in device pixels with snapped tile edges so no seams show.
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = MAP_BLANK;
    g.fillRect(0, 0, bigCanvas.width, bigCanvas.height);
    g.imageSmoothingEnabled = true;
    const uc = H - view.cx; // the picture column at the screen centre
    const vc = H - view.cz;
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
      g.drawImage(bgCanvas!, ca * picPx, cc * picPx, (cb - ca) * picPx, (cd - cc) * picPx, toDev(ca), toDevY(cc), toDev(cb) - toDev(ca), toDevY(cd) - toDevY(cc));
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
            const tile = tileFor(level, i, j, false);
            if (tile) {
              const dx0 = toDev(ua);
              const dy0 = toDevY(va);
              g.drawImage(tile, dx0, dy0, toDev(ua + T) - dx0, toDevY(va + T) - dy0);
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
            const tile = tileFor(level, m.i, m.j, true);
            made++;
            if (tile) {
              const dx0 = toDev(m.i * T);
              const dy0 = toDevY(m.j * T);
              g.drawImage(tile, dx0, dy0, toDev((m.i + 1) * T) - dx0, toDevY((m.j + 1) * T) - dy0);
              continue;
            }
          }
          blitPic(m.i * T, m.j * T, (m.i + 1) * T, (m.j + 1) * T);
        }
      }
    }

    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.imageSmoothingEnabled = true;
    // The bonus 3D view: buildings in view lifted into oblique extrusions over the flat picture, once zoomed in.
    if (getMapBuildings() === 'raised' && sc / vp.minScale >= RAISE_MIN_ZOOM) {
      const inV = bgWorld.boxes.filter((bx) =>
        SX(bx.minX) > -60 && SX(bx.maxX) < pw + 60 && SY(bx.minZ) > -60 && SY(bx.maxZ) < ph + 60);
      const shades = { roof: hexColor(MAP.building), light: '#9a9588', dark: '#6f6b62' };
      g.strokeStyle = OUTLINE;
      g.lineWidth = 1;
      for (const ex of extrudeBuildings(inV)) {
        for (const f of extrusionFaces(ex.box, SX, SY, raisePx(ex.h, sc / vp.minScale))) {
          g.fillStyle = shades[f.shade];
          g.beginPath();
          f.pts.forEach(([px, py], i) => (i ? g.lineTo(px, py) : g.moveTo(px, py)));
          g.closePath();
          g.fill();
          g.stroke();
        }
      }
    }
    const onScreen = (x: number, y: number, m: number) => x > -m && x < pw + m && y > -m && y < ph + m;
    if (s.search) {
      g.save();
      g.beginPath();
      g.rect(0, 0, pw, ph);
      g.clip();
      drawSearchCircle(g, SX(s.search.x), SY(s.search.z), s.search.r * sc, s.search, t, 1);
      g.restore();
    }
    if (s.route && s.route.points.length >= 2) {
      drawRoute(g, s.route.points, (x, z) => [SX(x), SY(z)], s.route.color, t, false);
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
    const inViewAll: Blip[] = hiddenKinds.size === 0 ? inView : orig.blips.filter((b) => onScreen(SX(b.x), SY(b.z), 0));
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
        drawPlaceIcon(g, bx, by, BIG_BADGE_R, b.kind);
        badgeRects.push({ x: bx - BIG_BADGE_R, y: by - BIG_BADGE_R, w: 2 * BIG_BADGE_R, h: 2 * BIG_BADGE_R });
        const label = b.label ?? (b.kind === 'shop' ? PLACE_STYLE.shop.name : undefined);
        const service = RIM_PLACES.has(b.kind);
        if (label && (service || allNames)) {
          wishes.push({ text: labelCase(label), x: bx, y: by, side: 'below', size: 11, prio: (service ? 500 : 1000) + i });
        }
        return;
      }
      if (b.quest) {
        drawMarker(g, bx, by, 8, t, b);
        const d = Math.hypot(b.x - s.player.x, b.z - s.player.z);
        wishes.push({
          text: labelCase(b.quest), x: bx, y: by, side: 'above', size: 12, pad: 2,
          prio: b.kind === 'objective' ? 0 : 1 + Math.min(d, 9e4) / 1e5,
        });
        return;
      }
      g.fillStyle = b.color;
      g.beginPath();
      g.arc(bx, by, b.player ? 2 : 2.6, 0, Math.PI * 2);
      g.fill();
      if (!b.player && b.label) {
        g.strokeStyle = OUTLINE;
        g.lineWidth = 1;
        g.stroke();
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
      g.font = `700 ${size}px system-ui,sans-serif`;
      return g.measureText(text).width;
    }, pw, ph, badgeRects);
    g.textAlign = 'center';
    g.lineWidth = 3;
    for (const sp of spots) {
      g.font = `700 ${sp.wish.size}px system-ui,sans-serif`;
      if (sp.wish.prio === 0.5 && regionNames.has(sp.text)) {
        // A region's name: dark ink on the ground, no halo.
        g.fillStyle = `rgba(0,0,0,${(0.65 * regionAlpha).toFixed(3)})`;
        g.fillText(sp.text, sp.x, sp.y);
        continue;
      }
      // Quest names bob with their pin (the layout left room for it).
      const ly = sp.y + (sp.wish.pad ? pinBob(t, 8) : 0);
      g.strokeStyle = 'rgba(0,0,0,.8)';
      g.fillStyle = '#fff';
      g.strokeText(sp.text, sp.x, ly);
      g.fillText(sp.text, sp.x, ly);
    }
    g.font = '700 11px system-ui,sans-serif';
    for (const p of players) {
      g.strokeStyle = 'rgba(0,0,0,.8)';
      g.strokeText(p.text, p.x, p.y);
      g.fillStyle = '#fff';
      g.fillText(p.text, p.x, p.y);
    }
    paintLegend(legendRowsFor(inViewAll, !!orig.route && orig.route.points.length >= 2));
    if (flash && t > flash.until && !reduceMotion) flash = null;
    if (flash && (reduceMotion || t <= flash.until)) {
      const f = flash;
      if (s.blips.some((b) => b.x === f.x && b.z === f.z)) {
        const fx = SX(f.x);
        const fy = SY(f.z);
        if (onScreen(fx, fy, 30)) {
          g.lineWidth = 3;
          g.strokeStyle = '#ffd23f';
          for (const off of [0, 0.5]) {
            const ph = reduceMotion ? 0.5 : (t * 1.2 + off) % 1;
            g.globalAlpha = 1 - ph * 0.7;
            g.beginPath();
            g.arc(fx, fy, 14 + 10 * ph, 0, Math.PI * 2);
            g.stroke();
          }
          g.globalAlpha = 1;
        }
      }
    }
    // Player arrow.
    const cx = SX(s.player.x);
    const cy = SY(s.player.z);
    if (!onScreen(cx, cy, 12)) return;
    const fx = -Math.sin(s.player.yaw);
    const fy = -Math.cos(s.player.yaw);
    g.beginPath();
    g.moveTo(cx + fx * 9, cy + fy * 9);
    g.lineTo(cx - fx * 4 - fy * 5, cy - fy * 4 + fx * 5);
    g.lineTo(cx - fx * 4 + fy * 5, cy - fy * 4 - fx * 5);
    g.closePath();
    g.fillStyle = '#fff';
    g.fill();
    g.strokeStyle = 'rgba(0,0,0,.7)';
    g.lineWidth = 1.5;
    g.stroke();
  }

  // ---- Gun icon ------------------------------------------------------------------------------------------------
  let gunShown: string | null = null;
  function setGun(name: string) {
    if (name === gunShown) return;
    gunShown = name;
    const kind = (Object.keys(GUNS) as GunKind[]).find((k) => GUNS[k].name === name);
    let node: HTMLElement | null = null;
    try {
      node = prefabIconElement(kind ? GUNS[kind].prefab : undefined, '🔫', 40);
    } catch {
      node = null;
    }
    if (!node) {
      node = el('span', undefined, '🔫');
    }
    gunIcon.replaceChildren(node);
    gunName.textContent = name;
  }

  // ---- Biome label ---------------------------------------------------------------------------------------------
  let biomeTimer = 0;
  function showBiome(name: string) {
    biomeEl.textContent = name;
    biomeEl.classList.add('show');
    clearTimeout(biomeTimer);
    biomeTimer = window.setTimeout(() => biomeEl.classList.remove('show'), BIOME_SHOW_MS);
  }

  // The loading screen (loading/loader.ts) is still up or fading: the region card and the toasts wait for it (G9#31).
  const loading = (): boolean => document.getElementById('gta-loader') !== null;
  let pendingCard: string | null = null;

  // ---- Toast queue (G9, FX03's hand-off) ---------------------------------------------------------------------------
  // Toasts take turns instead of piling up: at most TOAST_MAX on screen (fewer on a phone), none while the loading
  // screen is up. A toast that says what the HUD already shows is dropped: the vehicle's name (its pill shows it) and
  // "Entering <region>" (the region card shows it).
  const toastQueue: { text: string; ms: number }[] = [];
  const toastShown = new Set<string>();
  const toastMax = (): number => (window.innerWidth < 600 || window.innerHeight <= 500 ? TOAST_MAX_PHONE : TOAST_MAX);
  const saysWhatHudShows = (text: string): boolean =>
    (last.vehicle !== undefined && last.vehicle !== null && text === last.vehicle) ||
    (last.biome !== undefined && text === `Entering ${last.biome}`);
  function showToast(text: string, ms: number): void {
    const t = el('div', 'gta-pill gta-toast');
    t.append(...richNodes(fillHint(text)));
    toasts.append(t);
    toastShown.add(text);
    setTimeout(() => t.classList.add('out'), Math.max(0, ms - 400));
    setTimeout(() => {
      t.remove();
      toastShown.delete(text);
      pumpToasts();
    }, ms);
    publishToastRect();
  }
  // The toast stack's rect goes to the speech-bubble clamp, only when it changes (G2 N5).
  let toastRectKey = '';
  function publishToastRect(): void {
    let key = '';
    let r: { x: number; y: number; w: number; h: number } | null = null;
    if (toasts.childElementCount > 0) {
      const b = toasts.getBoundingClientRect();
      r = { x: Math.round(b.left), y: Math.round(b.top), w: Math.round(b.width), h: Math.round(b.height) };
      key = `${r.x},${r.y},${r.w},${r.h}`;
    }
    if (key === toastRectKey) return;
    toastRectKey = key;
    setToastRect(r);
  }
  // The boost bar / prompt column sits just above the touch cluster in portrait (G7 N1); landscape lifts it only on overlap.
  let crossHidden = false;
  let bottomPx = 0;
  let landFrame = 0;
  let landLift = false;
  function placeBottom(): void {
    const top = touchClusterTop();
    let want = 0;
    if (top !== null) {
      if (innerHeight > innerWidth) want = Math.round(innerHeight - top + 10);
      else {
        // Landscape: the cluster is in a side corner. Lift only when the column really overlaps it (both axes); the
        // layout read is throttled to every 30th frame, so no forced layout each frame.
        if ((landFrame++ % 30) === 0) {
          const cl = document.querySelector<HTMLElement>('#gta-touch .gta-cluster');
          const c = cl?.getBoundingClientRect();
          // The column is wide; its pills are centred in it, so test each shown child, not the column. Once lifted, the
          // vertical test no longer applies: stay lifted while a pill is still above the cluster's width.
          const lifted = bottomPx > 0;
          landLift = !!c && [...bottom.children].some((k) => {
            const r = k.getBoundingClientRect();
            return r.height > 0 && (lifted || r.bottom > c.top - 4) && r.right > c.left && r.left < c.right;
          });
        }
        if (landLift) want = Math.round(innerHeight - top + 10);
      }
    } else landLift = false;
    if (want === bottomPx) return;
    bottomPx = want;
    bottom.style.bottom = want > 0 ? `${want}px` : '';
  }
  function pumpToasts(): void {
    publishToastRect();
    if (toastQueue.length === 0 || loading()) return;
    while (toastQueue.length > 0 && toastShown.size < toastMax()) {
      const next = toastQueue.shift()!;
      if (!saysWhatHudShows(next.text)) showToast(next.text, next.ms);
    }
  }

  // D38: the stats card's timed lines.
  let debtUntil = 0;
  let debtShown = false;
  let objectiveIsDebt = false;
  let crackedShown = false;
  let stuntsUntil = 0;
  let stuntsShown = false;
  let lastLifeLevel = -1;
  let vehicleTimer = 0;

  // ---- Per-frame state (DOM written only on change) ----------------------------------------------------------------
  const last: {
    heat?: number; health?: number; ammo?: number; mag?: number; reloading?: boolean; gun?: string;
    vehicle?: string | null; cracked?: number; acorns?: number; debt?: number; prompt?: string | null; online?: string | null;
    altitude?: number | null; speed?: number | null; chute?: boolean; biome?: string; district?: string | null;
    timeLabel?: string; boost?: number | null; buff?: string | null; stunts?: string;
    evadeText?: string | null; evadeFill?: number;
  } = {};

  // The vehicle hint: the controls of a car or aircraft, shown for 6 s when the player enters one (keyboard / pad only),
  // at most twice per mode per session.
  let lastMode: 'foot' | 'drive' | 'fly' = 'foot';
  const vhintShows: Record<'drive' | 'fly', number> = { drive: 0, fly: 0 };
  const VHINT_IDS = new Set<string>([
    'move', 'fire', 'boost', 'handbrake', 'horn', 'banger', 'radio', 'climb', 'descend', 'interact',
  ]);
  let vhintTimer = 0;
  function showVehicleHint(mode: 'drive' | 'fly') {
    const device = currentGlyphSet();
    if (device === 'touch' || vhintShows[mode] >= 2) return;
    const items = controlsFor(device, mode).filter((r) => VHINT_IDS.has(r.id) && r.html !== '');
    if (items.length === 0) return;
    vhintShows[mode]++;
    vhintEl.innerHTML = items.map((r) => `${r.html} ${esc(r.label)}`).join(' · ');
    vhintEl.style.display = '';
    clearTimeout(vhintTimer);
    vhintTimer = window.setTimeout(() => {
      vhintEl.style.display = 'none';
    }, 6000);
  }

  return {
    setWorld(world: World) {
      bgCanvas = buildBackground(world);
      bgHalf = world.half;
      bgWorld = world;
      tiles.clear();
    },
    bigMap: {
      open() { setBig(true); },
      close() { setBig(false); },
      isOpen: () => bigOpen,
      zoomTo(x: number, z: number, scale: number) {
        if (!bgWorld) return;
        setBig(true);
        layoutBig();
        view = clampView({ cx: x, cz: z, scale }, bigVp());
      },
    },
    set(s: HudState) {
      bigLast = s;
      {
        const text = s.search ? evadeLabel(s.search) : null;
        if (text !== last.evadeText) {
          last.evadeText = text;
          evadeEl.classList.toggle('on', text !== null);
          evadeLabelEl.textContent = text ?? '';
        }
        const fill = s.search ? Math.round(clamp01(s.search.evade) * 100) : 0;
        if (fill !== last.evadeFill) {
          last.evadeFill = fill;
          evadeFill.style.width = `${fill}%`;
        }
      }
      if (s.heat !== last.heat) {
        last.heat = s.heat;
        const isHoa = s.heat >= 4;
        const tier = isHoa ? 4 : Math.min(3, Math.max(0, Math.floor(s.heat)));
        const color = isHoa ? '#d4af37' : tier >= 3 ? '#ff5a4d' : '#2f55d4';
        // The Hat Watch row shows only under the watch (G9#16): the cop's face and the hat pips, GTA's stars.
        wantedRow.classList.toggle('on', s.heat > 0);
        if (s.heat > 0) {
          drawMeter(wantedEl, 'wanted', tier, color);
          pipsEl.innerHTML = pipsSvg(s.heat);
        }
        pipsEl.classList.toggle('hot', s.heat >= 1);
        wantedEl.classList.toggle('hoa', isHoa);
        hoaEl.classList.toggle('on', isHoa);
      }
      if (s.health !== last.health) {
        last.health = s.health;
        const v = clamp01(s.health);
        // Clay's stage counts up from crumbled to smug; the 3D face's damage level counts the other way.
        const level = 4 - Math.min(4, Math.floor(v * 5));
        if (level !== lastLifeLevel) {
          lastLifeLevel = level;
          drawMeter(lifeEl, 'life', level, dryColor(v));
        }
        clayFill.style.width = `${Math.round(v * 100)}%`;
        clayFill.style.backgroundColor = dryColor(v);
      }
      if (s.ammo !== last.ammo || s.mag !== last.mag) {
        last.ammo = s.ammo;
        last.mag = s.mag;
        ammoEl.textContent = `${s.ammo} / ${s.mag}`;
      }
      if (s.reloading !== last.reloading) {
        last.reloading = s.reloading;
        reloadEl.classList.toggle('on', s.reloading);
      }
      if (s.gun !== last.gun) {
        last.gun = s.gun;
        setGun(s.gun);
      }
      if (s.acorns !== last.acorns) {
        last.acorns = s.acorns;
        if (s.acorns === undefined) {
          acornsEl.style.display = 'none';
        } else {
          acornsEl.style.display = '';
          acornsEl.textContent = `🌰 ${s.acorns.toLocaleString()}`;
        }
      }
      // D38: Kiln-Debt shows for 4 s after it changes (the Ledger always shows it) and while the objective is about it.
      const now = performance.now();
      if (s.debt !== last.debt) {
        if (last.debt !== undefined && s.debt !== undefined) debtUntil = now + DEBT_SHOW_MS;
        last.debt = s.debt;
        if (s.debt !== undefined && s.debt > 0) debtEl.textContent = `Kiln-Debt: ${s.debt.toLocaleString()}`;
      }
      const debtOn = s.debt !== undefined && s.debt > 0 && (now < debtUntil || objectiveIsDebt);
      if (debtOn !== debtShown) {
        debtShown = debtOn;
        debtEl.style.display = debtOn ? '' : 'none';
      }
      // "Cracked" only while the Hat Watch is on you.
      if (s.cracked !== last.cracked) {
        last.cracked = s.cracked;
        crackedEl.textContent = `Cracked: ${s.cracked}`;
      }
      const crackedOn = s.heat > 0;
      if (crackedOn !== crackedShown) {
        crackedShown = crackedOn;
        crackedEl.style.display = crackedOn ? '' : 'none';
      }
      if (s.vehicle !== last.vehicle) {
        last.vehicle = s.vehicle;
        vehicleEl.style.display = s.vehicle === null ? 'none' : '';
        vehicleEl.textContent = s.vehicle ?? '';
        // The name shows as you get in, then fades so it never sits on a small vehicle (G7#22).
        vehicleEl.classList.remove('gone');
        clearTimeout(vehicleTimer);
        if (s.vehicle !== null) vehicleTimer = window.setTimeout(() => vehicleEl.classList.add('gone'), VEHICLE_NAME_MS);
      }
      // Entering a car or aircraft (only changes call into this; nothing runs on other frames).
      const mode: 'foot' | 'drive' | 'fly' = s.altitude !== null ? 'fly' : s.vehicle !== null ? 'drive' : 'foot';
      if (mode !== lastMode) {
        lastMode = mode;
        if (mode !== 'foot') showVehicleHint(mode);
      }
      if (s.prompt !== last.prompt) {
        last.prompt = s.prompt;
        promptEl.style.display = s.prompt === null ? 'none' : '';
        promptText.textContent = s.prompt ?? '';
      }
      if (s.online !== last.online) {
        last.online = s.online;
        online.style.display = s.online === null ? 'none' : '';
        online.textContent = s.online ?? '';
      }
      // Flight panel: only while altitude is known (flying or falling).
      const alt = s.altitude === null ? null : Math.round(s.altitude);
      if (alt !== last.altitude) {
        last.altitude = alt;
        flightEl.style.display = alt === null ? 'none' : '';
        altEl.textContent = alt === null ? '' : `ALT ${alt} m`;
      }
      const spd = s.speed === null ? null : Math.round(s.speed);
      if (spd !== last.speed) {
        last.speed = spd;
        spdEl.style.display = spd === null ? 'none' : '';
        spdEl.textContent = spd === null ? '' : `SPD ${spd}`;
      }
      if (s.chute !== last.chute) {
        last.chute = s.chute;
        chuteEl.style.display = s.chute ? '' : 'none';
      }
      // The region card waits for the loading screen to finish fading (G9#31), and names the biome once.
      if (s.biome !== last.biome || s.district !== last.district) {
        last.biome = s.biome;
        last.district = s.district;
        pendingCard = regionCardText(s.biome, s.district);
      }
      if (pendingCard !== null && !loading()) {
        showBiome(pendingCard);
        pendingCard = null;
      }
      if (s.timeLabel !== last.timeLabel) {
        last.timeLabel = s.timeLabel;
        timeEl.textContent = s.timeLabel ?? '';
      }
      // D38: stunts show for 5 s after one lands.
      const stuntText = s.stunts ? `Stunts: ${s.stunts.done}/${s.stunts.total}` : '';
      if (stuntText !== last.stunts) {
        if (last.stunts !== undefined && stuntText !== '') stuntsUntil = now + STUNTS_SHOW_MS;
        last.stunts = stuntText;
        stuntsEl.textContent = stuntText;
      }
      const stuntsOn = stuntText !== '' && now < stuntsUntil;
      if (stuntsOn !== stuntsShown) {
        stuntsShown = stuntsOn;
        stuntsEl.style.display = stuntsOn ? '' : 'none';
      }
      if (s.buff !== last.buff) {
        last.buff = s.buff;
        buffEl.style.display = s.buff ? '' : 'none';
        buffEl.textContent = s.buff ? `⚡ ${s.buff}` : '';
      }
      // Skates, skis and sleds have no boost bar (G8 N3).
      const boostVal = s.boost === undefined || s.boost === null || currentTouchActivity() !== null || activityHidesGun() ? null : Math.round(s.boost);
      if (boostVal !== last.boost) {
        last.boost = boostVal;
        boostWrap.style.display = boostVal === null ? 'none' : 'block';
        if (boostVal !== null) boostFill.style.width = `${Math.max(0, Math.min(100, boostVal))}%`;
      }
      // Crosshair: gone while the gun is put away (G8 N2).
      const crossHide = activityHidesGun() || document.body.dataset.holster !== undefined;
      if (crossHide !== crossHidden) {
        crossHidden = crossHide;
        cross.style.display = crossHide ? 'none' : '';
      }
      placeBottom();
      // A resize redraws at once, so the map never shows at the wrong size.
      const mapWant = minimapPx();
      if ((mapFrame++ & 1) === 0 || mapWant !== size) drawMap(s);
      if (bigOpen) drawBig(s);
      pumpToasts();
    },

    toast(text: string, ms = 2600) {
      // A toast already on screen or waiting is not said twice.
      if (toastShown.has(text) || toastQueue.some((q) => q.text === text)) return;
      toastQueue.push({ text, ms });
      // A long backlog keeps the newest few (old news is dropped, not shown late).
      while (toastQueue.length > TOAST_QUEUE_MAX) toastQueue.shift();
      pumpToasts();
    },

    setObjective(o: { title: string; lines: string[]; demo: boolean } | null) {
      questEl.replaceChildren();
      questEl.style.display = o ? 'block' : 'none';
      objectiveIsDebt = !!o && /kiln-debt|\bdebt\b/i.test(`${o.title} ${o.lines.join(' ')}`);
      if (!o) return;
      // Quiet by design: a small caption, then plain sentences with the names picked out in gold.
      const t = el('div', 'gta-qtitle', o.title);
      if (o.demo) t.append(el('span', 'gta-demo', 'DEMO'));
      questEl.append(t);
      for (const line of o.lines) {
        const row = el('div', 'gta-qline');
        row.append(...richNodes(fillHint(line)));
        questEl.append(row);
      }
    },

    setVisible(visible: boolean) {
      root.style.display = visible ? '' : 'none';
    },

    banner(text: string, ms = 2000) {
      const b = el('div', 'gta-banner-text', text);
      bannerBox.replaceChildren(b);
      setTimeout(() => b.classList.add('out'), Math.max(0, ms - 400));
      setTimeout(() => {
        if (b.parentNode === bannerBox) b.remove();
      }, ms);
    },

    callout(title: string, sub?: string) {
      const main = el('div', 'gta-callout-main', title);
      calloutBox.replaceChildren(main);
      if (sub) calloutBox.append(el('div', 'gta-callout-sub', sub));
      setTimeout(() => {
        if (main.parentNode === calloutBox) calloutBox.replaceChildren();
      }, 2200);
    },

    flash() {
      flashEl.style.transition = 'none';
      flashEl.style.opacity = '0.85';
      requestAnimationFrame(() => {
        flashEl.style.transition = 'opacity .32s ease-out';
        flashEl.style.opacity = '0';
      });
    },
  };
}
