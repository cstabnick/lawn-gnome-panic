// Interior floor plans for lots: a building body (sized and placed by the lot's archetype, the rest is yard),
// outer walls, BSP-split rooms, doors that make every room reachable, one exterior door on the lot's door side,
// and windows. Pure and deterministic from lot.seed.
import { archetypeForLot, storeysFor, type BuildingArchetype, type Feature } from '../archetypes';
import { hash2, makeRng, type Rng } from '../rng';
import { Cell, type FloorPlan, type Lot, type Room, type RoomKind } from '../types';
import { roomCountFor } from './templates';

const MIN_ROOM = 10; // no room is narrower than this many cells (2 m cells: 20 m, as before)
const WINDOW_EVERY = 12; // every Nth outer wall cell along a side may be a window
const GLASS_EVERY = 3; // greenhouse walls: a window every 3rd cell
const RUIN_GAP_CHANCE = 0.25; // share of outer wall cells a ruined building loses
const FRONT_YARD = 2; // tiles of yard kept between the door side of the lot and the building
const SALT_RUIN = 0x7a11;

interface Rect { x: number; y: number; w: number; h: number }

/** The building body in plan cells: x0..x1 and y0..y1 are its outer wall cells (inclusive), `W` the plan width. */
interface Box { x0: number; y0: number; x1: number; y1: number; W: number }

/** Two rooms separated by one wall line. `vertical`: the wall is column `line`, rows from..from+len-1. */
interface Link { a: number; b: number; vertical: boolean; line: number; from: number; len: number }

export function planBuilding(lot: Lot): FloorPlan {
  const rng = makeRng(lot.seed);
  const a = archetypeForLot(lot);
  const has = (f: Feature): boolean => a.features.includes(f);
  const open = has('open');
  const W = lot.w * 4;
  const H = lot.h * 4;

  // 0. The building body, in tiles: its size from the archetype's fill, its position toward the door side.
  const bwT = bodySide(lot.w, a, rng.range(a.fill[0], a.fill[1]));
  const bhT = bodySide(lot.h, a, rng.range(a.fill[0], a.fill[1]));
  const [bxT, byT] = bodyOrigin(lot, bwT, bhT, rng);
  const box: Box = { x0: bxT * 4, y0: byT * 4, x1: (bxT + bwT) * 4 - 1, y1: (byT + bhT) * 4 - 1, W };
  const bodyW = box.x1 - box.x0 + 1;
  const bodyH = box.y1 - box.y0 + 1;

  const cells = new Uint8Array(W * H).fill(Cell.Void);
  for (let y = box.y0; y <= box.y1; y++) {
    for (let x = box.x0; x <= box.x1; x++) {
      const edge = x === box.x0 || x === box.x1 || y === box.y0 || y === box.y1;
      const corner = (x === box.x0 || x === box.x1) && (y === box.y0 || y === box.y1);
      // Open pavilions keep only their corner posts as walls.
      cells[y * W + x] = edge && (!open || corner) ? Cell.Wall : Cell.Floor;
    }
  }

  // 1. Pick a template and room count, then split the interior (open buildings: one room, no split).
  const tpl = rng.pick(a.rooms);
  const counted = roomCountFor(lot.zone, bwT, bhT, rng);
  const n = open ? 1 : Math.max(1, Math.min(counted, tpl.length));
  const interior: Rect = open
    ? { x: box.x0, y: box.y0, w: bodyW, h: bodyH }
    : { x: box.x0 + 1, y: box.y0 + 1, w: bodyW - 2, h: bodyH - 2 };
  const leaves = open ? [interior] : bspSplit(cells, W, interior, n, rng);
  leaves.sort((p, q) => area(q) - area(p) || p.y - q.y || p.x - q.x);

  // 2. Rooms: ids in area order (largest is 0), first template kind to the largest room.
  const kindOf = (i: number): RoomKind => tpl[i] ?? tpl[tpl.length - 1];
  const rooms: Room[] = leaves.map((r, i) => ({ id: i, kind: kindOf(i), x: r.x, y: r.y, w: r.w, h: r.h }));
  if (n >= 5) {
    const touching = rooms.filter((r) => touchesSide(r, lot.door, box));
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

  // 4. Exterior door on the lot's door side, in the middle half of that side, shifted until it faces a room.
  // A bigdoor is six cells wide, centred on that spot.
  const side = lot.door;
  const along = side % 2 === 0 ? bodyW : bodyH;
  let doorIdx = -1;
  if (!open) {
    const lo = Math.max(1, Math.floor(along / 4));
    const hi = Math.min(along - 2, Math.ceil((3 * along) / 4) - 1);
    const start = lo + rng.int(Math.max(1, hi - lo + 1));
    let doorQ = -1;
    for (let d = 0; d <= along && doorQ < 0; d++) {
      for (const q of d === 0 ? [start] : [start + d, start - d]) {
        if (q < 1 || q > along - 2) continue;
        if (cells[innerIdx(box, side, q)] === Cell.Floor) {
          doorQ = q;
          break;
        }
      }
    }
    if (doorQ >= 0) {
      const span = has('bigdoor') ? [-2, -1, 0, 1, 2, 3] : [0];
      for (const k of span) {
        const q = doorQ + k;
        if (q < 1 || q > along - 2) continue;
        const o = outerIdx(box, side, q);
        if (cells[o] === Cell.Wall && cells[innerIdx(box, side, q)] === Cell.Floor) cells[o] = Cell.Door;
      }
      doorIdx = outerIdx(box, side, doorQ);
    }
  }

  // 5. Windows: every Nth outer wall cell that faces floor and is not next to the door (glass: every 3rd).
  if (!open) {
    const every = has('glass') ? GLASS_EVERY : WINDOW_EVERY;
    const dx = doorIdx % W;
    const dy = Math.floor(doorIdx / W);
    for (let s = 0; s < 4; s++) {
      const len = s % 2 === 0 ? bodyW : bodyH;
      for (let q = 1; q <= len - 2; q++) {
        if (q % every !== 0) continue;
        const o = outerIdx(box, s, q);
        if (cells[o] !== Cell.Wall || cells[innerIdx(box, s, q)] !== Cell.Floor) continue;
        const ox = o % W;
        const oy = Math.floor(o / W);
        if (doorIdx >= 0 && Math.abs(ox - dx) + Math.abs(oy - dy) <= 2) continue;
        cells[o] = Cell.Window;
      }
    }
  }

  // 6. Ruined: about a quarter of the outer wall cells become gaps (stable per cell). Corners stay.
  if (has('ruined')) {
    for (let s = 0; s < 4; s++) {
      const len = s % 2 === 0 ? bodyW : bodyH;
      for (let q = 1; q <= len - 2; q++) {
        const o = outerIdx(box, s, q);
        if (cells[o] !== Cell.Wall) continue;
        if (hash2(o, SALT_RUIN, lot.seed) < RUIN_GAP_CHANCE) cells[o] = Cell.Floor;
      }
    }
  }

  return {
    lotId: lot.id,
    w: lot.w,
    h: lot.h,
    cellsPerTile: 4,
    cells,
    rooms,
    body: { x: box.x0, y: box.y0, w: bodyW, h: bodyH },
    arch: a.id,
    storeys: storeysFor(lot, a),
  };
}

/** Building side in tiles for one lot side: fill fraction of the lot side, clamped to the archetype's band. */
function bodySide(lotSide: number, a: BuildingArchetype, f: number): number {
  if (lotSide < a.minTiles) return lotSide;
  return Math.min(Math.max(Math.round(lotSide * f), a.minTiles), Math.min(a.maxTiles, lotSide));
}

/**
 * Top-left tile of the body. The body stands toward the door side, with a front yard of min(2, free) tiles
 * between it and that side of the lot; along the other axis it sits at a random offset in the free space.
 */
function bodyOrigin(lot: Lot, bw: number, bh: number, rng: Rng): [number, number] {
  const door = lot.door;
  if (door % 2 === 0) {
    const free = lot.h - bh;
    const yard = Math.min(FRONT_YARD, free);
    const bx = rng.int(lot.w - bw + 1);
    return [bx, door === 0 ? yard : lot.h - bh - yard];
  }
  const free = lot.w - bw;
  const yard = Math.min(FRONT_YARD, free);
  const by = rng.int(lot.h - bh + 1);
  return [door === 1 ? lot.w - bw - yard : yard, by];
}

function area(r: Rect): number {
  return r.w * r.h;
}

/** Splits `start` (room cells, its walls already in `cells`) until there are n rooms, drawing each wall line into `cells`. */
function bspSplit(cells: Uint8Array, W: number, start: Rect, n: number, rng: Rng): Rect[] {
  const leaves: Rect[] = [start];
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

/** True when the room lies against the body's wall on the given side (0 N, 1 E, 2 S, 3 W). */
function touchesSide(r: Rect, side: number, b: Box): boolean {
  switch (side) {
    case 0: return r.y === b.y0 + 1;
    case 1: return r.x + r.w === b.x1;
    case 2: return r.y + r.h === b.y1;
    default: return r.x === b.x0 + 1;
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

/** Outer wall cell at position q along side s of the body (0 N, 1 E, 2 S, 3 W); q counts from the body's corner. */
function outerIdx(b: Box, s: number, q: number): number {
  switch (s) {
    case 0: return b.y0 * b.W + b.x0 + q;
    case 1: return (b.y0 + q) * b.W + b.x1;
    case 2: return b.y1 * b.W + b.x0 + q;
    default: return (b.y0 + q) * b.W + b.x0;
  }
}

/** Floor cell just inside the outer wall cell at position q along side s of the body. */
function innerIdx(b: Box, s: number, q: number): number {
  switch (s) {
    case 0: return (b.y0 + 1) * b.W + b.x0 + q;
    case 1: return (b.y0 + q) * b.W + (b.x1 - 1);
    case 2: return (b.y1 - 1) * b.W + b.x0 + q;
    default: return (b.y0 + q) * b.W + b.x0 + 1;
  }
}
