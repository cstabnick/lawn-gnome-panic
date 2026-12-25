// The big map's layout, search and input (pan, pinch, wheel, double tap, the buttons). Moved verbatim from hud.ts (epic 5).
import { PLACE_STYLE } from '../map/mapIcons';
import { legendKeyOf, toggleHidden } from '../map/mapLegend';
import { searchBlips } from '../map/mapSearch';
import { clampView, fitScale, fitView, type MapViewport, panBy, zoomAt } from '../map/bigMapView';
import { el } from '../core/dom';
import type { BigMapState, LegendSpot, MapBackdrop } from './bigMapState';

export const BIG_ZOOM_MAX = 12; // times the fitted scale
/** Zoom (times the fitted view) from which the big map names the ordinary places and landmarks (G9#2). */
export const BIG_NAMES_ZOOM = 1.6;

export function bigVp(bm: BigMapState, backdrop: MapBackdrop): MapViewport {
  const minScale = fitScale(bm.bigW, bm.bigH, backdrop.half);
  return { w: bm.bigW, h: bm.bigH, half: backdrop.half, minScale, maxScale: Math.max(minScale * BIG_ZOOM_MAX, 1.5) };
}

export interface LayoutDeps {
  big: HTMLElement;
  bigStage: HTMLElement;
  bigCol: HTMLElement;
  bigMapBox: HTMLElement;
  bigBar: HTMLElement;
  bigCanvas: HTMLCanvasElement;
  bigHint: HTMLElement;
  searchRow: HTMLElement;
  legendPanel: HTMLElement;
  coarse: MediaQueryList;
  backdrop: MapBackdrop;
}

/** Lay the big map out for the window: the map's viewport, and where the legend goes (beside it, below it, or over it). */
export function layoutBig(bm: BigMapState, d: LayoutDeps): void {
  const iw = window.innerWidth;
  const ih = window.innerHeight;
  const dpr = window.devicePixelRatio || 1;
  const key = `${iw}x${ih}@${dpr}`;
  if (key === bm.layoutKey && bm.bigW > 0) return;
  bm.layoutKey = key;
  const landscape = iw >= ih;
  // A phone (a coarse pointer, or a short side under 600 px) gets the whole safe area as the map (G9#13).
  const full = d.coarse.matches || Math.min(iw, ih) < 600;
  let w: number;
  let h: number;
  if (full) {
    // The overlay's padding is the safe area (at least 6 px); the map takes the rest, a rectangle.
    const cs = getComputedStyle(d.big);
    const padX = (parseFloat(cs.paddingLeft) || 6) + (parseFloat(cs.paddingRight) || 6);
    const padY = (parseFloat(cs.paddingTop) || 6) + (parseFloat(cs.paddingBottom) || 6);
    w = Math.max(160, Math.floor(iw - padX - 4));
    h = Math.max(160, Math.floor(ih - padY - 4 - 52)); // minus the search row
  } else {
    w = h = Math.max(160, Math.floor(Math.min(iw - 24, ih - 90 - 52)));
  }
  const fitted = bm.bigW === 0 || bm.view.scale <= fitScale(bm.bigW, bm.bigH, d.backdrop.half) * 1.001;
  if (full !== bm.bigFull) {
    bm.bigFull = full;
    d.big.classList.toggle('full', full);
    (full ? d.bigMapBox : d.bigCol).append(d.bigBar);
  }
  if (w !== bm.bigW || h !== bm.bigH || Math.round(w * dpr) !== d.bigCanvas.width || Math.round(h * dpr) !== d.bigCanvas.height) {
    bm.bigW = w;
    bm.bigH = h;
    d.bigCanvas.style.width = `${w}px`;
    d.bigCanvas.style.height = `${h}px`;
    d.bigCanvas.width = Math.round(w * dpr);
    d.bigCanvas.height = Math.round(h * dpr);
    const vp = bigVp(bm, d.backdrop);
    bm.view = fitted ? fitView(vp) : clampView(bm.view, vp);
  }
  // Room for the legend outside the map square (a phone keeps it over the map, as a sheet at the bottom).
  const roomSide = iw - w - 24 - 12;
  const roomBelow = ih - h - 90 - 52 - 12;
  let spot: LegendSpot = 'over';
  if (!full && landscape && roomSide >= 210) spot = 'side';
  else if (!full && !landscape && roomBelow >= 110) spot = 'below';
  bm.legendRoomSide = roomSide;
  if (spot !== bm.legendSpot || d.legendPanel.parentElement === null) {
    bm.legendSpot = spot;
    (spot === 'over' ? d.bigMapBox : d.bigStage).append(d.legendPanel);
  }
  d.bigStage.className = `gta-bigstage ${landscape ? 'row' : 'col'}`;
  d.legendPanel.className = `gta-legendpanel ${spot}${bm.legendOn ? ' on' : ''}`;
  if (spot === 'side') d.legendPanel.style.maxHeight = `${h + 4}px`;
  else if (spot === 'below') d.legendPanel.style.maxHeight = `${Math.min(260, roomBelow)}px`;
  else d.legendPanel.style.maxHeight = '';
  d.legendPanel.style.width = spot === 'below' ? `${w + 4}px` : '';
  d.bigHint.style.maxWidth = `${Math.max(120, w - 70)}px`;
  d.searchRow.style.width = `${w + 4}px`;
  bm.legendKey = ''; // the side legend's columns depend on the height
}

export interface SearchDeps {
  searchInput: HTMLInputElement;
  searchRes: HTMLElement;
  backdrop: MapBackdrop;
  clock: () => number;
  redraw: () => void;
}

// Search: the results are a dropdown over the top of the map.
const KIND_NAMES: Record<string, string> = { main: 'Story mission', side: 'Side quest', objective: 'Objective', taxi: 'Taxi' };
const kindName = (k: string): string | undefined => KIND_NAMES[k] ?? (PLACE_STYLE as Record<string, { name: string } | undefined>)[k]?.name;

export function clearSearch(d: SearchDeps): void {
  d.searchInput.value = '';
  d.searchRes.replaceChildren();
  d.searchRes.classList.remove('on');
  d.searchInput.blur();
}

function runSearch(bm: BigMapState, d: SearchDeps): void {
  const text = d.searchInput.value;
  const hits = text.trim() === '' ? [] : searchBlips(bm.bigLast?.blips ?? [], text, {
    max: 12, kindName,
  });
  d.searchRes.replaceChildren(...hits.map((h) => {
    const btn = el('button');
    btn.type = 'button';
    const kn = h.blip.kind ? kindName(h.blip.kind) : undefined;
    btn.append(el('small', undefined, kn ?? 'Marker'), document.createTextNode(h.name));
    const pick = (e: Event) => {
      e.stopPropagation();
      e.preventDefault();
      const b = h.blip;
      const key = legendKeyOf(b);
      if (bm.hiddenKinds.has(key)) bm.hiddenKinds = toggleHidden(bm.hiddenKinds, key);
      const vp = bigVp(bm, d.backdrop);
      bm.view = clampView({ cx: b.x, cz: b.z, scale: Math.max(bm.view.scale, vp.minScale * 3) }, vp);
      bm.flash = { x: b.x, z: b.z, until: d.clock() + 2500 };
      clearSearch(d);
      d.redraw();
    };
    btn.addEventListener('pointerdown', pick);
    return btn;
  }));
  d.searchRes.classList.toggle('on', hits.length > 0);
}

export function wireSearch(bm: BigMapState, d: SearchDeps): void {
  d.searchInput.addEventListener('input', () => runSearch(bm, d));
  for (const type of ['keydown', 'keyup', 'keypress']) {
    d.searchInput.addEventListener(type, (e) => {
      e.stopPropagation(); // typing never reaches the game's key handling (the map key would close the map)
      if (type === 'keydown' && (e as KeyboardEvent).key === 'Escape') {
        e.preventDefault();
        clearSearch(d);
      }
    });
  }
}

export interface OpenDeps {
  big: HTMLElement;
  backdrop: MapBackdrop;
  layout: () => void;
  search: SearchDeps;
}

export function setBig(bm: BigMapState, d: OpenDeps, open: boolean): void {
  if (open === bm.bigOpen) return;
  bm.bigOpen = open;
  d.big.classList.toggle('open', open);
  document.body.classList.toggle('gta-bigmap-open', open); // the touch buttons and dock sit above the HUD; hide them
  bm.ptrs.clear();
  if (!open) clearSearch(d.search);
  if (open) {
    if (document.pointerLockElement) document.exitPointerLock();
    d.layout();
    const vp = bigVp(bm, d.backdrop);
    // A phone opens the map filling its screen round you (the world is square, the screen is not); pinch out for all of it.
    bm.view = bm.bigFull && bm.bigLast
      ? clampView({ cx: bm.bigLast.player.x, cz: bm.bigLast.player.z, scale: Math.max(bm.bigW, bm.bigH) / (2 * d.backdrop.half) }, vp)
      : fitView(vp);
  }
}

export interface BigActs {
  zoomIn: () => void;
  zoomOut: () => void;
  home: () => void;
  close: () => void;
  legend: () => void;
}

export interface InputDeps {
  /** The buttons' actions; this fills them in. */
  acts: BigActs;
  big: HTMLElement;
  bigStage: HTMLElement;
  bigCanvas: HTMLCanvasElement;
  legendBtn: HTMLElement;
  legendPanel: HTMLElement;
  backdrop: MapBackdrop;
  setOpen: (open: boolean) => void;
}

// Input: one pointer drags, two pinch, the wheel and a double tap zoom. Nothing reaches the game underneath.
export function wireBigInput(bm: BigMapState, d: InputDeps): void {
  const local = (e: PointerEvent): { x: number; y: number } => {
    const r = d.bigCanvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const zoomBy = (sx: number, sy: number, f: number) => { bm.view = zoomAt(bm.view, bigVp(bm, d.backdrop), sx, sy, f); };
  d.bigCanvas.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    e.preventDefault();
    try { d.bigCanvas.setPointerCapture(e.pointerId); } catch { /* a synthetic pointer */ }
    const p = local(e);
    bm.ptrs.set(e.pointerId, p);
    bm.tap = bm.ptrs.size === 1 ? { t: performance.now(), x: p.x, y: p.y, moved: false } : null;
  });
  d.bigCanvas.addEventListener('pointermove', (e) => {
    e.stopPropagation();
    const prev = bm.ptrs.get(e.pointerId);
    if (!prev) return;
    e.preventDefault();
    const p = local(e);
    const vp = bigVp(bm, d.backdrop);
    if (bm.ptrs.size === 1) {
      bm.view = panBy(bm.view, vp, p.x - prev.x, p.y - prev.y);
      if (bm.tap && Math.hypot(p.x - bm.tap.x, p.y - bm.tap.y) > 8) bm.tap.moved = true;
    } else if (bm.ptrs.size === 2) {
      let other: { x: number; y: number } | null = null;
      for (const [id, q] of bm.ptrs) if (id !== e.pointerId) other = q;
      if (other) {
        const d0 = Math.hypot(prev.x - other.x, prev.y - other.y);
        const d1 = Math.hypot(p.x - other.x, p.y - other.y);
        const m0 = { x: (prev.x + other.x) / 2, y: (prev.y + other.y) / 2 };
        const m1 = { x: (p.x + other.x) / 2, y: (p.y + other.y) / 2 };
        if (d0 > 1) bm.view = zoomAt(bm.view, vp, m0.x, m0.y, d1 / d0);
        bm.view = panBy(bm.view, vp, m1.x - m0.x, m1.y - m0.y);
      }
    }
    bm.ptrs.set(e.pointerId, p);
  });
  const endPointer = (e: PointerEvent) => {
    e.stopPropagation();
    if (!bm.ptrs.has(e.pointerId)) return;
    const p = local(e);
    bm.ptrs.delete(e.pointerId);
    if (bm.tap && !bm.tap.moved && e.type === 'pointerup' && performance.now() - bm.tap.t < 350) {
      const now = performance.now();
      if (bm.lastTap && now - bm.lastTap.t < 380 && Math.hypot(p.x - bm.lastTap.x, p.y - bm.lastTap.y) < 30) {
        zoomBy(p.x, p.y, 2);
        bm.lastTap = null;
      } else {
        bm.lastTap = { t: now, x: p.x, y: p.y };
      }
    }
    bm.tap = null;
  };
  d.bigCanvas.addEventListener('pointerup', endPointer);
  d.bigCanvas.addEventListener('pointercancel', endPointer);
  d.bigCanvas.addEventListener('wheel', (e) => {
    e.stopPropagation();
    e.preventDefault();
    const r = d.bigCanvas.getBoundingClientRect();
    const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaMode === 2 ? e.deltaY * 400 : e.deltaY;
    zoomBy(e.clientX - r.left, e.clientY - r.top, Math.exp(-dy * (e.ctrlKey ? 0.01 : 0.0018)));
  }, { passive: false });
  // The backdrop eats its input (a tap there no longer closes the map), so the game underneath hears nothing.
  for (const type of ['pointerdown', 'pointerup', 'pointermove', 'mousedown', 'mouseup', 'touchstart', 'touchmove', 'touchend', 'wheel', 'click', 'contextmenu']) {
    d.big.addEventListener(type, (e) => { e.stopPropagation(); if (e.target === d.big || e.target === d.bigStage) e.preventDefault(); }, { passive: false });
  }
  d.acts.zoomIn = () => zoomBy(bm.bigW / 2, bm.bigH / 2, 1.6);
  d.acts.zoomOut = () => zoomBy(bm.bigW / 2, bm.bigH / 2, 1 / 1.6);
  d.acts.home = () => {
    if (!bm.bigLast) return;
    bm.view = clampView({ cx: bm.bigLast.player.x, cz: bm.bigLast.player.z, scale: Math.max(bm.view.scale, bigVp(bm, d.backdrop).minScale * 3) }, bigVp(bm, d.backdrop));
  };
  d.acts.close = () => d.setOpen(false);
  d.acts.legend = () => {
    bm.legendOn = !bm.legendOn;
    d.legendBtn.setAttribute('aria-pressed', String(bm.legendOn));
    d.legendPanel.classList.toggle('on', bm.legendOn);
  };
}
