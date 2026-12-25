// Gnome Theft Auto HUD: Hat Watch hats, health bar, gun and ammo, flight readout, cracked count, crosshair, prompts,
// toasts, a biome label, a big banner and a minimap. Everything lives in one #gta-hud container appended to #ui.
import { Hud, HudState, World } from './types';
import { isTyping, KEYS } from './engine/keys';
import { getMapBuildings, setMapBuildings } from './map/mapBuildings';
import { clampView } from './map/bigMapView';
import { registerAction } from './ui/actions';
import { controlsFor, esc, fillHint, glyphHtml, glyphText } from './ui/glyphs';
import { currentGlyphSet, onInputSourceChange } from './ui/inputSource';
import { HUD_CSS } from './hud/hudCss';
import { minimapPx } from './hud/minimapLogic';
import { buildBackground } from './hud/paintWorld';
import { createMinimap } from './hud/minimap';
import { createToastQueue } from './hud/toastQueue';
import { createStatusPanel, type LastState, loading } from './hud/statusPanel';
import { richNodes } from './hud/hudText';
import { el } from './core/dom';
import type { BigMapState, MapBackdrop } from './hud/bigMapState';
import { bigVp, layoutBig, setBig, wireBigInput, wireSearch, type LayoutDeps, type SearchDeps } from './hud/bigMapInput';
import { type LegendDeps, paintLegend } from './hud/bigMapLegend';
import { type DrawDeps, drawBig } from './hud/bigMapDraw';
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

const HELP_TOUCH = 'Stick to move · drag to look · Aim · Fire · Reload · Enter / Exit';


export function createHud(ui: HTMLElement): Hud {
  const root = el('div');
  root.id = 'gta-hud';
  const style = el('style');
  style.textContent = HUD_CSS;
  root.append(style);

  // The big map's closure state, gathered in one object (5C step 1). The big-map modules take it as `bm`.
  const bm: BigMapState = {
    bigOpen: false,
    bigW: 0,
    bigH: 0,
    bigFull: false,
    bigLast: null,
    hiddenKinds: new Set(), // legend keys the player turned off (in memory only)
    flash: null,
    view: { cx: 0, cz: 0, scale: 0.1 },
    bgWorld: null,
    legendOn: Math.min(window.innerWidth, window.innerHeight) >= 700,
    legendSpot: 'over',
    layoutKey: '',
    legendRoomSide: 0,
    legendKey: '',
    tiles: new Map(),
    ptrs: new Map(),
    tap: null,
    lastTap: null,
  };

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
  const legendBtn = el('button', 'gta-legendbtn', 'Legend');
  legendBtn.type = 'button';
  legendBtn.setAttribute('aria-pressed', String(bm.legendOn));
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
  // The whole-world background picture, shared by the minimap and the big map (set by setWorld).
  const backdrop: MapBackdrop = { canvas: null, half: 0 };
  const minimap = createMinimap({ canvas: mapCanvas, ctx: mapCtx, tr, backdrop, clock });
  minimap.sizeMap(minimapPx());

  // ---- Big map (the view, legend, search and input live in hud/bigMap*.ts) -----------------------------------------
  const coarse = matchMedia('(pointer: coarse)');
  const layoutDeps: LayoutDeps = { big, bigStage, bigCol, bigMapBox, bigBar, bigCanvas, bigHint, searchRow, legendPanel, coarse, backdrop };
  const layoutBigNow = (): void => layoutBig(bm, layoutDeps);
  const redrawBig = (): void => { if (bm.bigLast && bm.bigOpen) drawBig(bm, drawDeps, bm.bigLast); };
  const legendDeps: LegendDeps = { legendPanel, redraw: () => redrawBig(), toggleLegend: () => bigActs.legend() };
  const drawDeps: DrawDeps = {
    canvas: bigCanvas, backdrop, clock, reduceMotion, layout: layoutBigNow,
    paintLegend: (rows) => paintLegend(bm, legendDeps, rows),
  };
  const searchDeps: SearchDeps = { searchInput, searchRes, backdrop, clock, redraw: redrawBig };
  wireSearch(bm, searchDeps);
  const setBigOpen = (open: boolean): void => setBig(bm, { big, backdrop, layout: layoutBigNow, search: searchDeps }, open);
  registerAction('map', { run: () => setBigOpen(!bm.bigOpen) });
  mapCanvas.addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); setBigOpen(true); });
  window.addEventListener('keydown', (e) => {
    if (isTyping(e) || e.repeat) return;
    // The map key only opens and closes the map: it never touches sound (mute is KEYS.mute, in audio.ts).
    if (e.code === KEYS.map) setBigOpen(!bm.bigOpen);
    else if (e.code === KEYS.close) setBigOpen(false);
  });
  wireBigInput(bm, { acts: bigActs, big, bigStage, bigCanvas, legendBtn, legendPanel, backdrop, setOpen: setBigOpen });

  // Toasts, and the bottom column above the touch cluster: hud/toastQueue.ts.
  // A toast that says what the HUD already shows is dropped: the vehicle's name and "Entering <region>" (the region card shows them).
  const saysWhatHudShows = (text: string): boolean =>
    (last.vehicle !== undefined && last.vehicle !== null && text === last.vehicle) ||
    (last.biome !== undefined && text === `Entering ${last.biome}`);
  const toastQ = createToastQueue({ toasts, bottom, loading, saysWhatHudShows });

  // ---- Per-frame state (DOM written only on change) ----------------------------------------------------------------
  const last: LastState = {};

  // The status panels (hud/statusPanel.ts) write these elements, one function per panel.
  const panel = createStatusPanel({
    evadeEl, evadeLabelEl, evadeFill, wantedRow, wantedEl, pipsEl, hoaEl, lifeEl, clayFill, ammoEl, reloadEl,
    gunIcon, gunName, acornsEl, debtEl, crackedEl, vehicleEl, vhintEl, promptEl, promptText, online, flightEl,
    altEl, spdEl, chuteEl, biomeEl, timeEl, stuntsEl, buffEl, boostWrap, boostFill, cross,
  }, last);

  return {
    setWorld(world: World) {
      backdrop.canvas = buildBackground(world);
      backdrop.half = world.half;
      bm.bgWorld = world;
      bm.tiles.clear();
    },
    bigMap: {
      open() { setBigOpen(true); },
      close() { setBigOpen(false); },
      isOpen: () => bm.bigOpen,
      zoomTo(x: number, z: number, scale: number) {
        if (!bm.bgWorld) return;
        setBigOpen(true);
        layoutBigNow();
        bm.view = clampView({ cx: x, cz: z, scale }, bigVp(bm, backdrop));
      },
    },
    set(s: HudState) {
      bm.bigLast = s;
      panel.status(s);
      panel.gun(s);
      panel.stats(s);
      panel.vehicle(s);
      panel.promptOnline(s);
      panel.flight(s);
      panel.biome(s);
      panel.timers(s);
      panel.boost(s);
      panel.crosshair();
      toastQ.placeBottom();
      // A resize redraws at once, so the map never shows at the wrong size.
      const mapWant = minimapPx();
      if (minimap.due(mapWant)) minimap.draw(s);
      if (bm.bigOpen) drawBig(bm, drawDeps, s);
      toastQ.pump();
    },

    toast(text: string, ms = 2600) {
      toastQ.toast(text, ms);
    },

    setObjective(o: { title: string; lines: string[]; demo: boolean } | null) {
      questEl.replaceChildren();
      questEl.style.display = o ? 'block' : 'none';
      panel.setObjectiveDebt(!!o && /kiln-debt|\bdebt\b/i.test(`${o.title} ${o.lines.join(' ')}`));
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
