import type { WindowState } from '../world/stream/types';
import { Biome, REGION_SIZE } from '../world/tiles';
import type { MacroWorld, SettlementKind } from '../world/types';

export interface WorldMapCallbacks {
  onPick(rx: number, ry: number): void;
  onClose(): void;
}

export type MapDir = 'N' | 'E' | 'S' | 'W';
export interface RegionCell { rx: number; ry: number }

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
      border: 1px solid rgba(99, 125, 161, 0.35); cursor: pointer; touch-action: manipulation;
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

export class WorldMap {
  // Streaming (E0 stub; E7b implements): the window rectangle drawn on the map.
  setWindow(_win: { originX: number; originY: number } | null, _worldSize: number): void {}
  private readonly root: HTMLDivElement;
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly label: HTMLDivElement;
  private world: MacroWorld | null = null;
  private current: RegionCell = { rx: 0, ry: 0 };
  private sel: RegionCell = { rx: 0, ry: 0 };
  private opened = false;
  private size = 0;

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
    this.canvas.setAttribute('aria-label', 'World map: tap a region to select it');
    this.canvas.addEventListener('click', (e) => this.onCanvasTap(e));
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
    const row = document.createElement('div');
    row.className = 'dg-worldmap-row';
    row.append(
      makeBtn('Enter region', 'Enter the selected region', () => this.enter(), 'primary'),
      makeBtn('Close', 'Close world map', () => this.close()),
    );
    side.append(this.label, row);

    ctrl.append(pad, side);
    panel.append(this.canvas, ctrl);
    this.root.appendChild(panel);
    this.root.addEventListener('click', (e) => {
      if (e.target === this.root) this.close();
    });
    parent.appendChild(this.root);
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
    this.draw();
    this.updateLabel();
  }

  close(): void {
    if (!this.opened) return;
    this.opened = false;
    this.world = null;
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

  private onCanvasTap(e: MouseEvent): void {
    if (!this.world) return;
    const rect = this.canvas.getBoundingClientRect();
    const hit = cellFromPoint(e.clientX - rect.left, e.clientY - rect.top, this.size, this.world.spec.regions);
    if (!hit) return;
    this.sel = hit;
    this.draw();
    this.updateLabel();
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
    const cell = s / n;

    ctx.fillStyle = '#0b0f16';
    ctx.fillRect(0, 0, s, s);

    for (let ry = 0; ry < n; ry++) {
      for (let rx = 0; rx < n; rx++) {
        const b = w.regionBiome[ry * n + rx];
        ctx.fillStyle = BIOME_COLOR[b] ?? '#000000';
        ctx.fillRect(rx * cell, ry * cell, cell + 0.5, cell + 0.5);
      }
    }

    const k = s / (n * REGION_SIZE);
    const strokeClass = (cls: 'arterial' | 'highway', color: string, width: number): void => {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.beginPath();
      for (const edge of w.roads) {
        if (edge.cls !== cls) continue;
        const p = edge.pts;
        for (let i = 0; i + 1 < p.length; i += 2) {
          const x = p[i] * k;
          const y = p[i + 1] * k;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
      }
      ctx.stroke();
    };
    strokeClass('arterial', 'rgba(230, 237, 243, 0.55)', 1);
    strokeClass('highway', '#e3b341', 1.5);

    for (const node of w.nodes) {
      const style = SETTLEMENT_STYLE[node.kind];
      if (!style) continue;
      const p = worldToMap(node.x, node.y, s, n);
      ctx.fillStyle = style.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, style.r, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#ffffff';
    ctx.setLineDash([]);
    ctx.strokeRect(this.current.rx * cell + 1.5, this.current.ry * cell + 1.5, cell - 3, cell - 3);

    ctx.lineWidth = 2;
    ctx.strokeStyle = '#ffd33d';
    ctx.setLineDash([4, 3]);
    ctx.strokeRect(this.sel.rx * cell + 1, this.sel.ry * cell + 1, cell - 2, cell - 2);
    ctx.setLineDash([]);
  }
}
