import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MacroWorld } from '../world/types';

// The areas and landuse modules are still being filled in by other issues: mock their functions so the HUD is tested
// alone. Names are real (world/names.ts is pure), so the tests check the same names the game shows.
interface TestPlace { id: number; kind: string; name: string; cx: number; cy: number; use: string; nodeId: number }
const state = vi.hoisted(() => ({
  place: { id: 0, kind: 'meadow', name: 'The Meadow', cx: 0, cy: 0, use: 'wild', nodeId: -1 } as TestPlace,
  ns: null as null | { nodeId: number; kind: string; distM: number; bearing: string },
}));
vi.mock('../world/areas', () => ({
  nearestSettlement: () => state.ns,
}));
vi.mock('../world/landuse', () => ({
  placeAt: () => state.place,
}));

import { createWayfinder, formatDistance, nodeGap, settlementHint } from './wayfinder';
import { districtStyleFor, styleById } from '../world/archetypes';
import { settlementName } from '../world/names';

// Minimal DOM stand-in (the repo has no jsdom), like chronicle.test.ts.
class FakeEl {
  tagName: string;
  id = '';
  className = '';
  textContent = '';
  style: Record<string, string> = {};
  children: FakeEl[] = [];
  parent: FakeEl | null = null;
  constructor(tag: string) { this.tagName = tag.toUpperCase(); }
  append(...nodes: FakeEl[]): void {
    for (const n of nodes) { n.parent = this; this.children.push(n); }
  }
  remove(): void {
    if (!this.parent) return;
    this.parent.children = this.parent.children.filter((c) => c !== this);
    this.parent = null;
  }
}

function find(root: FakeEl, cls: string): FakeEl | undefined {
  if (root.className === cls) return root;
  for (const c of root.children) {
    const hit = find(c, cls);
    if (hit) return hit;
  }
  return undefined;
}

const SEED = 4242;
// Settlement 3 is a town at the origin; settlement 5 a town 100 tiles east of it. Indexed by node id.
const NODES: unknown[] = [];
NODES[3] = { id: 3, x: 0, y: 0, kind: 'town', radius: 30 };
NODES[5] = { id: 5, x: 100, y: 0, kind: 'town', radius: 30 };
const WORLD = { spec: { seed: SEED }, nodes: NODES } as unknown as MacroWorld;
const KETTLEFORD = settlementName(SEED, 3, 'town');

let parent: FakeEl;

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(1_000_000);
  parent = new FakeEl('div');
  (globalThis as any).document = { createElement: (t: string) => new FakeEl(t) };
  state.place = { id: 11, kind: 'birch-grove', name: 'Thimble Pines', cx: 0, cy: 0, use: 'wild', nodeId: -1 };
  state.ns = null;
});

afterEach(() => {
  vi.useRealTimers();
  delete (globalThis as any).document;
});

describe('formatDistance and hints', () => {
  it('rounds to 10 m under a kilometre and uses km above', () => {
    expect(formatDistance(418)).toBe('420 m');
    expect(formatDistance(412)).toBe('410 m');
    expect(formatDistance(1234)).toBe('1.2 km');
  });

  it('names the settlement and bearing', () => {
    expect(settlementHint('Kettleford', 418, 'NE')).toBe('Kettleford 420 m NE');
    expect(settlementHint('Cobble Garrison', 2000, 'W')).toBe('Cobble Garrison 2.0 km W');
    expect(settlementHint('Crock Works', 50, 'S')).toBe('Crock Works 50 m S');
    expect(settlementHint('Kettleford', 3, 'S')).toBe('Kettleford edge, just S');
  });

  it('gives the gap to a settlement edge in metres and its bearing', () => {
    // 100 tiles due south of the node's centre, radius 30 tiles: 70 tiles to the edge = 140 m, to the north.
    expect(nodeGap({ x: 0, y: 0, radius: 30 }, 0, 100)).toEqual({ distM: 140, bearing: 'N' });
    // Inside the radius: zero.
    expect(nodeGap({ x: 0, y: 0, radius: 30 }, 5, 5).distM).toBe(0);
  });
});

describe('createWayfinder', () => {
  it('appends one container to the parent and shows the area name', () => {
    const w = createWayfinder(parent as unknown as HTMLElement, WORLD, SEED);
    expect(parent.children.filter((c) => c.className === 'gz3-wayfinder')).toHaveLength(1);
    w.update(0, 0);
    expect(find(parent, 'gz3-wf-name')?.textContent).toBe('Thimble Pines');
    expect(find(parent, 'gz3-wf-kind')?.textContent).toBe('birch grove');
    expect(find(parent, 'gz3-wf-hint')?.textContent).toBe('');
    w.dispose();
  });

  it('shows the made land use on the kind line', () => {
    state.place = { id: 30, kind: 'birch-grove', name: 'Ladle Fields', cx: 0, cy: 0, use: 'farmland', nodeId: -1 };
    const w = createWayfinder(parent as unknown as HTMLElement, WORLD, SEED);
    w.update(0, 0);
    expect(find(parent, 'gz3-wf-name')?.textContent).toBe('Ladle Fields');
    expect(find(parent, 'gz3-wf-kind')?.textContent).toBe('Fields');
    w.dispose();
  });

  it('shows the nearest settlement by name outside towns', () => {
    state.ns = { nodeId: 3, kind: 'town', distM: 418, bearing: 'NE' };
    const w = createWayfinder(parent as unknown as HTMLElement, WORLD, SEED);
    w.update(0, 0);
    expect(find(parent, 'gz3-wf-hint')?.textContent).toBe(`${KETTLEFORD} 420 m NE`);
    w.dispose();
  });

  it('names a suburb after the town it belongs to and points to that town', () => {
    state.place = { id: 20, kind: 'birch-grove', name: 'Ladle Gardens', cx: 0, cy: 0, use: 'suburb', nodeId: 3 };
    // The nearest settlement is node 5, but the suburb belongs to node 3 (140 m north of the player).
    state.ns = { nodeId: 5, kind: 'town', distM: 418, bearing: 'E' };
    const w = createWayfinder(parent as unknown as HTMLElement, WORLD, SEED);
    w.update(0, 100);
    expect(find(parent, 'gz3-wf-name')?.textContent).toBe('Ladle Gardens');
    expect(find(parent, 'gz3-wf-kind')?.textContent).toBe(`Suburb of ${KETTLEFORD}`);
    expect(find(parent, 'gz3-wf-hint')?.textContent).toBe(`${KETTLEFORD} 140 m N`);
    w.dispose();
  });

  it('shows the settlement name and style inside a settlement', () => {
    state.ns = { nodeId: 3, kind: 'town', distM: 0, bearing: 'N' };
    const styleName = styleById(districtStyleFor(SEED, 3, 'town'))?.name ?? '';
    const w = createWayfinder(parent as unknown as HTMLElement, WORLD, SEED);
    w.update(0, 0);
    expect(find(parent, 'gz3-wf-name')?.textContent).toBe(KETTLEFORD);
    expect(find(parent, 'gz3-wf-kind')?.textContent).toBe(`${styleName} town`);
    expect(find(parent, 'gz3-wf-hint')?.textContent).toBe('');
    w.dispose();
  });

  it('keeps the settlement name the same when the wayfinder is re-created', () => {
    state.ns = { nodeId: 3, kind: 'town', distM: 0, bearing: 'N' };
    const first = createWayfinder(parent as unknown as HTMLElement, WORLD, SEED);
    first.update(0, 0);
    const before = find(parent, 'gz3-wf-name')?.textContent;
    first.dispose();

    const again = createWayfinder(parent as unknown as HTMLElement, WORLD, SEED);
    again.update(0, 0);
    expect(find(parent, 'gz3-wf-name')?.textContent).toBe(before);
    expect(before).toBe(KETTLEFORD);
    again.dispose();
  });

  it('counts distinct wild areas and shows a banner on entering a new one', () => {
    const w = createWayfinder(parent as unknown as HTMLElement, WORLD, SEED);
    const banner = () => find(parent, 'gz3-wf-banner')!;
    w.update(0, 0);
    expect(w.visited()).toBe(1);
    // Spawn banner is held back for 2 s.
    expect(banner().style.opacity).toBe('0');
    vi.advanceTimersByTime(2500);
    w.update(0, 0);
    expect(banner().style.opacity).toBe('1');
    expect(find(parent, 'gz3-wf-bn')?.textContent).toBe('Thimble Pines');

    vi.advanceTimersByTime(3500);
    expect(banner().style.opacity).toBe('0');

    state.place = { id: 12, kind: 'orchard', name: 'Old Apple Row', cx: 0, cy: 0, use: 'wild', nodeId: -1 };
    w.update(0, 0);
    expect(w.visited()).toBe(2);
    expect(banner().style.opacity).toBe('1');
    expect(find(parent, 'gz3-wf-bn')?.textContent).toBe('Old Apple Row');

    // Same area again does not count twice.
    w.update(1, 1);
    expect(w.visited()).toBe(2);
    w.dispose();
  });

  it('removes its container on dispose and stops touching the DOM', () => {
    const w = createWayfinder(parent as unknown as HTMLElement, WORLD, SEED);
    w.update(0, 0);
    w.dispose();
    expect(parent.children).toHaveLength(0);
    expect(() => w.update(5, 5)).not.toThrow();
    expect(parent.children).toHaveLength(0);
  });
});
