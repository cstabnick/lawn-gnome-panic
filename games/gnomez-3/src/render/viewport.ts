import type { WindowView } from '../world/stream/types';
import { clampCameraToWorld, fogRects, rebaseCamera, type TileRect } from './windowMath';
import {
  CHILD_MATURITY_AGE,
  DeadGridSim,
  MAX_FACTIONS,
  TIER_NAMES,
  type BaseInfo,
  type FactionInfo,
  type OverlayMode,
  type RepublicInfo,
} from '../sim/bridge';
import type { RegionTiles } from '../world/types';
import { InteriorLayer, ZONE_OUTLINE, visibleLots } from './interiorLayer';

export interface ViewportCallbacks {
  onTap: (wx: number, wy: number) => void;
  onBrushStroke: (wx: number, wy: number) => void;
  isBrushActive: () => boolean;
}

export class Viewport {
  // Streaming. Camera (cx, cy) and screen mapping stay window-local; `cameraWorld` is the world-tile view.
  private windowView: WindowView | null = null;
  private cameraBox: TileRect | null = null;
  private openRegion: RegionTiles | null = null;
  private interior = new InteriorLayer();

  /** Streaming: the kernel window's place in the world. `null` returns to classic behaviour. */
  setWindowView(v: WindowView | null): void {
    const prev = this.windowView;
    const prevOx = prev ? prev.originX : 0;
    const prevOy = prev ? prev.originY : 0;
    const nextOx = v ? v.originX : 0;
    const nextOy = v ? v.originY : 0;
    if (prevOx !== nextOx || prevOy !== nextOy) {
      const r = rebaseCamera(this.cx, this.cy, prevOx, prevOy, nextOx, nextOy);
      this.cx = r.cx;
      this.cy = r.cy;
    }
    if ((prev ? prev.lots : null) !== (v ? v.lots : null)) this.interior.clear();
    this.windowView = v;
    if (!v) this.cameraBox = null;
    this.clampCamera();
  }

  /** Camera centre in WORLD tiles. */
  cameraWorld(): { x: number; y: number } {
    const ox = this.windowView ? this.windowView.originX : 0;
    const oy = this.windowView ? this.windowView.originY : 0;
    return { x: this.cx + ox, y: this.cy + oy };
  }

  /** Streaming: limits the camera to a window-local box (e.g. while a chunk strip loads). */
  setCameraBox(box: TileRect | null): void {
    this.cameraBox = box;
    this.clampCamera();
  }

  /** Open World: lot outlines and interiors for the loaded region. `null` keeps the classic view. */
  setOpenRegion(region: RegionTiles | null): void {
    this.openRegion = region;
    this.interior.clear();
  }

  private minZoom(): number {
    return this.windowView ? 0.12 : 0.35;
  }

  readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly offscreen: HTMLCanvasElement;
  private readonly offCtx: CanvasRenderingContext2D;
  private imgData: ImageData;

  gridW = 512;
  gridH = 512;
  cx = 256;
  cy = 256;
  zoom = 1.6;
  overlay: OverlayMode = 0;
  selectedAgent = -1;
  selectedTile: { x: number; y: number } | null = null;
  brushRadius = 0;
  private hoverWorld: { x: number; y: number } | null = null;

  private readonly keys = new Set<string>();
  private readonly pointers = new Map<number, { x: number; y: number }>();
  private dragMode: 'none' | 'pan' | 'paint' = 'none';
  private dragStart: { x: number; y: number; cx: number; cy: number; moved: boolean } | null = null;
  private lastPaintPos: { x: number; y: number } | null = null;
  private pinchStart: { dist: number; zoom: number; midX: number; midY: number } | null = null;

  constructor(
    canvas: HTMLCanvasElement,
    private readonly cb: ViewportCallbacks,
  ) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('2D canvas context unavailable');
    this.ctx = ctx;

    this.offscreen = document.createElement('canvas');
    this.offscreen.width = this.gridW;
    this.offscreen.height = this.gridH;
    const offCtx = this.offscreen.getContext('2d', { alpha: false });
    if (!offCtx) throw new Error('Offscreen 2D context unavailable');
    this.offCtx = offCtx;
    this.imgData = offCtx.createImageData(this.gridW, this.gridH);

    this.resize();
    this.fitWorld();
    this.bindEvents();
  }

  syncWorldSize(w: number, h: number): void {
    if (this.gridW === w && this.gridH === h) return;
    this.gridW = w;
    this.gridH = h;
    this.offscreen.width = w;
    this.offscreen.height = h;
    this.imgData = this.offCtx.createImageData(w, h);
    this.fitWorld();
  }

  fitWorld(): void {
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    const minDim = Math.min(w, h);
    this.cx = this.gridW / 2;
    this.cy = this.gridH / 2;
    this.zoom = Math.max(0.4, Math.min(4, (minDim * 0.92) / this.gridW));
  }

  resize(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, this.canvas.clientWidth || window.innerWidth);
    const h = Math.max(1, this.canvas.clientHeight || window.innerHeight);
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
  }

  screenToWorld(sx: number, sy: number): { x: number; y: number } {
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    return {
      x: this.cx + (sx - w / 2) / this.zoom,
      y: this.cy + (sy - h / 2) / this.zoom,
    };
  }

  worldToScreen(wx: number, wy: number): { x: number; y: number } {
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    return {
      x: (wx - this.cx) * this.zoom + w / 2,
      y: (wy - this.cy) * this.zoom + h / 2,
    };
  }

  zoomAt(sx: number, sy: number, factor: number): void {
    const before = this.screenToWorld(sx, sy);
    this.zoom = Math.max(this.minZoom(), Math.min(36, this.zoom * factor));
    const after = this.screenToWorld(sx, sy);
    this.cx += before.x - after.x;
    this.cy += before.y - after.y;
    this.clampCamera();
  }

  private clampCamera(): void {
    const v = this.windowView;
    if (v) {
      const c = clampCameraToWorld(this.cx, this.cy, v.originX, v.originY, v.worldSize, 60, this.cameraBox);
      this.cx = c.cx;
      this.cy = c.cy;
      return;
    }
    this.cx = Math.max(-60, Math.min(this.gridW + 60, this.cx));
    this.cy = Math.max(-60, Math.min(this.gridH + 60, this.cy));
  }

  stepKeyboardPan(dtSec: number): void {
    const panSpd = (420 / this.zoom) * dtSec;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) this.cy -= panSpd;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) this.cy += panSpd;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) this.cx -= panSpd;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) this.cx += panSpd;
    this.clampCamera();
  }

  render(
    sim: DeadGridSim,
    factions: FactionInfo[],
    republics: RepublicInfo[] = [],
    bases: BaseInfo[] = [],
  ): void {
    if (sim.gridW !== this.gridW || sim.gridH !== this.gridH) {
      this.syncWorldSize(sim.gridW, sim.gridH);
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    if (this.canvas.width !== Math.round(w * dpr) || this.canvas.height !== Math.round(h * dpr)) {
      this.resize();
    }

    const macroMode = this.zoom < 4.5;
    sim.renderFrame(this.overlay, macroMode);
    this.imgData.data.set(sim.frameRgba);
    this.offCtx.putImageData(this.imgData, 0, 0);

    const ctx = this.ctx;
    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.fillStyle = '#090c10';
    ctx.fillRect(0, 0, w, h);

    ctx.imageSmoothingEnabled = false;
    const left = w / 2 - this.cx * this.zoom;
    const top = h / 2 - this.cy * this.zoom;

    const wv = this.windowView;
    if (wv) {
      // Fog: the real world rect (window-local), drawn under the kernel window. Outside it stays the background.
      const worldRect = fogRects(wv.originX, wv.originY, wv.worldSize, this.gridW, this.gridH).world;
      const sx0 = left + worldRect.x0 * this.zoom;
      const sy0 = top + worldRect.y0 * this.zoom;
      const sx1 = left + worldRect.x1 * this.zoom;
      const sy1 = top + worldRect.y1 * this.zoom;
      if (sx1 > 0 && sx0 < w && sy1 > 0 && sy0 < h) {
        ctx.fillStyle = '#141b26';
        ctx.fillRect(sx0, sy0, sx1 - sx0, sy1 - sy0);
        ctx.strokeStyle = 'rgba(255,255,255,0.05)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        const chunks = Math.floor(wv.worldSize / 1024);
        for (let k = 0; k <= chunks; k++) {
          const gx = left + (k * 1024 - wv.originX) * this.zoom;
          if (gx >= sx0 && gx <= sx1) {
            ctx.moveTo(gx, Math.max(0, sy0));
            ctx.lineTo(gx, Math.min(h, sy1));
          }
          const gy = top + (k * 1024 - wv.originY) * this.zoom;
          if (gy >= sy0 && gy <= sy1) {
            ctx.moveTo(Math.max(0, sx0), gy);
            ctx.lineTo(Math.min(w, sx1), gy);
          }
        }
        ctx.stroke();
      }
    }

    ctx.drawImage(this.offscreen, left, top, this.gridW * this.zoom, this.gridH * this.zoom);

    if (this.zoom >= 10) {
      const startX = Math.max(0, Math.floor(this.cx - w / (2 * this.zoom)));
      const endX = Math.min(this.gridW, Math.ceil(this.cx + w / (2 * this.zoom)));
      const startY = Math.max(0, Math.floor(this.cy - h / (2 * this.zoom)));
      const endY = Math.min(this.gridH, Math.ceil(this.cy + h / (2 * this.zoom)));

      ctx.strokeStyle = 'rgba(255,255,255,0.06)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let gx = startX; gx <= endX; gx++) {
        const sx = left + gx * this.zoom;
        ctx.moveTo(sx, top + startY * this.zoom);
        ctx.lineTo(sx, top + endY * this.zoom);
      }
      for (let gy = startY; gy <= endY; gy++) {
        const sy = top + gy * this.zoom;
        ctx.moveTo(left + startX * this.zoom, sy);
        ctx.lineTo(left + endX * this.zoom, sy);
      }
      ctx.stroke();
    }

    const lotSource = wv ? wv.lots : this.openRegion ? this.openRegion.lots : null;
    if (lotSource && this.zoom >= 3) {
      const view = { left, top, zoom: this.zoom, w, h };
      const lots = visibleLots(
        lotSource,
        -left / this.zoom,
        -top / this.zoom,
        (w - left) / this.zoom,
        (h - top) / this.zoom,
      );
      ctx.lineWidth = 1.5;
      ctx.globalAlpha = 0.9;
      for (const lot of lots) {
        const sw = lot.w * this.zoom;
        const sh = lot.h * this.zoom;
        if (Math.max(sw, sh) < 6) continue;
        ctx.strokeStyle = ZONE_OUTLINE[lot.zone];
        ctx.strokeRect(left + lot.x * this.zoom, top + lot.y * this.zoom, sw, sh);
      }
      ctx.globalAlpha = 1;
      if (this.zoom >= 10) this.interior.draw(ctx, lotSource, view);
    }

    if (!macroMode) {
      const minX = this.cx - w / (2 * this.zoom) - 2;
      const maxX = this.cx + w / (2 * this.zoom) + 2;
      const minY = this.cy - h / (2 * this.zoom) - 2;
      const maxY = this.cy + h / (2 * this.zoom) + 2;

      const facColorMap = new Map<number, string>();
      for (const f of factions) facColorMap.set(f.id, f.colorCss);

      const radius = Math.max(1.8, Math.min(6.5, this.zoom * 0.28));
      const activeLimit = sim.readStats().activeAgents;
      for (let i = 0; i < activeLimit; i++) {
        const k = sim.agKind[i];
        if (k === 0) continue;
        const ax = sim.agX[i];
        const ay = sim.agY[i];
        if (ax < minX || ax > maxX || ay < minY || ay > maxY) continue;

        const sx = left + ax * this.zoom;
        const sy = top + ay * this.zoom;
        if (k === 2) {
          // Zombie
          ctx.fillStyle = sim.agSubkind[i] === 2 ? '#e83890' : '#e5534b';
          ctx.beginPath();
          ctx.arc(sx, sy, radius * (sim.agSubkind[i] === 2 ? 1.1 : 0.9), 0, Math.PI * 2);
          ctx.fill();
        } else if (k === 3) {
          // Wild animal
          ctx.fillStyle = sim.agSubkind[i] === 1 ? '#d8a890' : '#e0b852';
          ctx.beginPath();
          ctx.arc(sx, sy, radius * 0.85, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // Human
          const inf = sim.agInfection[i] > 0;
          const isChild = sim.agAge[i] < CHILD_MATURITY_AGE;
          const soc = sim.agSocial[i];
          const grp = sim.agGroup[i];
          ctx.fillStyle = inf
            ? '#d6d63f'
            : soc === 2 && grp < MAX_FACTIONS
              ? (facColorMap.get(grp) ?? '#f0f6fc')
              : soc === 1
                ? '#a8d8ff'
                : '#f0f6fc';
          const r = isChild ? radius * 0.62 : radius;
          ctx.beginPath();
          ctx.arc(sx, sy, r, 0, Math.PI * 2);
          ctx.fill();
          if (isChild) {
            ctx.strokeStyle = '#9be9a8';
            ctx.lineWidth = 1.1;
            ctx.stroke();
          } else if (sim.agInvGear[i] >= 35) {
            ctx.strokeStyle = '#0d1117';
            ctx.lineWidth = 1.2;
            ctx.stroke();
          }
        }
      }
    }

    // Non-city solo stashes, hideouts & small group bases
    if (this.zoom >= 2.2 && bases.length > 0) {
      for (const b of bases) {
        const bp = this.worldToScreen(b.x + 0.5, b.y + 0.5);
        if (bp.x < -60 || bp.x > w + 60 || bp.y < -30 || bp.y > h + 30) continue;
        const sz = Math.max(3.5, Math.min(8, this.zoom * 0.35));
        ctx.save();
        ctx.lineWidth = 1.5;
        if (b.kind === 1) {
          // Amber diamond for Solo Stash
          ctx.fillStyle = b.abandoned ? 'rgba(216, 168, 66, 0.45)' : 'rgba(216, 168, 66, 0.9)';
          ctx.strokeStyle = '#0b0e12';
          ctx.beginPath();
          ctx.moveTo(bp.x, bp.y - sz);
          ctx.lineTo(bp.x + sz, bp.y);
          ctx.lineTo(bp.x, bp.y + sz);
          ctx.lineTo(bp.x - sz, bp.y);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        } else if (b.kind === 2) {
          // Orange triangle for Solo Hideout
          ctx.fillStyle = b.abandoned ? 'rgba(232, 136, 72, 0.45)' : 'rgba(232, 136, 72, 0.95)';
          ctx.strokeStyle = '#0b0e12';
          ctx.beginPath();
          ctx.moveTo(bp.x, bp.y - sz * 1.1);
          ctx.lineTo(bp.x + sz, bp.y + sz * 0.85);
          ctx.lineTo(bp.x - sz, bp.y + sz * 0.85);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        } else {
          // Cyan-green square for Group Base
          ctx.fillStyle = b.abandoned ? 'rgba(80, 224, 200, 0.45)' : 'rgba(80, 224, 200, 0.92)';
          ctx.strokeStyle = '#0b0e12';
          ctx.fillRect(bp.x - sz, bp.y - sz, sz * 2, sz * 2);
          ctx.strokeRect(bp.x - sz, bp.y - sz, sz * 2, sz * 2);
        }
        if (this.zoom >= 4.5 && b.kind === 3 && !b.abandoned) {
          const lbl = `Camp #${b.ownerId} · ${b.pop}`;
          ctx.font = '600 10px ui-sans-serif, system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          const tw = ctx.measureText(lbl).width;
          ctx.fillStyle = 'rgba(11, 14, 18, 0.78)';
          ctx.fillRect(bp.x - tw / 2 - 4, bp.y - sz - 14, tw + 8, 14);
          ctx.fillStyle = '#80f0dc';
          ctx.fillText(lbl, bp.x, bp.y - sz - 7);
        }
        ctx.restore();
      }
    }

    // Settlement & Republic markers
    const repMap = new Map<number, RepublicInfo>();
    for (const r of republics) repMap.set(r.id, r);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const f of factions) {
      const p = this.worldToScreen(f.x, f.y);
      if (p.x < -80 || p.x > w + 80 || p.y < -40 || p.y > h + 40) continue;

      const rep = f.republicId >= 0 ? repMap.get(f.republicId) : undefined;
      const badgeCol = this.overlay === 5 && rep ? rep.colorCss : f.colorCss;
      const isCapital = rep && rep.capitalId === f.id;

      const badgeR = Math.max(5, Math.min(11, 4 + f.level * 1.5));
      ctx.fillStyle = 'rgba(11, 14, 18, 0.85)';
      ctx.beginPath();
      ctx.arc(p.x, p.y, badgeR + 2, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = badgeCol;
      ctx.lineWidth = isCapital ? 3 : 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, badgeR, 0, Math.PI * 2);
      ctx.stroke();

      const label = isCapital ? `★ ${rep!.name} · ${rep!.pop}` : `${f.name} · ${f.pop}`;
      ctx.font = '600 11px ui-sans-serif, system-ui, sans-serif';
      const tw = ctx.measureText(label).width;
      const ly = p.y - badgeR - 11;
      ctx.fillStyle = 'rgba(11, 14, 18, 0.78)';
      ctx.fillRect(p.x - tw / 2 - 5, ly - 8, tw + 10, 16);
      ctx.fillStyle = isCapital ? '#ffd33d' : '#e6edf3';
      ctx.fillText(label, p.x, ly);
      if (this.zoom >= 3) {
        ctx.font = '500 9px ui-sans-serif, system-ui, sans-serif';
        ctx.fillStyle = badgeCol;
        ctx.fillText(rep ? `${TIER_NAMES[f.level] ?? 'Camp'} · ${rep.name}` : (TIER_NAMES[f.level] ?? 'Camp'), p.x, p.y + badgeR + 9);
      }
    }

    if (this.selectedAgent >= 0 && sim.agKind[this.selectedAgent] !== 0) {
      const sp = this.worldToScreen(sim.agX[this.selectedAgent], sim.agY[this.selectedAgent]);
      ctx.strokeStyle = '#ffd33d';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, Math.max(9, this.zoom * 0.8), 0, Math.PI * 2);
      ctx.stroke();
    } else if (this.selectedTile) {
      const sp = this.worldToScreen(this.selectedTile.x + 0.5, this.selectedTile.y + 0.5);
      ctx.strokeStyle = '#539bf5';
      ctx.lineWidth = 1.5;
      const sz = Math.max(8, this.zoom);
      ctx.strokeRect(sp.x - sz / 2, sp.y - sz / 2, sz, sz);
    }

    if (this.brushRadius > 0 && this.hoverWorld) {
      const hp = this.worldToScreen(this.hoverWorld.x, this.hoverWorld.y);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(hp.x, hp.y, this.brushRadius * this.zoom, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.restore();
  }

  private bindEvents(): void {
    window.addEventListener('resize', () => this.resize());
    window.addEventListener('keydown', (e) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      this.keys.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));

    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    this.canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.15 : 1 / 1.15;
      this.zoomAt(e.clientX, e.clientY, factor);
    }, { passive: false });

    this.canvas.addEventListener('pointerdown', (e) => {
      this.canvas.setPointerCapture(e.pointerId);
      this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.pointers.size === 1) {
        const rightBtn = e.button === 2;
        if (!rightBtn && this.cb.isBrushActive()) {
          this.dragMode = 'paint';
          const w = this.screenToWorld(e.clientX, e.clientY);
          this.lastPaintPos = w;
          if (w.x >= 0 && w.x < this.gridW && w.y >= 0 && w.y < this.gridH) {
            this.cb.onBrushStroke(w.x, w.y);
          }
        } else {
          this.dragMode = 'pan';
          this.dragStart = {
            x: e.clientX,
            y: e.clientY,
            cx: this.cx,
            cy: this.cy,
            moved: false,
          };
        }
        this.pinchStart = null;
      } else if (this.pointers.size === 2) {
        this.dragMode = 'pan';
        const pts = [...this.pointers.values()];
        const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        this.pinchStart = {
          dist: Math.max(1, dist),
          zoom: this.zoom,
          midX: (pts[0].x + pts[1].x) / 2,
          midY: (pts[0].y + pts[1].y) / 2,
        };
        this.dragStart = null;
      }
    });

    this.canvas.addEventListener('pointermove', (e) => {
      this.hoverWorld = this.screenToWorld(e.clientX, e.clientY);
      if (!this.pointers.has(e.pointerId)) return;
      this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (this.pointers.size === 2 && this.pinchStart) {
        const pts = [...this.pointers.values()];
        const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        const midX = (pts[0].x + pts[1].x) / 2;
        const midY = (pts[0].y + pts[1].y) / 2;
        const before = this.screenToWorld(this.pinchStart.midX, this.pinchStart.midY);
        this.zoom = Math.max(this.minZoom(), Math.min(36, this.pinchStart.zoom * (dist / this.pinchStart.dist)));
        const after = this.screenToWorld(midX, midY);
        this.cx += before.x - after.x;
        this.cy += before.y - after.y;
        this.clampCamera();
        return;
      }

      if (this.pointers.size === 1 && this.dragMode === 'paint') {
        const w = this.hoverWorld;
        if (
          w.x >= 0 && w.x < this.gridW && w.y >= 0 && w.y < this.gridH &&
          (!this.lastPaintPos || Math.hypot(w.x - this.lastPaintPos.x, w.y - this.lastPaintPos.y) >= 3)
        ) {
          this.lastPaintPos = w;
          this.cb.onBrushStroke(w.x, w.y);
        }
        return;
      }

      if (this.pointers.size === 1 && this.dragStart) {
        const dx = e.clientX - this.dragStart.x;
        const dy = e.clientY - this.dragStart.y;
        if (Math.hypot(dx, dy) > 5) this.dragStart.moved = true;
        if (this.dragStart.moved) {
          this.cx = this.dragStart.cx - dx / this.zoom;
          this.cy = this.dragStart.cy - dy / this.zoom;
          this.clampCamera();
        }
      }
    });

    const onUp = (e: PointerEvent) => {
      const wasTap = this.pointers.size === 1 && this.dragMode === 'pan' && this.dragStart && !this.dragStart.moved;
      this.pointers.delete(e.pointerId);
      if (this.pointers.size < 2) this.pinchStart = null;
      if (this.pointers.size === 0) {
        this.dragStart = null;
        this.dragMode = 'none';
        this.lastPaintPos = null;
      }
      if (wasTap) {
        const w = this.screenToWorld(e.clientX, e.clientY);
        if (w.x >= 0 && w.x < this.gridW && w.y >= 0 && w.y < this.gridH) {
          this.cb.onTap(w.x, w.y);
        }
      }
    };
    this.canvas.addEventListener('pointerup', onUp);
    this.canvas.addEventListener('pointercancel', onUp);
    this.canvas.addEventListener('pointerleave', () => {
      this.hoverWorld = null;
    });
  }
}
