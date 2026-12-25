import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createNoteReader } from './noteReader';

// Minimal DOM stand-in (the repo has no jsdom): just enough for the note reader.
type Listener = (e: any) => void;
class FakeEl {
  tagName: string;
  id = '';
  className = '';
  type = '';
  textContent = '';
  scrollTop = 0;
  style: Record<string, string> = {};
  children: FakeEl[] = [];
  parent: FakeEl | null = null;
  attrs: Record<string, string> = {};
  listeners: Record<string, Listener[]> = {};
  private classes = new Set<string>();
  classList = {
    add: (c: string) => { this.classes.add(c); },
    remove: (c: string) => { this.classes.delete(c); },
    toggle: (c: string, on?: boolean) => {
      const want = on ?? !this.classes.has(c);
      if (want) this.classes.add(c); else this.classes.delete(c);
      return want;
    },
    contains: (c: string) => this.classes.has(c),
  };
  constructor(tag: string) { this.tagName = tag.toUpperCase(); }
  setAttribute(k: string, v: string): void { this.attrs[k] = v; }
  append(...nodes: FakeEl[]): void { for (const n of nodes) { n.parent = this; this.children.push(n); } }
  remove(): void {
    if (!this.parent) return;
    this.parent.children = this.parent.children.filter((c) => c !== this);
    this.parent = null;
  }
  addEventListener(t: string, fn: Listener): void { (this.listeners[t] ??= []).push(fn); }
  removeEventListener(t: string, fn: Listener): void {
    this.listeners[t] = (this.listeners[t] ?? []).filter((f) => f !== fn);
  }
  click(target: FakeEl = this): void { for (const fn of [...(this.listeners.click ?? [])]) fn({ target, type: 'click' }); }
  get open(): boolean { return this.classes.has('gz3-n-open'); }
}

const windowListeners: Record<string, Listener[]> = {};
const fakeWindow = {
  addEventListener(t: string, fn: Listener) { (windowListeners[t] ??= []).push(fn); },
  removeEventListener(t: string, fn: Listener) { windowListeners[t] = (windowListeners[t] ?? []).filter((f) => f !== fn); },
};
function keydown(init: { code?: string; key?: string }): void {
  const e = { code: '', key: '', preventDefault() {}, ...init };
  for (const fn of [...(windowListeners.keydown ?? [])]) fn(e);
}
function find(root: FakeEl, pred: (e: FakeEl) => boolean): FakeEl | undefined {
  for (const c of root.children) {
    if (pred(c)) return c;
    const hit = find(c, pred);
    if (hit) return hit;
  }
  return undefined;
}

let ui: FakeEl;
beforeEach(() => {
  ui = new FakeEl('div');
  (globalThis as any).window = fakeWindow;
  (globalThis as any).document = { createElement: (t: string) => new FakeEl(t) };
  for (const k of Object.keys(windowListeners)) delete windowListeners[k];
});
afterEach(() => {
  vi.useRealTimers();
  delete (globalThis as any).window;
  delete (globalThis as any).document;
});

describe('createNoteReader', () => {
  it('starts closed; show opens it with the title and body text', () => {
    const reader = createNoteReader(ui as unknown as HTMLElement);
    const root = find(ui, (e) => e.id === 'gz3-note')!;
    expect(reader.isOpen()).toBe(false);
    expect(root.open).toBe(false);
    reader.show('Gate code', 'Line one\nLine two');
    expect(reader.isOpen()).toBe(true);
    expect(root.open).toBe(true);
    expect(find(root, (e) => e.className === 'gz3-n-title')!.textContent).toBe('Gate code');
    expect(find(root, (e) => e.className === 'gz3-n-body')!.textContent).toBe('Line one\nLine two');
    reader.dispose();
  });

  it('hide closes it; show after hide reopens with new text', () => {
    const reader = createNoteReader(ui as unknown as HTMLElement);
    reader.show('A', 'first');
    reader.hide();
    expect(reader.isOpen()).toBe(false);
    reader.show('B', 'second');
    expect(reader.isOpen()).toBe(true);
    const root = find(ui, (e) => e.id === 'gz3-note')!;
    expect(find(root, (e) => e.className === 'gz3-n-body')!.textContent).toBe('second');
    reader.dispose();
  });

  it('Escape and E close an open note, and do nothing while closed', () => {
    const reader = createNoteReader(ui as unknown as HTMLElement);
    reader.show('A', 'x');
    keydown({ key: 'Escape', code: 'Escape' });
    expect(reader.isOpen()).toBe(false);
    reader.show('A', 'x');
    keydown({ key: 'e', code: 'KeyE' });
    expect(reader.isOpen()).toBe(false);
    keydown({ key: 'Escape', code: 'Escape' });
    expect(reader.isOpen()).toBe(false);
    reader.dispose();
  });

  it('the Close button and a backdrop tap close it; a tap inside the paper does not', () => {
    const reader = createNoteReader(ui as unknown as HTMLElement);
    const root = find(ui, (e) => e.id === 'gz3-note')!;
    const paper = find(root, (e) => e.className === 'gz3-n-paper')!;
    const close = find(root, (e) => e.className === 'gz3-n-close')!;
    expect(close.textContent).toBe('Close');
    reader.show('A', 'x');
    root.click(paper);
    expect(reader.isOpen()).toBe(true);
    root.click(root);
    expect(reader.isOpen()).toBe(false);
    reader.show('A', 'x');
    close.click();
    expect(reader.isOpen()).toBe(false);
    reader.dispose();
  });

  it('dispose removes the container and key listener', () => {
    const reader = createNoteReader(ui as unknown as HTMLElement);
    reader.show('A', 'x');
    reader.dispose();
    expect(ui.children.length).toBe(0);
    expect(reader.isOpen()).toBe(false);
    expect((windowListeners.keydown ?? []).length).toBe(0);
  });
});
