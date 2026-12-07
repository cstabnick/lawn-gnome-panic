import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { greeting, reply, trustLabel, offerLabel, bagSummary, createTalk, PANEL_EVENT } from './talk';
import { createFactionBoard } from './factionBoard';
import type { BoardActions, BoardHost, BoardView, TalkActions, TalkHost, TalkView } from './societyHost';
import { ARCHETYPES } from '../game/society';

function view(archetype: string, folk: 0 | 1, trust: number): TalkView {
  return {
    uid: 1, name: 'Pip', archetype, folk, factionName: null, sameFaction: false, trust, rank: 0, rankName: 'Hand', mood: 'calm',
    values: 'food', hp: 10, hunger: 0, thirst: 0, bag: { mats: 0, food: 1, water: 2, meds: 3 }, canRecruit: true, recruitNote: '',
    followerCount: 0, goblinRelation: null,
  };
}

const EVENTS = ['cooperate', 'betray', 'gift', 'offer-yes', 'offer-no'] as const;
const TRUSTS = [0, 30, 80];
const BANNED = /zombie|kill/i;

describe('talk lines', () => {
  it('every bucket returns a short clean line, deterministic per salt', () => {
    for (const folk of [0, 1] as const) {
      for (const a of ARCHETYPES) {
        for (const t of TRUSTS) {
          const v = view(a, folk, t);
          for (let salt = 0; salt < 12; salt++) {
            const g = greeting(v, salt);
            expect(g.length).toBeGreaterThan(0);
            expect(g.length).toBeLessThan(90);
            expect(g).not.toMatch(BANNED);
            expect(greeting(v, salt)).toBe(g);
            for (const e of EVENTS) {
              const r = reply(v, e, salt);
              expect(r.length).toBeGreaterThan(0);
              expect(r.length).toBeLessThan(90);
              expect(r).not.toMatch(BANNED);
              expect(reply(v, e, salt)).toBe(r);
            }
          }
        }
      }
    }
  });

  it('salt varies the line', () => {
    const seen = new Set<string>();
    for (let s = 0; s < 40; s++) seen.add(greeting(view('guard', 0, 0), s));
    expect(seen.size).toBeGreaterThan(1);
  });

  it('trustLabel boundaries', () => {
    expect(trustLabel(0)).toBe('Wary');
    expect(trustLabel(19.9)).toBe('Wary');
    expect(trustLabel(20)).toBe('Civil');
    expect(trustLabel(39)).toBe('Civil');
    expect(trustLabel(40)).toBe('Warm');
    expect(trustLabel(59)).toBe('Warm');
    expect(trustLabel(60)).toBe('Devoted');
    expect(trustLabel(100)).toBe('Devoted');
  });

  it('offer and bag labels', () => {
    expect(offerLabel('role')).toBe('Offer a role');
    expect(bagSummary({ mats: 4, food: 1, water: 2, meds: 3 })).toBe('Food 1, Water 2, Mats 4, Meds 3');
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

// ---- Panel coordination (gz3-panel): talk and faction board close each other ------------------------------------

const boardView = { hasFaction: false, faction: null, you: null, found: null, followerNames: [] } as unknown as BoardView;
const talkHost: TalkHost = {
  view: (uid) => ({ ...view('guard', 0, 10), uid }),
  act: () => ({}) as unknown as TalkActions,
};
const boardHost = { view: () => boardView, act: {} as unknown as BoardActions } as unknown as BoardHost;

describe('talk and faction board coordination', () => {
  const made: Array<{ dispose(): void }> = [];
  let ui: HTMLElement;

  beforeEach(() => {
    installFakeDom();
    ui = new FakeEl('div') as unknown as HTMLElement;
  });
  afterEach(() => {
    while (made.length) made.pop()!.dispose();
    uninstallFakeDom();
  });

  it('opening the faction board closes an open talk panel', () => {
    const talk = createTalk(ui, talkHost);
    const board = createFactionBoard(ui, boardHost);
    made.push(talk, board);
    talk.open(1);
    expect(talk.isOpen()).toBe(true);
    board.open();
    expect(board.isOpen()).toBe(true);
    expect(talk.isOpen()).toBe(false);
  });

  it('opening talk closes an open faction board', () => {
    const talk = createTalk(ui, talkHost);
    const board = createFactionBoard(ui, boardHost);
    made.push(talk, board);
    board.open();
    expect(board.isOpen()).toBe(true);
    talk.open(1);
    expect(talk.isOpen()).toBe(true);
    expect(board.isOpen()).toBe(false);
  });

  it('a panel that is already closed is not reopened or notified by the other', () => {
    const onClose = vi.fn();
    const talk = createTalk(ui, talkHost, { onClose });
    const board = createFactionBoard(ui, boardHost);
    made.push(talk, board);
    board.open();
    expect(onClose).not.toHaveBeenCalled();
    expect(talk.isOpen()).toBe(false);
  });

  it('dispose removes the listener, so a disposed talk panel ignores the board', () => {
    const onClose = vi.fn();
    const talk = createTalk(ui, talkHost, { onClose });
    talk.open(1);
    talk.dispose();
    document.dispatchEvent(new CustomEvent(PANEL_EVENT, { detail: 'board' }));
    expect(onClose).not.toHaveBeenCalled();
  });

  it('dispose removes the listener, so a disposed board ignores talk', () => {
    const onClose = vi.fn();
    const board = createFactionBoard(ui, boardHost, { onClose });
    board.open();
    board.dispose();
    document.dispatchEvent(new CustomEvent(PANEL_EVENT, { detail: 'talk' }));
    expect(onClose).not.toHaveBeenCalled();
    expect(board.isOpen()).toBe(false);
  });
});
