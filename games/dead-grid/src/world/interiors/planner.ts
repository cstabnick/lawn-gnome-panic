// Interior floor plans for lots: outer walls, BSP-split rooms, doors that make every room reachable,
// one exterior door on the lot's door side, and windows. Pure and deterministic from lot.seed.
import { makeRng, type Rng } from '../rng';
import { Cell, type FloorPlan, type Lot, type Room } from '../types';
import { ZONE_TEMPLATES, roomCountFor } from './templates';

const MIN_ROOM = 10; // no room is narrower than this many cells (2 m cells: 20 m, as before)
const WINDOW_EVERY = 12; // every Nth outer wall cell along a side may be a window

interface Rect { x: number; y: number; w: number; h: number }

/** Two rooms separated by one wall line. `vertical`: the wall is column `line`, rows from..from+len-1. */
interface Link { a: number; b: number; vertical: boolean; line: number; from: number; len: number }

export function planBuilding(lot: Lot): FloorPlan {
  const rng = makeRng(lot.seed);
  const W = lot.w * 4;
  const H = lot.h * 4;
  const cells = new Uint8Array(W * H).fill(Cell.Void);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const outer = x === 0 || y === 0 || x === W - 1 || y === H - 1;
      cells[y * W + x] = outer ? Cell.Wall : Cell.Floor;
    }
  }

  // 1. Pick a template and room count, then split the interior.
  const templates = ZONE_TEMPLATES[lot.zone];
  const tpl = rng.pick(templates);
  const n = Math.max(1, Math.min(roomCountFor(lot.zone, lot.w, lot.h, rng), tpl.length));
  const leaves = bspSplit(cells, W, H, n, rng);
  leaves.sort((p, q) => area(q) - area(p) || p.y - q.y || p.x - q.x);

  // 2. Rooms: ids in area order (largest is 0), first template kind to the largest room.
  const rooms: Room[] = leaves.map((r, i) => ({ id: i, kind: tpl[i] ?? tpl[tpl.length - 1], x: r.x, y: r.y, w: r.w, h: r.h }));
  if (n >= 5) {
    const touching = rooms.filter((r) => touchesSide(r, lot.door, W, H));
    let best: Room | undefined;
    for (const r of touching) if (!best || area(r) > area(best)) best = r;
    if (best) best.kind = 'hall';
  }

  // 3. Doors: spanning tree over the room adjacency, one door per tree edge.
  const links = adjacency(rooms);
  const tree = spanningTree(rooms.length, links, rng);
  for (const l of tree) {
    const off = l.len >= 3 ? l.from + 1 + rng.int(l.len - 2) : l.from;
    const idx = l.vertical ? off * W + l.line : l.line * W + off;
    cells[idx] = Cell.Door;
  }

  // 4. Exterior door on the lot's door side, in the middle half, shifted until it faces a room.
  const side = lot.door;
  const along = side % 2 === 0 ? W : H;
  const lo = Math.max(1, Math.floor(along / 4));
  const hi = Math.min(along - 2, Math.ceil((3 * along) / 4) - 1);
  const start = lo + rng.int(Math.max(1, hi - lo + 1));
  let doorIdx = -1;
  for (let d = 0; d <= along && doorIdx < 0; d++) {
    for (const q of d === 0 ? [start] : [start + d, start - d]) {
      if (q < 1 || q > along - 2) continue;
      if (cells[innerIdx(W, H, side, q)] === Cell.Floor) {
        doorIdx = outerIdx(W, H, side, q);
        break;
      }
    }
  }
  if (doorIdx >= 0) cells[doorIdx] = Cell.Door;

  // 5. Windows: every Nth outer wall cell that faces floor and is not next to the door.
  const dx = doorIdx % W;
  const dy = Math.floor(doorIdx / W);
  for (let s = 0; s < 4; s++) {
    const len = s % 2 === 0 ? W : H;
    for (let q = 1; q <= len - 2; q++) {
      if (q % WINDOW_EVERY !== 0) continue;
      const o = outerIdx(W, H, s, q);
      if (cells[o] !== Cell.Wall || cells[innerIdx(W, H, s, q)] !== Cell.Floor) continue;
      const ox = o % W;
      const oy = Math.floor(o / W);
      if (doorIdx >= 0 && Math.abs(ox - dx) + Math.abs(oy - dy) <= 2) continue;
      cells[o] = Cell.Window;
    }
  }

  return { lotId: lot.id, w: lot.w, h: lot.h, cellsPerTile: 4, cells, rooms };
}

function area(r: Rect): number {
  return r.w * r.h;
}

/** Splits the interior (1,1)..(W-2,H-2) until there are n rooms, drawing each wall line into `cells`. */
function bspSplit(cells: Uint8Array, W: number, H: number, n: number, rng: Rng): Rect[] {
  const leaves: Rect[] = [{ x: 1, y: 1, w: W - 2, h: H - 2 }];
  while (leaves.length < n) {
    const order = leaves
      .map((_, i) => i)
      .sort((i, j) => area(leaves[j]) - area(leaves[i]) || leaves[i].y - leaves[j].y || leaves[i].x - leaves[j].x);
    let split = false;
    for (const i of order) {
      const r = leaves[i];
      const axes = r.w >= r.h ? [true, false] : [false, true];
      for (const vertical of axes) {
        const usable = (vertical ? r.w : r.h) - 1; // cells left after the 1-cell wall
        const p = Math.round(usable * rng.range(0.35, 0.65)); // left/top child length
        if (p < MIN_ROOM || usable - p < MIN_ROOM) continue;
        if (vertical) {
          const wx = r.x + p;
          for (let y = r.y; y < r.y + r.h; y++) cells[y * W + wx] = Cell.Wall;
          leaves.splice(i, 1, { x: r.x, y: r.y, w: p, h: r.h }, { x: wx + 1, y: r.y, w: usable - p, h: r.h });
        } else {
          const wy = r.y + p;
          for (let x = r.x; x < r.x + r.w; x++) cells[wy * W + x] = Cell.Wall;
          leaves.splice(i, 1, { x: r.x, y: r.y, w: r.w, h: p }, { x: r.x, y: wy + 1, w: r.w, h: usable - p });
        }
        split = true;
        break;
      }
      if (split) break;
    }
    if (!split) break;
  }
  return leaves;
}

function touchesSide(r: Rect, side: number, W: number, H: number): boolean {
  switch (side) {
    case 0: return r.y === 1;
    case 1: return r.x + r.w === W - 1;
    case 2: return r.y + r.h === H - 1;
    default: return r.x === 1;
  }
}

/** Room pairs separated by one wall line. Shared boundary >= 3 cells is a strict link; 1..2 is loose. */
function adjacency(rooms: Room[]): Link[] {
  const links: Link[] = [];
  for (let a = 0; a < rooms.length; a++) {
    for (let b = a + 1; b < rooms.length; b++) {
      const A = rooms[a];
      const B = rooms[b];
      const [L, R] = A.x < B.x ? [A, B] : [B, A];
      if (L.x + L.w + 1 === R.x) {
        const lo = Math.max(L.y, R.y);
        const hi = Math.min(L.y + L.h, R.y + R.h) - 1;
        if (hi >= lo) links.push({ a, b, vertical: true, line: L.x + L.w, from: lo, len: hi - lo + 1 });
      }
      const [T, Bo] = A.y < B.y ? [A, B] : [B, A];
      if (T.y + T.h + 1 === Bo.y) {
        const lo = Math.max(T.x, Bo.x);
        const hi = Math.min(T.x + T.w, Bo.x + Bo.w) - 1;
        if (hi >= lo) links.push({ a, b, vertical: false, line: T.y + T.h, from: lo, len: hi - lo + 1 });
      }
    }
  }
  return links;
}

/** Randomised DFS spanning tree from room 0. Strict links first; loose links only if a room is still cut off. */
function spanningTree(n: number, links: Link[], rng: Rng): Link[] {
  const visited = new Array<boolean>(n).fill(false);
  const tree: Link[] = [];
  const stack: number[] = [0];
  visited[0] = true;
  const grow = (cands: Link[]): void => {
    while (stack.length > 0) {
      const cur = stack[stack.length - 1];
      const opts = cands.filter((l) => (l.a === cur && !visited[l.b]) || (l.b === cur && !visited[l.a]));
      if (opts.length === 0) {
        stack.pop();
        continue;
      }
      const l = rng.pick(opts);
      const nxt = l.a === cur ? l.b : l.a;
      visited[nxt] = true;
      tree.push(l);
      stack.push(nxt);
    }
  };
  grow(links.filter((l) => l.len >= 3));
  if (visited.some((v) => !v)) {
    for (let i = 0; i < n; i++) if (visited[i]) stack.push(i);
    grow(links);
  }
  return tree;
}

/** Outer wall cell at position q along side s (0 N, 1 E, 2 S, 3 W). */
function outerIdx(W: number, H: number, s: number, q: number): number {
  switch (s) {
    case 0: return q;
    case 1: return q * W + (W - 1);
    case 2: return (H - 1) * W + q;
    default: return q * W;
  }
}

/** Floor cell just inside the outer wall cell at position q along side s. */
function innerIdx(W: number, H: number, s: number, q: number): number {
  switch (s) {
    case 0: return W + q;
    case 1: return q * W + (W - 2);
    case 2: return (H - 2) * W + q;
    default: return q * W + 1;
  }
}
