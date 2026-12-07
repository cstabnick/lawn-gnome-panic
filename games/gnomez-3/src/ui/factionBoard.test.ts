import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { approvalLabel, createFactionBoard, describeMask, nextStepper, policySummary } from './factionBoard';
import type { FactionPolicy } from '../game/types';
import type { BoardActions, BoardHost, BoardView } from './societyHost';

const pol = (o: Partial<FactionPolicy> = {}): FactionPolicy => ({
  auto: 255, popCap: 10, recruitMode: 0, archetypeMask: 0, skillMask: 0, folkMask: 0, recruiter: 0, rationing: 0, serumPolicy: 0,
  warStance: 1, expansion: 1, targetSite: 255, work: [0, 0, 0, 0, 0, 0, 0], buildQueue: [255, 255, 255, 255, 255, 255, 255, 255], ...o,
});

describe('approvalLabel', () => {
  it('maps thresholds', () => {
    expect(approvalLabel(100)).toBe('Loved');
    expect(approvalLabel(75)).toBe('Loved');
    expect(approvalLabel(74)).toBe('Content');
    expect(approvalLabel(55)).toBe('Content');
    expect(approvalLabel(35)).toBe('Uneasy');
    expect(approvalLabel(34)).toBe('Angry');
    expect(approvalLabel(15)).toBe('Angry');
    expect(approvalLabel(14)).toBe('Furious');
    expect(approvalLabel(0)).toBe('Furious');
  });
});

describe('describeMask', () => {
  it('is any for 0', () => expect(describeMask(0, ['a', 'b'])).toBe('any'));
  it('lists set bits', () => {
    expect(describeMask(5, ['a', 'b', 'c'])).toBe('a, c');
    expect(describeMask(1 | 4 | 8, ['handler', '', 'chemist', 'engineer'])).toBe('handler, chemist, engineer');
  });
});

describe('nextStepper', () => {
  it('clamps', () => {
    expect(nextStepper(0, -1, 32, 255)).toBe(0);
    expect(nextStepper(0, 1, 32, 255)).toBe(32);
    expect(nextStepper(240, 1, 32, 255)).toBe(255);
    expect(nextStepper(255, -1, 32, 255)).toBe(223);
  });
});

describe('policySummary', () => {
  it('gives one line per section and Auto when on', () => {
    const lines = policySummary(pol(), { size: true, who: false });
    expect(lines).toHaveLength(8);
    expect(lines[0]).toBe('Size: Auto');
    expect(lines[1]).toContain('Who: types any');
    expect(lines[1]).toContain('folk any');
  });
  it('shows the cap in people', () => {
    const lines = policySummary(pol({ popCap: 10, recruitMode: 1 }), {});
    expect(lines[0]).toBe('Size: cap 40, pause');
  });
});

// ---- Minimal DOM for the panel-coordination tests (node environment: no jsdom) -----------------------------------

class FakeEl {
  tagName: string;
  children: FakeEl[] = [];
  parent: FakeEl | null = null;
  style: Record<string, string> = {};
  dataset: Record<string, string> = {};
  attrs: Record<string, string> = {};
  className = '';
  id = '';
  type = '';
  disabled = false;
  scrollTop = 0;
  private text = '';
  private listeners = new Map<string, Set<(e: Event) => void>>();
  private classes = new Set<string>();
  classList = {
    add: (...c: string[]) => { c.forEach((x) => this.classes.add(x)); },
    remove: (...c: string[]) => { c.forEach((x) => this.classes.delete(x)); },
    contains: (c: string) => this.classes.has(c),
  };
  constructor(tag: string) { this.tagName = tag.toUpperCase(); }
  get textContent(): string { return this.text; }
  set textContent(v: string) { this.children = []; this.text = v; }
  append(...nodes: unknown[]): void {
    for (const n of nodes) {
      if (!(n instanceof FakeEl)) continue;
      n.parent = this;
      this.children.push(n);
    }
  }
  replaceChildren(...nodes: unknown[]): void { this.children = []; this.append(...nodes); }
  remove(): void { if (this.parent) this.parent.children = this.parent.children.filter((c) => c !== this); this.parent = null; }
  setAttribute(k: string, v: string): void { this.attrs[k] = v; }
  addEventListener(t: string, fn: (e: Event) => void): void {
    if (!this.listeners.has(t)) this.listeners.set(t, new Set());
    this.listeners.get(t)!.add(fn);
  }
  removeEventListener(t: string, fn: (e: Event) => void): void { this.listeners.get(t)?.delete(fn); }
  contains(): boolean { return false; }
  focus(): void {}
  get isContentEditable(): boolean { return false; }
}

function installFakeDom(): void {
  const doc = new EventTarget() as unknown as Record<string, unknown>;
  doc.createElement = (tag: string) => new FakeEl(tag);
  doc.documentElement = new FakeEl('html');
  doc.head = new FakeEl('head');
  doc.getElementById = () => null;
  (globalThis as Record<string, unknown>).document = doc;
  (globalThis as Record<string, unknown>).window = new EventTarget();
}

function uninstallFakeDom(): void {
  delete (globalThis as Record<string, unknown>).document;
  delete (globalThis as Record<string, unknown>).window;
}

// ---- Toast coordination: the board sets html[data-gz3-board="open"] while it is open ----------------------------

describe('faction board open attribute', () => {
  let ui: HTMLElement;
  const host = {
    view: () => ({ hasFaction: false, faction: null, you: null, found: null, followerNames: [] }) as unknown as BoardView,
    act: {} as unknown as BoardActions,
  } as unknown as BoardHost;

  beforeEach(() => {
    installFakeDom();
    ui = new FakeEl('div') as unknown as HTMLElement;
  });
  afterEach(() => uninstallFakeDom());

  it('is set while open and removed on close', () => {
    const board = createFactionBoard(ui, host);
    expect(document.documentElement.dataset.gz3Board).toBeUndefined();
    board.open();
    expect(document.documentElement.dataset.gz3Board).toBe('open');
    board.close();
    expect(document.documentElement.dataset.gz3Board).toBeUndefined();
    board.dispose();
  });

  it('is removed on dispose while open', () => {
    const board = createFactionBoard(ui, host);
    board.open();
    board.dispose();
    expect(document.documentElement.dataset.gz3Board).toBeUndefined();
  });
});
