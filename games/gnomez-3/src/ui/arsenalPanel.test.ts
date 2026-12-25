import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createArsenalPanel } from './arsenalPanel';
import type { Arsenal } from '../game/arsenal';
import { craftAttachment, equip, unfit } from '../game/arsenal';
import { ATTACHMENTS, WEAPONS } from '../combat/catalog';

// The arsenal module is replaced by mocks: the panel only calls its exports, their logic is tested elsewhere.
vi.mock('../game/arsenal', () => ({
  equip: vi.fn(() => true),
  craftWeapon: vi.fn(() => null),
  craftAttachment: vi.fn(() => null),
  fit: vi.fn(() => null),
  unfit: vi.fn(() => true),
}));

// Icons need a canvas; a plain span stands in for them.
vi.mock('@lawn/prefabs', () => ({
  prefabIconElement: (_id: string | undefined, fallback: string) => {
    const span = (globalThis as any).document.createElement('span');
    span.textContent = fallback;
    return span;
  },
}));

// Minimal DOM stand-in (the repo has no jsdom): just enough for the arsenal panel.
type Listener = (e: any) => void;
class FakeEl {
  tagName: string;
  id = '';
  className = '';
  type = '';
  textContent = '';
  title = '';
  disabled = false;
  style: Record<string, string> = {};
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
  replaceChildren(...nodes: FakeEl[]): void {
    for (const c of this.children) c.parent = null;
    this.children = [];
    this.append(...nodes);
  }
  remove(): void {
    if (!this.parent) return;
    this.parent.children = this.parent.children.filter((c) => c !== this);
    this.parent = null;
  }
  addEventListener(t: string, fn: Listener): void { (this.listeners[t] ??= []).push(fn); }
  removeEventListener(t: string, fn: Listener): void {
    this.listeners[t] = (this.listeners[t] ?? []).filter((f) => f !== fn);
  }
  click(): void {
    if (this.disabled) return;
    for (const fn of [...(this.listeners.click ?? [])]) fn({ target: this, type: 'click' });
  }
  get classNameList(): string[] { return [...this.classes]; }
  hasClass(c: string): boolean { return this.classes.has(c) || this.className.split(' ').includes(c); }
}

const windowListeners: Record<string, Listener[]> = {};
const fakeWindow = {
  addEventListener(t: string, fn: Listener) { (windowListeners[t] ??= []).push(fn); },
  removeEventListener(t: string, fn: Listener) { windowListeners[t] = (windowListeners[t] ?? []).filter((f) => f !== fn); },
};
function keydown(init: { code?: string; key?: string }): void {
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
function byClass(root: FakeEl, cls: string): FakeEl | undefined {
  return find(root, (e) => e.hasClass(cls));
}
function byLabel(root: FakeEl, label: string): FakeEl | undefined {
  return find(root, (e) => e.attrs['aria-label'] === label);
}

function arsenal(): Arsenal {
  return { owned: ['fist', 'trowel', 'mallet'], equipped: 'trowel', fitted: { trowel: ['grip-tape'] }, spare: ['nail-studs'] };
}

let ui: FakeEl;
let a: Arsenal;
beforeEach(() => {
  ui = new FakeEl('div');
  a = arsenal();
  (globalThis as any).window = fakeWindow;
  (globalThis as any).HTMLElement = class {};
  (globalThis as any).document = { createElement: (t: string) => new FakeEl(t) };
  for (const k of Object.keys(windowListeners)) delete windowListeners[k];
  vi.mocked(equip).mockClear();
  vi.mocked(craftAttachment).mockClear();
  vi.mocked(unfit).mockClear();
});
afterEach(() => {
  delete (globalThis as any).window;
  delete (globalThis as any).document;
  delete (globalThis as any).HTMLElement;
});

function mount(extra: Partial<Parameters<typeof createArsenalPanel>[1]> = {}) {
  const onChange = vi.fn();
  const onOpenChange = vi.fn();
  const pay = vi.fn(extra.pay ?? (() => true));
  const panel = createArsenalPanel(ui as unknown as HTMLElement, {
    get: () => a,
    onChange,
    have: () => ({ mats: 10, gear: 10 }),
    onOpenChange,
    ...extra,
    pay,
  });
  const root = ui.children.find((c) => c.id === 'gz3-arsenal') as FakeEl;
  const button = byClass(root, 'gz3-ars-btn') as FakeEl;
  const panelEl = byClass(root, 'gz3-ars-panel') as FakeEl;
  return { panel, root, button, panelEl, onChange, onOpenChange, pay };
}

describe('createArsenalPanel', () => {
  it('the button toggles the panel', () => {
    const { panel, button, panelEl, onOpenChange } = mount();
    expect(panelEl.hasClass('gz3-open')).toBe(false);
    button.click();
    expect(panelEl.hasClass('gz3-open')).toBe(true);
    expect(panel.isOpen()).toBe(true);
    button.click();
    expect(panelEl.hasClass('gz3-open')).toBe(false);
    expect(onOpenChange.mock.calls.map((c) => c[0])).toEqual([true, false]);
    panel.dispose();
  });

  it('Equip calls equip and onChange', () => {
    const { panel, button, root, onChange } = mount();
    button.click();
    byLabel(root, `Equip ${WEAPONS.mallet.name}`)!.click();
    expect(equip).toHaveBeenCalledWith(a, 'mallet');
    expect(onChange).toHaveBeenCalledTimes(1);
    panel.dispose();
  });

  it('Make with pay false shows the error toast and does not call onChange', () => {
    vi.mocked(craftAttachment).mockImplementation((_a, _id, pay) => (pay({ mats: 1 }) ? null : 'Not enough scrap'));
    const { panel, button, root, onChange, pay } = mount({ pay: vi.fn(() => false) });
    button.click();
    byLabel(root, `Make ${ATTACHMENTS['iron-weight'].name}`)!.click();
    expect(pay).toHaveBeenCalled();
    const msg = byClass(root, 'gz3-ars-msg') as FakeEl;
    expect(msg.textContent).toBe('Not enough scrap');
    expect(msg.hasClass('gz3-show')).toBe(true);
    expect(onChange).not.toHaveBeenCalled();
    panel.dispose();
  });

  it('Q toggles the panel', () => {
    const { panel, root, panelEl } = mount();
    keydown({ code: 'KeyQ', key: 'q' });
    expect(panelEl.hasClass('gz3-open')).toBe(true);
    keydown({ code: 'KeyQ', key: 'q' });
    expect(panelEl.hasClass('gz3-open')).toBe(false);
    expect(root.id).toBe('gz3-arsenal');
    panel.dispose();
  });

  it('Q does nothing while the button is hidden', () => {
    const { panel, panelEl } = mount();
    panel.setButtonVisible(false);
    keydown({ code: 'KeyQ', key: 'q' });
    expect(panelEl.hasClass('gz3-open')).toBe(false);
    panel.dispose();
  });

  it('Escape closes an open panel', () => {
    const { panel, button, panelEl } = mount();
    button.click();
    keydown({ code: 'Escape', key: 'Escape' });
    expect(panelEl.hasClass('gz3-open')).toBe(false);
    panel.dispose();
  });

  it('dispose removes #gz3-arsenal and its key listener', () => {
    const { panel } = mount();
    panel.dispose();
    expect(ui.children.some((c) => c.id === 'gz3-arsenal')).toBe(false);
    expect(windowListeners.keydown ?? []).toHaveLength(0);
  });

  it('unfit calls unfit with the equipped weapon', () => {
    const { panel, button, root } = mount();
    button.click();
    byLabel(root, `Remove ${ATTACHMENTS['grip-tape'].name}`)!.click();
    expect(unfit).toHaveBeenCalledWith(a, 'trowel', 'grip-tape');
    panel.dispose();
  });
});
