// Open World map layer: lot outlines and cached 2D floor plans for the loaded region.
// Pure helpers (visibleLots, lotCacheKey, ZONE_OUTLINE) are unit-tested; the canvas parts need a DOM.
import { planBuilding } from '../world';
import { Cell, type FloorPlan, type Lot, type RoomKind, type Zone } from '../world/types';

export const ZONE_OUTLINE: Record<Zone, string> = {
  res: '#e0b852',
  com: '#58a6ff',
  ind: '#bc8cff',
  mil: '#f85149',
  park: '#3fb950',
  farm: '#a5d6a7',
};

const ROOM_TINT: Record<RoomKind, string> = {
  hall: '#8b8678',
  living: '#a8946b',
  kitchen: '#b89f78',
  bed: '#7f93ad',
  bath: '#8cb0b8',
  store: '#9a8f7a',
  office: '#8d97a8',
  workshop: '#a07f6a',
  barracks: '#7d8a72',
};

const WALL_COLOR = '#1b1f24';
const DOOR_COLOR = '#d6a15a';
const WINDOW_COLOR = '#8cc8f0';
const CELL_PX = 4; // pixels per plan cell in the cached bitmap
const TILE_PX = CELL_PX * 4; // plan cells per tile are 4
const CACHE_CAP = 256;
const MIN_DRAW_PX = 24;

/** Lots whose rect intersects the rect [minX,maxX] x [minY,maxY]. Edge touching does not count. Keeps order. */
export function visibleLots(lots: Lot[], minX: number, minY: number, maxX: number, maxY: number): Lot[] {
  return lots.filter(
    (lot) => lot.x < maxX && lot.x + lot.w > minX && lot.y < maxY && lot.y + lot.h > minY,
  );
}

export function lotCacheKey(lot: Lot): string {
  return `${lot.id}:${lot.seed}`;
}

type Ctx2D = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
type Bitmap = HTMLCanvasElement | OffscreenCanvas;

function makeBitmap(w: number, h: number): { bmp: Bitmap; g: Ctx2D | null } {
  if (typeof OffscreenCanvas !== 'undefined') {
    const oc = new OffscreenCanvas(w, h);
    return { bmp: oc, g: oc.getContext('2d') };
  }
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return { bmp: c, g: c.getContext('2d') };
}

function putCapped<V>(map: Map<string, V>, key: string, value: V): void {
  if (map.size >= CACHE_CAP) {
    const oldest = map.keys().next().value;
    if (oldest !== undefined) map.delete(oldest);
  }
  map.set(key, value);
}

export class InteriorLayer {
  private readonly plans = new Map<string, FloorPlan>();
  private readonly bitmaps = new Map<string, Bitmap>();

  draw(
    ctx: CanvasRenderingContext2D,
    lots: Lot[],
    view: { left: number; top: number; zoom: number; w: number; h: number },
  ): void {
    const { left, top, zoom, w, h } = view;
    const minX = -left / zoom;
    const minY = -top / zoom;
    const maxX = (w - left) / zoom;
    const maxY = (h - top) / zoom;

    ctx.imageSmoothingEnabled = false;
    for (const lot of visibleLots(lots, minX, minY, maxX, maxY)) {
      if (lot.w * zoom < MIN_DRAW_PX) continue;
      const bitmap = this.bitmapFor(lot);
      if (!bitmap) continue;
      ctx.drawImage(bitmap, left + lot.x * zoom, top + lot.y * zoom, lot.w * zoom, lot.h * zoom);
    }
  }

  clear(): void {
    this.plans.clear();
    this.bitmaps.clear();
  }

  private bitmapFor(lot: Lot): Bitmap | null {
    const key = lotCacheKey(lot);
    const cached = this.bitmaps.get(key);
    if (cached) return cached;

    let plan = this.plans.get(key);
    if (!plan) {
      plan = planBuilding(lot);
      putCapped(this.plans, key, plan);
    }

    const pw = plan.w * TILE_PX;
    const ph = plan.h * TILE_PX;
    const { bmp, g } = makeBitmap(pw, ph);
    if (!g) return null;
    paintPlan(g, plan);
    putCapped(this.bitmaps, key, bmp);
    return bmp;
  }
}

function paintPlan(g: Ctx2D, plan: FloorPlan): void {
  const W = plan.w * 4;
  const H = plan.h * 4;
  const roomAt = new Int32Array(W * H).fill(-1);
  plan.rooms.forEach((room, i) => {
    const x1 = Math.min(W, room.x + room.w);
    const y1 = Math.min(H, room.y + room.h);
    for (let y = Math.max(0, room.y); y < y1; y++) {
      for (let x = Math.max(0, room.x); x < x1; x++) roomAt[y * W + x] = i;
    }
  });

  g.clearRect(0, 0, W * CELL_PX, H * CELL_PX);
  for (let cy = 0; cy < H; cy++) {
    for (let cx = 0; cx < W; cx++) {
      const kind = plan.cells[cy * W + cx];
      if (kind === Cell.Void) continue;
      let color: string;
      if (kind === Cell.Wall) color = WALL_COLOR;
      else if (kind === Cell.Door) color = DOOR_COLOR;
      else if (kind === Cell.Window) color = WINDOW_COLOR;
      else {
        const r = roomAt[cy * W + cx];
        color = ROOM_TINT[r >= 0 ? plan.rooms[r].kind : 'hall'];
      }
      g.fillStyle = color;
      g.fillRect(cx * CELL_PX, cy * CELL_PX, CELL_PX, CELL_PX);
    }
  }
}
