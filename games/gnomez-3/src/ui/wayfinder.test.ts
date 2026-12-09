import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MacroWorld } from '../world/types';

// The areas module is still being filled in by another issue: mock its two functions so the HUD is tested alone.
const state = vi.hoisted(() => ({
  area: { id: 0, kind: 'meadow', name: 'The Meadow', cx: 0, cy: 0 } as { id: number; kind: string; name: string; cx: number; cy: number },
  ns: null as null | { nodeId: number; kind: string; distM: number; bearing: string },
}));
vi.mock('../world/areas', () => ({
  areaAt: () => state.area,
  nearestSettlement: () => state.ns,
}));

import { createWayfinder, formatDistance, settlementHint } from './wayfinder';
import { districtStyleFor, styleById } from '../world/archetypes';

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
const WORLD = {} as MacroWorld;

let parent: FakeEl;

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(1_000_000);
  parent = new FakeEl('div');
  (globalThis as any).document = { createElement: (t: string) => new FakeEl(t) };
  state.area = { id: 11, kind: 'birch-grove', name: 'Thimble Pines', cx: 0, cy: 0 };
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

  it('names the settlement kind and bearing', () => {
    expect(settlementHint('town', 418, 'NE')).toBe('Town 420 m NE');
    expect(settlementHint('military', 2000, 'W')).toBe('Garrison 2.0 km W');
    expect(settlementHint('industrial', 50, 'S')).toBe('Works 50 m S');
    expect(settlementHint('hamlet', 3, 'S')).toBe('Hamlet edge, just S');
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

  it('shows the nearest settlement hint outside towns', () => {
    state.ns = { nodeId: 3, kind: 'town', distM: 418, bearing: 'NE' };
    const w = createWayfinder(parent as unknown as HTMLElement, WORLD, SEED);
    w.update(0, 0);
    expect(find(parent, 'gz3-wf-hint')?.textContent).toBe('Town 420 m NE');
    w.dispose();
  });

  it('shows the style name inside a settlement', () => {
    state.ns = { nodeId: 3, kind: 'town', distM: 0, bearing: 'N' };
    const styleName = styleById(districtStyleFor(SEED, 3, 'town'))?.name ?? '';
    const w = createWayfinder(parent as unknown as HTMLElement, WORLD, SEED);
    w.update(0, 0);
    expect(find(parent, 'gz3-wf-name')?.textContent).toBe(`${styleName} town`);
    expect(find(parent, 'gz3-wf-hint')?.textContent).toBe('');
    w.dispose();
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

    state.area = { id: 12, kind: 'orchard', name: 'Old Apple Row', cx: 0, cy: 0 };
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
