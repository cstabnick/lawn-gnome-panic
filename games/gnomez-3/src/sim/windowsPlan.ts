// E11.3: the pure planner behind the window manager: who shares a window, where a new 2048x2048 block can go.
// Players are in WORLD metres (wx, wz); rects and blocks are in WORLD tiles; a kernel window is 2048 tiles wide.

export const WINDOW_TILES = 2048;
export const CHUNK_TILES = 1024;
/** A player is attached to a window only once this far inside its edge (tiles); they leave it at the edge itself. */
export const INNER_MARGIN = 32;

export interface Rect { x0: number; y0: number; x1: number; y1: number } // x1/y1 exclusive
export interface PlanPoint { netId: number; wx: number; wz: number }
export interface Group { id: number; members: number[]; cx: number; cz: number }

export function rectOf(originX: number, originY: number): Rect {
  return { x0: originX, y0: originY, x1: originX + WINDOW_TILES, y1: originY + WINDOW_TILES };
}
export function rectsOverlap(a: Rect, b: Rect): boolean {
  return a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
}
/** Tile inside the rect, `margin` tiles in from every edge (margin 0 = the rect itself). */
export function rectContains(r: Rect, tx: number, ty: number, margin = 0): boolean {
  return tx >= r.x0 + margin && tx < r.x1 - margin && ty >= r.y0 + margin && ty < r.y1 - margin;
}
export const tileOf = (m: number): number => Math.floor(m / 2);

/**
 * Single-link clusters. Two players are linked when within enterM, or within stayM when they shared a group last time.
 * `prev` maps netId -> last group id. A cluster keeps the id most of its members had (each id once), else a fresh one.
 */
export function clusterPlayers(
  points: readonly PlanPoint[], prev: ReadonlyMap<number, number>, enterM: number, stayM: number, nextId?: number,
): Group[] {
  const n = points.length;
  const parent = points.map((_, i) => i);
  const find = (i: number): number => { while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; } return i; };
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const dx = points[i].wx - points[j].wx, dz = points[i].wz - points[j].wz;
      const d = Math.hypot(dx, dz);
      const pi = prev.get(points[i].netId), pj = prev.get(points[j].netId);
      const lim = pi !== undefined && pi === pj ? stayM : enterM;
      if (d <= lim) { const a = find(i), b = find(j); if (a !== b) parent[Math.max(a, b)] = Math.min(a, b); }
    }
  }
  const comps = new Map<number, number[]>();
  for (let i = 0; i < n; i++) { const r = find(i); const l = comps.get(r); if (l) l.push(i); else comps.set(r, [i]); }
  let fresh = nextId ?? 1;
  if (nextId === undefined) for (const g of prev.values()) fresh = Math.max(fresh, g + 1);
  const used = new Set<number>();
  const list = [...comps.values()].sort((a, b) => b.length - a.length || points[a[0]].netId - points[b[0]].netId);
  const out: Group[] = [];
  for (const idx of list) {
    const votes = new Map<number, number>();
    for (const i of idx) { const g = prev.get(points[i].netId); if (g !== undefined && !used.has(g)) votes.set(g, (votes.get(g) ?? 0) + 1); }
    let best = -1, bestN = 0;
    for (const [g, c] of votes) if (c > bestN || (c === bestN && g < best)) { best = g; bestN = c; }
    let id: number;
    if (bestN > 0) id = best; else id = fresh++;
    used.add(id);
    let sx = 0, sz = 0;
    for (const i of idx) { sx += points[i].wx; sz += points[i].wz; }
    out.push({ id, members: idx.map((i) => points[i].netId).sort((a, b) => a - b), cx: sx / idx.length, cz: sz / idx.length });
  }
  return out.sort((a, b) => a.id - b.id);
}

/**
 * Chunk-aligned 2048x2048 blocks (origins multiples of 1024) inside the world that hold the centroid tile `margin`
 * tiles inside the block edge and overlap none of `others`; nearest block centre first. Returns block origins.
 */
export function candidateBlocks(
  centroidTile: { x: number; y: number }, others: readonly Rect[], worldTiles: number, margin = 64,
): Array<{ x: number; y: number }> {
  const out: Array<{ x: number; y: number; d: number }> = [];
  const bx0 = Math.floor(centroidTile.x / CHUNK_TILES) * CHUNK_TILES, by0 = Math.floor(centroidTile.y / CHUNK_TILES) * CHUNK_TILES;
  for (const bx of [bx0 - CHUNK_TILES, bx0]) {
    for (const by of [by0 - CHUNK_TILES, by0]) {
      if (bx < 0 || by < 0 || bx + WINDOW_TILES > worldTiles || by + WINDOW_TILES > worldTiles) continue;
      const r = rectOf(bx, by);
      if (!rectContains(r, centroidTile.x, centroidTile.y, margin)) continue;
      if (others.some((o) => rectsOverlap(o, r))) continue;
      out.push({ x: bx, y: by, d: Math.hypot(bx + WINDOW_TILES / 2 - centroidTile.x, by + WINDOW_TILES / 2 - centroidTile.y) });
    }
  }
  out.sort((a, b) => a.d - b.d || a.x - b.x || a.y - b.y);
  return out.map(({ x, y }) => ({ x, y }));
}

export type Decision =
  | { groupId: number; kind: 'primary' }
  | { groupId: number; kind: 'secondary'; id: number }
  | { groupId: number; kind: 'pending' }
  | { groupId: number; kind: 'new'; x: number; y: number }
  | { groupId: number; kind: 'light' };

export interface AssignIn {
  groups: readonly Group[];
  /** The group served by the primary window (null if none). */
  primaryGroupId: number | null;
  primary: Rect;
  secondaries: ReadonlyArray<{ id: number; rect: Rect }>;
  /** Rects of windows being built (they count against the cap and block their chunks). */
  pending: readonly Rect[];
  /** Max full windows including the primary. */
  cap: number;
  worldTiles: number;
}

/** Per group: the primary, an existing secondary holding the centroid, a pending window, a new block, or light. */
export function assignWindows(a: AssignIn): Decision[] {
  const out: Decision[] = [];
  const taken: Rect[] = [a.primary, ...a.secondaries.map((s) => s.rect), ...a.pending];
  let full = 1 + a.secondaries.length + a.pending.length;
  const order = [...a.groups].sort((x, y) => y.members.length - x.members.length || x.id - y.id);
  for (const g of order) {
    if (g.id === a.primaryGroupId) { out.push({ groupId: g.id, kind: 'primary' }); continue; }
    const t = { x: tileOf(g.cx), y: tileOf(g.cz) };
    if (rectContains(a.primary, t.x, t.y, INNER_MARGIN)) { out.push({ groupId: g.id, kind: 'primary' }); continue; }
    const sec = a.secondaries.find((s) => rectContains(s.rect, t.x, t.y, INNER_MARGIN));
    if (sec) { out.push({ groupId: g.id, kind: 'secondary', id: sec.id }); continue; }
    if (a.pending.some((r) => rectContains(r, t.x, t.y, INNER_MARGIN))) { out.push({ groupId: g.id, kind: 'pending' }); continue; }
    if (full < a.cap) {
      const c = candidateBlocks(t, taken, a.worldTiles)[0];
      if (c) { out.push({ groupId: g.id, kind: 'new', x: c.x, y: c.y }); taken.push(rectOf(c.x, c.y)); full++; continue; }
    }
    out.push({ groupId: g.id, kind: 'light' });
  }
  return out.sort((x, y) => x.groupId - y.groupId);
}
