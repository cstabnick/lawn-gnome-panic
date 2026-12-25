import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { LifeRecord } from '../game/chronicle';
import { showChronicle } from './chronicle';

// Minimal DOM stand-in (the repo has no jsdom): just enough for the chronicle screen.
type Listener = (e: any) => void;
class FakeEl {
  tagName: string;
  id = '';
  className = '';
  type = '';
  textContent = '';
  style: Record<string, string> = {};
  children: FakeEl[] = [];
  parent: FakeEl | null = null;
  attrs: Record<string, string> = {};
  listeners: Record<string, Listener[]> = {};
  constructor(tag: string) { this.tagName = tag.toUpperCase(); }
  setAttribute(k: string, v: string): void { this.attrs[k] = v; }
  getAttribute(k: string): string | null { return this.attrs[k] ?? null; }
  appendChild(n: FakeEl): FakeEl { n.parent = this; this.children.push(n); return n; }
  append(...nodes: FakeEl[]): void { for (const n of nodes) this.appendChild(n); }
  remove(): void {
    if (!this.parent) return;
    this.parent.children = this.parent.children.filter((c) => c !== this);
    this.parent = null;
  }
  addEventListener(t: string, fn: Listener): void { (this.listeners[t] ??= []).push(fn); }
  removeEventListener(t: string, fn: Listener): void {
    this.listeners[t] = (this.listeners[t] ?? []).filter((f) => f !== fn);
  }
  click(): void { for (const fn of [...(this.listeners.click ?? [])]) fn({ target: this, type: 'click' }); }
}

const docListeners: Record<string, Listener[]> = {};
const head = new FakeEl('head');
const body = new FakeEl('body');

function all(root: FakeEl): FakeEl[] {
  const out: FakeEl[] = [];
  const walk = (n: FakeEl): void => { out.push(n); n.children.forEach(walk); };
  walk(root);
  return out;
}
function text(n: FakeEl): string {
  return [n.textContent, ...n.children.map(text)].join(' ').replace(/\s+/g, ' ').trim();
}
function cards(): FakeEl[] {
  return all(body).filter((n) => n.className === 'gz3-chr-card');
}
function totalOf(label: string): string | undefined {
  const row = all(body).find((n) => n.className === 'gz3-chr-total' && n.children[0]?.textContent === label);
  return row?.children[1]?.textContent;
}
function pressKey(key: string): void {
  for (const fn of [...(docListeners.keydown ?? [])]) fn({ key, preventDefault() {} });
}

const FAKE_DOCUMENT = {
  createElement: (t: string) => new FakeEl(t),
  getElementById: (id: string) => [head, body].flatMap(all).find((n) => n.id === id) ?? null,
  head,
  addEventListener: (t: string, fn: Listener) => { (docListeners[t] ??= []).push(fn); },
  removeEventListener: (t: string, fn: Listener) => { docListeners[t] = (docListeners[t] ?? []).filter((f) => f !== fn); },
};

function life(over: Partial<LifeRecord> & { name: string; bornTick?: number }): LifeRecord {
  return {
    uid: 1, bornTick: 0, diedTick: 0, cause: 'bitten', folk: 0, rank: 0, notes: [], spawn: 'fresh',
    stats: { searched: 0, putDown: 0, daysLived: 1 },
    ...over,
  } as LifeRecord;
}

beforeEach(() => {
  head.children = [];
  body.children = [];
  for (const k of Object.keys(docListeners)) delete docListeners[k];
  (globalThis as any).document = FAKE_DOCUMENT;
});
afterEach(() => {
  delete (globalThis as any).document;
});

describe('showChronicle', () => {
  it('renders one card per life, newest first', () => {
    const lives = [
      life({ name: 'Pip', stats: { searched: 0, putDown: 0, daysLived: 2 } }),
      life({ name: 'Tansy', stats: { searched: 0, putDown: 0, daysLived: 5 } }),
      life({ name: 'Bramble', stats: { searched: 0, putDown: 0, daysLived: 9 } }),
    ];
    const onClose = vi.fn();
    showChronicle(body as unknown as HTMLElement, { lives, onClose });
    const names = cards().map((c) => c.children[0].textContent);
    expect(names).toEqual(['Bramble', 'Tansy', 'Pip']);
  });

  it('shows the totals: lives, days in total, longest life, put down, most common end', () => {
    const lives = [
      life({ name: 'A', cause: 'bitten', stats: { searched: 1, putDown: 2, daysLived: 3 } }),
      life({ name: 'B', cause: 'thirst', stats: { searched: 0, putDown: 1, daysLived: 10 } }),
      life({ name: 'C', cause: 'bitten', stats: { searched: 4, putDown: 0, daysLived: 4 } }),
    ];
    showChronicle(body as unknown as HTMLElement, { lives, onClose: () => {} });
    expect(totalOf('Lives led')).toBe('3');
    expect(totalOf('Days lived in total')).toBe('17');
    expect(totalOf('Longest life')).toBe('10 days');
    expect(totalOf('Gnomes put down')).toBe('3');
    expect(totalOf('Most common end')).toBe('Bitten');
  });

  it('says "No lives yet." when there are none', () => {
    showChronicle(body as unknown as HTMLElement, { lives: [], onClose: () => {} });
    expect(cards()).toHaveLength(0);
    expect(text(body)).toContain('No lives yet.');
    expect(totalOf('Lives led')).toBe('0');
  });

  it('shows the born day, rank, folk, how it began and at most six notes', () => {
    const notes = ['one', 'two', 'three', 'four', 'five', 'six', 'seven'];
    const lives = [life({ name: 'Pip', bornTick: 1440 * 2 + 5, rank: 2, folk: 3, spawn: 'kiln', notes })];
    showChronicle(body as unknown as HTMLElement, { lives, onClose: () => {} });
    const card = cards()[0];
    const t = text(card);
    expect(t).toContain('Born Day 3');
    expect(t).toContain('Began: Kiln');
    expect(t).toContain('Rank: Officer');
    expect(t).toContain('Folk: 3');
    expect(t).toContain('six');
    expect(t).not.toContain('seven');
  });

  it('Close calls onClose once and removes the element', () => {
    const onClose = vi.fn();
    showChronicle(body as unknown as HTMLElement, { lives: [], onClose });
    const close = all(body).find((n) => n.tagName === 'BUTTON' && n.textContent === 'Close')!;
    close.click();
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(FAKE_DOCUMENT.getElementById('gz3-chronicle')).toBeNull();
  });

  it('Escape also closes it', () => {
    const onClose = vi.fn();
    showChronicle(body as unknown as HTMLElement, { lives: [], onClose });
    pressKey('Escape');
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(FAKE_DOCUMENT.getElementById('gz3-chronicle')).toBeNull();
    pressKey('Escape');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('dispose removes the element without calling onClose', () => {
    const onClose = vi.fn();
    const screen = showChronicle(body as unknown as HTMLElement, { lives: [], onClose });
    expect(FAKE_DOCUMENT.getElementById('gz3-chronicle')).not.toBeNull();
    screen.dispose();
    expect(FAKE_DOCUMENT.getElementById('gz3-chronicle')).toBeNull();
    expect(onClose).not.toHaveBeenCalled();
    expect(docListeners.keydown ?? []).toHaveLength(0);
  });
});
