import { WINDOW, type WindowState } from '../world/stream/types';
import { Biome, REGION_SIZE } from '../world/tiles';
import type { MacroWorld, SettlementKind } from '../world/types';

export interface WorldMapCallbacks {
  onPick(rx: number, ry: number): void;
  onClose(): void;
}

export type MapDir = 'N' | 'E' | 'S' | 'W';
export interface RegionCell { rx: number; ry: number }

/**
 * Zoom and pan of the map. `zoom` is the scale of the square (1..16). `panX`/`panY` are the
 * canvas position (CSS px, always <= 0) of the zoomed square's top-left corner.
 */
export type MapView = { zoom: number; panX: number; panY: number };

export const MIN_ZOOM = 1;
export const MAX_ZOOM = 16;
/** Zoom at which settlement dots appear. */
export const NODE_ZOOM = 3;
/** Smallest region cell (CSS px) that still gets grid lines. */
const GRID_MIN_CELL = 12;
/** Pointer travel (CSS px) above which a press is a drag, not a tap. */
const TAP_SLOP = 6;

/** Region under a canvas point (CSS px, origin top-left). Null when outside the square. */
export function cellFromPoint(px: number, py: number, canvasSize: number, regions: number): RegionCell | null {
  if (!Number.isFinite(px) || !Number.isFinite(py)) return null;
  if (!(canvasSize > 0) || regions < 1) return null;
  if (px < 0 || py < 0 || px >= canvasSize || py >= canvasSize) return null;
  const cell = canvasSize / regions;
  const rx = Math.min(regions - 1, Math.floor(px / cell));
  const ry = Math.min(regions - 1, Math.floor(py / cell));
  return { rx, ry };
}

/** Moves the selection one region in a direction, clamped to the world. N is ry - 1. */
export function stepSelection(sel: RegionCell, dir: MapDir, regions: number): RegionCell {
  let rx = sel.rx;
  let ry = sel.ry;
  if (dir === 'N') ry -= 1;
  else if (dir === 'S') ry += 1;
  else if (dir === 'E') rx += 1;
  else rx -= 1;
  return {
    rx: Math.max(0, Math.min(regions - 1, rx)),
    ry: Math.max(0, Math.min(regions - 1, ry)),
  };
}

/** World tile position to map canvas position (linear, not clamped). */
export function worldToMap(wx: number, wy: number, canvasSize: number, regions: number): { x: number; y: number } {
  const s = canvasSize / (regions * REGION_SIZE);
  return { x: wx * s, y: wy * s };
}

function clampZoom(z: number): number {
  if (!Number.isFinite(z)) return MIN_ZOOM;
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, z));
}

/** Clamps zoom to 1..16 and pan so the zoomed square always covers the canvas. */
export function clampView(v: MapView, canvasSize: number): MapView {
  const zoom = clampZoom(v.zoom);
  const lo = canvasSize - canvasSize * zoom; // <= 0
  const axis = (p: number): number => (Number.isFinite(p) ? Math.min(0, Math.max(lo, p)) : 0);
  return { zoom, panX: axis(v.panX), panY: axis(v.panY) };
}

/** Multiplies the zoom by `factor` and keeps the map point under canvas (px, py) fixed. */
export function zoomAround(v: MapView, canvasSize: number, px: number, py: number, factor: number): MapView {
  const cur = clampView(v, canvasSize);
  const zoom = clampZoom(cur.zoom * factor);
  const bx = (px - cur.panX) / cur.zoom;
  const by = (py - cur.panY) / cur.zoom;
  return clampView({ zoom, panX: px - bx * zoom, panY: py - by * zoom }, canvasSize);
}

/** Pans the view by a canvas-pixel delta, clamped. */
export function panBy(v: MapView, canvasSize: number, dx: number, dy: number): MapView {
  return clampView({ zoom: v.zoom, panX: v.panX + dx, panY: v.panY + dy }, canvasSize);
}

/** Region under a canvas point when the map is shown through the view. Null outside the canvas. */
export function cellFromView(px: number, py: number, canvasSize: number, regions: number, v: MapView): RegionCell | null {
  const cur = clampView(v, canvasSize);
  const bx = (px - cur.panX) / cur.zoom;
  const by = (py - cur.panY) / cur.zoom;
  return cellFromPoint(bx, by, canvasSize, regions);
}

/** The kernel window (one region wide, at its world position) as a canvas rectangle through the view. */
export function windowRectOnMap(
  win: WindowState,
  canvasSize: number,
  regions: number,
  v: MapView,
): { x: number; y: number; w: number; h: number } {
  const cur = clampView(v, canvasSize);
  const p = worldToMap(win.originX, win.originY, canvasSize, regions);
  const s = worldToMap(WINDOW, WINDOW, canvasSize, regions);
  return {
    x: cur.panX + cur.zoom * p.x,
    y: cur.panY + cur.zoom * p.y,
    w: cur.zoom * s.x,
    h: cur.zoom * s.y,
  };
}

const BIOME_COLOR: Record<number, string> = {
  [Biome.WATER]: '#1f4e79',
  [Biome.GRASS]: '#3b5d34',
  [Biome.FOREST]: '#234a28',
  [Biome.HILLS]: '#5a5f52',
  [Biome.MOUNTAIN]: '#8a8f94',
  [Biome.SWAMP]: '#3d4d3b',
};

const BIOME_NAME: Record<number, string> = {
  [Biome.WATER]: 'water',
  [Biome.GRASS]: 'grassland',
  [Biome.FOREST]: 'forest',
  [Biome.HILLS]: 'hills',
  [Biome.MOUNTAIN]: 'mountain',
  [Biome.SWAMP]: 'swamp',
};

const SETTLEMENT_STYLE: Record<SettlementKind, { r: number; color: string }> = {
  city: { r: 4, color: '#ffd33d' },
  military: { r: 3, color: '#ff4d4d' },
  industrial: { r: 3, color: '#a371f7' },
  town: { r: 3, color: '#ffffff' },
  hamlet: { r: 2, color: '#8b949e' },
};

const STYLE_ID = 'dg-worldmap-style';

function injectStyles(): void {
  if (document.getElementById(STYLE_ID)) return;
  const st = document.createElement('style');
  st.id = STYLE_ID;
  st.textContent = `
    .dg-worldmap {
      position: fixed; inset: 0; z-index: 40; display: none;
      align-items: center; justify-content: center;
      padding: env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left);
      background: rgba(0, 0, 0, 0.72); backdrop-filter: blur(4px);
      box-sizing: border-box; touch-action: manipulation;
    }
    .dg-worldmap.open { display: flex; }
    .dg-worldmap-panel {
      box-sizing: border-box; max-width: 100%; max-height: 100%; overflow: auto;
      display: flex; flex-direction: column; align-items: center; gap: 8px;
      padding: 6px; border: 1px solid rgba(99, 125, 161, 0.3); border-radius: 12px;
      background: rgba(18, 24, 34, 0.97); color: #e6edf3;
      box-shadow: 0 16px 40px rgba(0, 0, 0, 0.55);
    }
    .dg-worldmap-canvas {
      display: block; flex: 0 0 auto; border-radius: 6px;
      border: 1px solid rgba(99, 125, 161, 0.35); cursor: pointer; touch-action: none;
    }
    .dg-worldmap-ctrl { display: flex; flex-wrap: wrap; justify-content: center; align-items: center; gap: 10px; }
    .dg-worldmap-pad { display: grid; grid-template-columns: repeat(3, 44px); grid-template-rows: repeat(3, 44px); gap: 4px; }
    .dg-worldmap-side { display: flex; flex-direction: column; gap: 6px; min-width: 180px; max-width: 260px; }
    .dg-worldmap-label { font-size: 12px; color: #c9d1d9; text-align: center; min-height: 18px; }
    .dg-worldmap-row { display: flex; gap: 6px; justify-content: center; }
    .dg-worldmap-btn {
      min-width: 44px; min-height: 44px; padding: 0 10px; box-sizing: border-box;
      border-radius: 8px; border: 1px solid rgba(99, 125, 161, 0.4);
      background: rgba(34, 45, 62, 0.95); color: #e6edf3; font: inherit; font-weight: 600;
      cursor: pointer; touch-action: manipulation;
    }
    .dg-worldmap-btn.primary { background: linear-gradient(135deg, #238636, #2ea043); border-color: #56d364; color: #fff; }
    .dg-worldmap-btn:active { transform: scale(0.98); }
    .dg-worldmap-btn:focus-visible { outline: 2px solid #79c0ff; outline-offset: 2px; }
    .dg-worldmap-pad .dg-worldmap-btn { width: 44px; height: 44px; padding: 0; }
    .dg-worldmap-spacer { width: 44px; height: 44px; }
  `;
  document.head.appendChild(st);
}

function makeBtn(text: string, aria: string, onClick: () => void, extraClass = ''): HTMLButtonElement {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = `dg-worldmap-btn ${extraClass}`.trim();
  b.textContent = text;
  b.setAttribute('aria-label', aria);
  b.addEventListener('click', onClick);
  return b;
}

const FIT_VIEW: MapView = { zoom: 1, panX: 0, panY: 0 };

export class WorldMap {
  private readonly root: HTMLDivElement;
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly label: HTMLDivElement;
  private world: MacroWorld | null = null;
  private current: RegionCell = { rx: 0, ry: 0 };
  private sel: RegionCell = { rx: 0, ry: 0 };
  private opened = false;
  private size = 0;
  private view: MapView = { ...FIT_VIEW };
  private win: WindowState | null = null;
  /** One pixel per region, drawn once per open() and scaled up on each frame. */
  private biome: HTMLCanvasElement | null = null;
  private rafId: number | null = null;
  // Gesture state (Pointer Events).
  private readonly pointers = new Map<number, { x: number; y: number }>();
  private dragStart: { x: number; y: number } | null = null;
  private dragLast: { x: number; y: number } | null = null;
  private dragMoved = false;
  private pinchDist = 0;
  private pinchMid = { x: 0, y: 0 };
  private gestured = false;

  constructor(parent: HTMLElement, private readonly cb: WorldMapCallbacks) {
    injectStyles();

    this.root = document.createElement('div');
    this.root.className = 'dg-worldmap';
    this.root.setAttribute('role', 'dialog');
    this.root.setAttribute('aria-modal', 'true');
    this.root.setAttribute('aria-label', 'World map');

    const panel = document.createElement('div');
    panel.className = 'dg-worldmap-panel';

    this.canvas = document.createElement('canvas');
    this.canvas.className = 'dg-worldmap-canvas';
    this.canvas.setAttribute('aria-label', 'World map: tap a region to select it, drag to pan, pinch to zoom');
    this.canvas.addEventListener('pointerdown', (e) => this.onPointerDown(e));
    this.canvas.addEventListener('pointermove', (e) => this.onPointerMove(e));
    this.canvas.addEventListener('pointerup', (e) => this.onPointerEnd(e, true));
    this.canvas.addEventListener('pointercancel', (e) => this.onPointerEnd(e, false));
    this.canvas.addEventListener('wheel', (e) => this.onWheel(e), { passive: false });
    const ctx = this.canvas.getContext('2d');
    if (!ctx) throw new Error('World map canvas 2D context unavailable');
    this.ctx = ctx;

    const ctrl = document.createElement('div');
    ctrl.className = 'dg-worldmap-ctrl';

    const pad = document.createElement('div');
    pad.className = 'dg-worldmap-pad';
    const spacer = (): HTMLDivElement => {
      const s = document.createElement('div');
      s.className = 'dg-worldmap-spacer';
      return s;
    };
    pad.append(
      spacer(),
      makeBtn('N', 'Select region to the north', () => this.nudge('N')),
      spacer(),
      makeBtn('W', 'Select region to the west', () => this.nudge('W')),
      spacer(),
      makeBtn('E', 'Select region to the east', () => this.nudge('E')),
      spacer(),
      makeBtn('S', 'Select region to the south', () => this.nudge('S')),
      spacer(),
    );

    const side = document.createElement('div');
    side.className = 'dg-worldmap-side';
    this.label = document.createElement('div');
    this.label.className = 'dg-worldmap-label';
    this.label.setAttribute('aria-live', 'polite');
    const zoomRow = document.createElement('div');
    zoomRow.className = 'dg-worldmap-row';
    zoomRow.append(
      makeBtn('+', 'Zoom in', () => this.zoomStep(1.5)),
      makeBtn('-', 'Zoom out', () => this.zoomStep(1 / 1.5)),
      makeBtn('Fit', 'Fit the whole world', () => this.fit()),
    );
    const row = document.createElement('div');
    row.className = 'dg-worldmap-row';
    row.append(
      makeBtn('Enter region', 'Enter the selected region', () => this.enter(), 'primary'),
      makeBtn('Close', 'Close world map', () => this.close()),
    );
    side.append(this.label, zoomRow, row);

    ctrl.append(pad, side);
    panel.append(this.canvas, ctrl);
    this.root.appendChild(panel);
    this.root.addEventListener('click', (e) => {
      if (e.target === this.root) this.close();
    });
    parent.appendChild(this.root);
  }

  /** Streaming: the kernel window rectangle drawn on the map. Null removes it. */
  setWindow(win: WindowState | null): void {
    this.win = win ? { originX: win.originX, originY: win.originY } : null;
    if (this.opened) this.draw();
  }

  get isOpen(): boolean {
    return this.opened;
  }

  open(world: MacroWorld, current: { rx: number; ry: number }): void {
    this.world = world;
    this.current = { rx: current.rx, ry: current.ry };
    this.sel = { rx: current.rx, ry: current.ry };
    this.opened = true;
    this.root.classList.add('open');
    this.resize();
    this.buildBiomeCanvas(world);
    this.view = this.initialView(world, current);
    this.draw();
    this.updateLabel();
  }

  close(): void {
    if (!this.opened) return;
    this.opened = false;
    this.world = null;
    this.biome = null;
    this.pointers.clear();
    this.gestured = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.root.classList.remove('open');
    this.cb.onClose();
  }

  private resize(): void {
    const size = Math.max(
      120,
      Math.floor(Math.min(window.innerWidth - 24, window.innerHeight - 220, 480)),
    );
    const dpr = window.devicePixelRatio || 1;
    this.canvas.width = Math.round(size * dpr);
    this.canvas.height = Math.round(size * dpr);
    this.canvas.style.width = `${size}px`;
    this.canvas.style.height = `${size}px`;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.size = size;
  }

  private initialView(world: MacroWorld, current: { rx: number; ry: number }): MapView {
    const n = world.spec.regions;
    if (n < 16) return { ...FIT_VIEW };
    const s = this.size;
    const cell = s / n;
    const zoom = 4;
    const cx = (current.rx + 0.5) * cell;
    const cy = (current.ry + 0.5) * cell;
    return clampView({ zoom, panX: s / 2 - cx * zoom, panY: s / 2 - cy * zoom }, s);
  }

  /** Biome colours, one pixel per region. Built once per open(). */
  private buildBiomeCanvas(w: MacroWorld): void {
    const n = w.spec.regions;
    const c = document.createElement('canvas');
    c.width = n;
    c.height = n;
    const cx = c.getContext('2d');
    this.biome = null;
    if (!cx) return;
    for (let ry = 0; ry < n; ry++) {
      for (let rx = 0; rx < n; rx++) {
        cx.fillStyle = BIOME_COLOR[w.regionBiome[ry * n + rx]] ?? '#000000';
        cx.fillRect(rx, ry, 1, 1);
      }
    }
    this.biome = c;
  }

  private scheduleDraw(): void {
    if (this.rafId !== null) return;
    this.rafId = requestAnimationFrame(() => {
      this.rafId = null;
      this.draw();
    });
  }

  private localPoint(e: { clientX: number; clientY: number }): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  private static midpoint(a: { x: number; y: number }, b: { x: number; y: number }): { x: number; y: number } {
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  }

  private static distance(a: { x: number; y: number }, b: { x: number; y: number }): number {
    const dx = a.x - b.x;
    const dy = a.y - b.y;
    return Math.sqrt(dx * dx + dy * dy);
  }

  private onPointerDown(e: PointerEvent): void {
    if (!this.world) return;
    const p = this.localPoint(e);
    this.canvas.setPointerCapture?.(e.pointerId);
    this.pointers.set(e.pointerId, p);
    if (this.pointers.size === 1) {
      this.dragStart = p;
      this.dragLast = p;
      this.dragMoved = false;
    } else if (this.pointers.size === 2) {
      const [a, b] = [...this.pointers.values()];
      this.pinchDist = WorldMap.distance(a, b);
      this.pinchMid = WorldMap.midpoint(a, b);
      this.gestured = true;
      this.dragMoved = true;
    }
  }

  private onPointerMove(e: PointerEvent): void {
    if (!this.world || !this.pointers.has(e.pointerId)) return;
    const p = this.localPoint(e);
    this.pointers.set(e.pointerId, p);
    const s = this.size;
    if (this.pointers.size === 1 && this.dragLast && this.dragStart) {
      if (!this.dragMoved && WorldMap.distance(p, this.dragStart) > TAP_SLOP) this.dragMoved = true;
      if (this.dragMoved) {
        this.view = panBy(this.view, s, p.x - this.dragLast.x, p.y - this.dragLast.y);
        this.scheduleDraw();
      }
      this.dragLast = p;
    } else if (this.pointers.size >= 2) {
      const [a, b] = [...this.pointers.values()];
      const dist = WorldMap.distance(a, b);
      const mid = WorldMap.midpoint(a, b);
      if (this.pinchDist > 0 && dist > 0) {
        this.view = zoomAround(this.view, s, this.pinchMid.x, this.pinchMid.y, dist / this.pinchDist);
      }
      this.view = panBy(this.view, s, mid.x - this.pinchMid.x, mid.y - this.pinchMid.y);
      this.pinchDist = dist;
      this.pinchMid = mid;
      this.scheduleDraw();
    }
  }

  private onPointerEnd(e: PointerEvent, isUp: boolean): void {
    if (!this.pointers.has(e.pointerId)) return;
    const p = this.localPoint(e);
    const wasSingle = this.pointers.size === 1;
    this.pointers.delete(e.pointerId);
    if (wasSingle && isUp && !this.dragMoved && !this.gestured && this.world) {
      // A tap without drift selects the region under the finger.
      const hit = cellFromView(p.x, p.y, this.size, this.world.spec.regions, this.view);
      if (hit) {
        this.sel = hit;
        this.draw();
        this.updateLabel();
      }
    }
    if (this.pointers.size === 0) {
      this.dragStart = null;
      this.dragLast = null;
      this.dragMoved = false;
      this.gestured = false;
    } else if (this.pointers.size === 1) {
      // One finger left after a pinch: continue as a drag from its position, never as a tap.
      const [rest] = [...this.pointers.values()];
      this.dragStart = rest;
      this.dragLast = rest;
      this.dragMoved = true;
    }
  }

  private onWheel(e: WheelEvent): void {
    if (!this.world) return;
    e.preventDefault();
    const p = this.localPoint(e);
    const factor = e.deltaY < 0 ? 1.2 : 1 / 1.2;
    this.view = zoomAround(this.view, this.size, p.x, p.y, factor);
    this.scheduleDraw();
  }

  private zoomStep(factor: number): void {
    if (!this.world) return;
    const h = this.size / 2;
    this.view = zoomAround(this.view, this.size, h, h, factor);
    this.draw();
  }

  private fit(): void {
    if (!this.world) return;
    this.view = { ...FIT_VIEW };
    this.draw();
  }

  private nudge(dir: MapDir): void {
    if (!this.world) return;
    this.sel = stepSelection(this.sel, dir, this.world.spec.regions);
    this.draw();
    this.updateLabel();
  }

  private enter(): void {
    if (!this.world) return;
    const { rx, ry } = this.sel;
    this.cb.onPick(rx, ry);
    this.close();
  }

  private settlementCount(w: MacroWorld, rx: number, ry: number): number {
    let n = 0;
    for (const node of w.nodes) {
      if (Math.floor(node.x / REGION_SIZE) === rx && Math.floor(node.y / REGION_SIZE) === ry) n++;
    }
    return n;
  }

  private updateLabel(): void {
    const w = this.world;
    if (!w) return;
    const { rx, ry } = this.sel;
    const n = w.spec.regions;
    const biome = w.regionBiome[ry * n + rx];
    const count = this.settlementCount(w, rx, ry);
    this.label.textContent = `Region (${rx}, ${ry}) · ${BIOME_NAME[biome] ?? 'unknown'} · ${count} settlements`;
  }

  private draw(): void {
    const w = this.world;
    if (!w) return;
    const ctx = this.ctx;
    const s = this.size;
    const n = w.spec.regions;
    const v = clampView(this.view, s);
    this.view = v;
    const z = v.zoom;
    const big = s * z; // side of the zoomed square, CSS px
    const cell = big / n; // one region, CSS px
    // Base-canvas point to screen point.
    const toScreen = (bx: number, by: number): { x: number; y: number } => ({
      x: v.panX + bx * z,
      y: v.panY + by * z,
    });

    ctx.fillStyle = '#0b0f16';
    ctx.fillRect(0, 0, s, s);

    if (this.biome) {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(this.biome, v.panX, v.panY, big, big);
    }

    const k = z * s / (n * REGION_SIZE);
    const strokeClass = (cls: 'arterial' | 'highway', color: string, width: number): void => {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.beginPath();
      for (const edge of w.roads) {
        if (edge.cls !== cls) continue;
        const p = edge.pts;
        for (let i = 0; i + 1 < p.length; i += 2) {
          const x = v.panX + p[i] * k;
          const y = v.panY + p[i + 1] * k;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
      }
      ctx.stroke();
    };
    strokeClass('arterial', 'rgba(230, 237, 243, 0.55)', 1);
    strokeClass('highway', '#e3b341', 1.5);

    if (cell >= GRID_MIN_CELL) {
      ctx.lineWidth = 1;
      ctx.strokeStyle = 'rgba(230, 237, 243, 0.18)';
      ctx.setLineDash([]);
      ctx.beginPath();
      for (let i = 0; i <= n; i++) {
        const gx = Math.round(v.panX + i * cell) + 0.5;
        const gy = Math.round(v.panY + i * cell) + 0.5;
        ctx.moveTo(gx, Math.max(0, v.panY));
        ctx.lineTo(gx, Math.min(s, v.panY + big));
        ctx.moveTo(Math.max(0, v.panX), gy);
        ctx.lineTo(Math.min(s, v.panX + big), gy);
      }
      ctx.stroke();
    }

    if (z >= NODE_ZOOM) {
      for (const node of w.nodes) {
        const style = SETTLEMENT_STYLE[node.kind];
        if (!style) continue;
        const bp = worldToMap(node.x, node.y, s, n);
        const p = toScreen(bp.x, bp.y);
        ctx.fillStyle = style.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, style.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    if (this.win) {
      const r = windowRectOnMap(this.win, s, n, v);
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#ffd54a';
      ctx.setLineDash([]);
      ctx.strokeRect(r.x + 1, r.y + 1, r.w - 2, r.h - 2);
    }

    const cur = toScreen(this.current.rx * (s / n), this.current.ry * (s / n));
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#ffffff';
    ctx.setLineDash([]);
    ctx.strokeRect(cur.x + 1.5, cur.y + 1.5, cell - 3, cell - 3);

    const sc = toScreen(this.sel.rx * (s / n), this.sel.ry * (s / n));
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#ffd33d';
    ctx.setLineDash([4, 3]);
    ctx.strokeRect(sc.x + 1, sc.y + 1, cell - 2, cell - 2);
    ctx.setLineDash([]);
  }
}
