// Settlement spatial index. E0 ships a naive linear-scan version with the final signatures; E1a replaces
// the internals with 1024-tile buckets and keeps the output identical.
import type { MacroWorld, SettlementNode } from './types';

export interface NodeGrid { readonly nodes: SettlementNode[]; maxRadius: number }

const gridCache = new WeakMap<MacroWorld, NodeGrid>();

export function buildNodeGrid(nodes: SettlementNode[]): NodeGrid {
  let maxRadius = 0;
  for (const n of nodes) if (n.radius > maxRadius) maxRadius = n.radius;
  return { nodes, maxRadius };
}

export function gridAdd(g: NodeGrid, n: SettlementNode): void {
  g.nodes.push(n);
  if (n.radius > g.maxRadius) g.maxRadius = n.radius;
}

/** ids whose CENTRE has |dx|<=r && |dy|<=r, ascending id. */
export function nodesNearPoint(g: NodeGrid, x: number, y: number, r: number): number[] {
  const out: number[] = [];
  for (const n of g.nodes) {
    if (Math.abs(n.x - x) <= r && Math.abs(n.y - y) <= r) out.push(n.id);
  }
  return out.sort((a, b) => a - b);
}

/** the k nearest OTHER nodes to node i, ordered by (squared distance, id). */
export function nearestK(g: NodeGrid, i: number, k: number): number[] {
  const me = g.nodes[i];
  const rest = g.nodes.filter((n) => n.id !== me.id);
  rest.sort((a, b) => {
    const da = (a.x - me.x) ** 2 + (a.y - me.y) ** 2;
    const db = (b.x - me.x) ** 2 + (b.y - me.y) ** 2;
    return da - db || a.id - b.id;
  });
  return rest.slice(0, k).map((n) => n.id);
}

export function getNodeGrid(w: MacroWorld): NodeGrid {
  let g = gridCache.get(w);
  if (!g) {
    g = buildNodeGrid(w.nodes);
    gridCache.set(w, g);
  }
  return g;
}

/** nodes whose square [x-r,x+r]x[y-r,y+r] touches the inclusive world rect; ascending id. */
export function nodesInRect(w: MacroWorld, x0: number, y0: number, x1: number, y1: number): SettlementNode[] {
  const out: SettlementNode[] = [];
  for (const n of w.nodes) {
    const r = n.radius;
    if (n.x + r >= x0 && n.x - r <= x1 && n.y + r >= y0 && n.y - r <= y1) out.push(n);
  }
  return out.sort((a, b) => a.id - b.id);
}
