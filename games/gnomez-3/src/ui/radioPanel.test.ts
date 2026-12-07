import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RADIO_CAPTION_MS, createRadioPanel, nextRadioStation, radioCaption } from './radioPanel';

// Minimal DOM stand-in (the repo has no jsdom): just enough for the radio panel.
type Listener = (e: any) => void;
class FakeEl {
  tagName: string;
  id = '';
  className = '';
  type = '';
  textContent = '';
  style: Record<string, string> & { cssText?: string } = {};
  children: FakeEl[] = [];
  parent: FakeEl | null = null;
  attrs: Record<string, string> = {};
  listeners: Record<string, Listener[]> = {};
  isContentEditable = false;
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
  getAttribute(k: string): string | null { return this.attrs[k] ?? null; }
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
  click(): void { for (const fn of [...(this.listeners.click ?? [])]) fn({ target: this, type: 'click' }); }
  get classNameList(): string[] { return [...this.classes]; }
}

const windowListeners: Record<string, Listener[]> = {};
const fakeWindow = {
  addEventListener(t: string, fn: Listener) { (windowListeners[t] ??= []).push(fn); },
  removeEventListener(t: string, fn: Listener) { windowListeners[t] = (windowListeners[t] ?? []).filter((f) => f !== fn); },
};
function keydown(init: { code?: string; key?: string; target?: FakeEl; ctrlKey?: boolean }): void {
  const e = { code: '', key: '', ctrlKey: false, metaKey: false, altKey: false, target: null, preventDefault() {}, ...init };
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

const STATIONS = [
  { id: 0, name: 'Off', tagline: 'Silence.' },
  { id: 1, name: 'Fence Watch Wireless', tagline: 'Gate reports' },
  { id: 2, name: 'Sourgrass Sessions', tagline: 'Slow tunes' },
  { id: 3, name: 'The Mast, Live', tagline: 'Pirate chatter' },
];

let ui: FakeEl;
beforeEach(() => {
  vi.useFakeTimers();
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

describe('radio pure helpers', () => {
  it('nextRadioStation walks off -> 1 -> 2 -> 3 -> off', () => {
    const ids = [0, 1, 2, 3];
    expect(nextRadioStation(0, ids)).toBe(1);
    expect(nextRadioStation(1, ids)).toBe(2);
    expect(nextRadioStation(2, ids)).toBe(3);
    expect(nextRadioStation(3, ids)).toBe(0);
  });

  it('nextRadioStation on an unknown id starts from off', () => {
    expect(nextRadioStation(99, [0, 1, 2])).toBe(0);
  });

  it('radioCaption shows name and tagline, or "Radio off"', () => {
    expect(radioCaption(0, STATIONS)).toBe('Radio off');
    expect(radioCaption(2, STATIONS)).toBe('Sourgrass Sessions: Slow tunes');
  });
});

describe('createRadioPanel', () => {
  it('starts off and cycles through every station back to off, calling setRadio each step', () => {
    const setRadio = vi.fn();
    const panel = createRadioPanel(ui as unknown as HTMLElement, { setRadio, stations: STATIONS });
    expect(panel.current()).toBe(0);
    panel.cycle();
    expect(panel.current()).toBe(1);
    panel.cycle();
    panel.cycle();
    panel.cycle();
    expect(panel.current()).toBe(0);
    expect(setRadio.mock.calls.map((c) => c[0])).toEqual([1, 2, 3, 0]);
    panel.dispose();
  });

  it('a tap on the button cycles the station', () => {
    const setRadio = vi.fn();
    const panel = createRadioPanel(ui as unknown as HTMLElement, { setRadio, stations: STATIONS });
    const btn = find(ui, (e) => e.tagName === 'BUTTON')!;
    btn.click();
    expect(setRadio).toHaveBeenLastCalledWith(1);
    expect(panel.current()).toBe(1);
    panel.dispose();
  });

  it('the R key cycles, but is ignored while typing in an input', () => {
    const setRadio = vi.fn();
    const panel = createRadioPanel(ui as unknown as HTMLElement, { setRadio, stations: STATIONS });
    keydown({ code: 'KeyR', key: 'r' });
    expect(setRadio).toHaveBeenLastCalledWith(1);
    const field = new FakeEl('input');
    keydown({ code: 'KeyR', key: 'r', target: field });
    expect(setRadio).toHaveBeenCalledTimes(1);
    expect(panel.current()).toBe(1);
    panel.dispose();
  });

  it('caption shows the station after a change and hides after 4 seconds', () => {
    const panel = createRadioPanel(ui as unknown as HTMLElement, { setRadio: vi.fn(), stations: STATIONS });
    const cap = find(ui, (e) => e.className === 'gz3-r-cap')!;
    expect(cap.style.display).not.toBe('block');
    panel.cycle();
    expect(cap.textContent).toBe('Fence Watch Wireless: Gate reports');
    expect(cap.style.display).toBe('block');
    vi.advanceTimersByTime(RADIO_CAPTION_MS - 1);
    expect(cap.style.display).toBe('block');
    vi.advanceTimersByTime(1);
    expect(cap.style.display).toBe('none');
    panel.cycle();
    panel.cycle();
    panel.cycle();
    expect(cap.textContent).toBe('Radio off');
    panel.dispose();
  });

  it('dispose removes the container and the key listener', () => {
    const setRadio = vi.fn();
    const panel = createRadioPanel(ui as unknown as HTMLElement, { setRadio, stations: STATIONS });
    panel.dispose();
    expect(ui.children.length).toBe(0);
    keydown({ code: 'KeyR', key: 'r' });
    expect(setRadio).not.toHaveBeenCalled();
  });
});
