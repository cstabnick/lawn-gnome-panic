import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createWatchBar, type WatchBarInfo } from './watchBar';

type Listener = (e: unknown) => void;
class FakeEl {
  tagName: string;
  id = '';
  className = '';
  type = '';
  title = '';
  textContent = '';
  disabled = false;
  style: Record<string, string> = {};
  children: FakeEl[] = [];
  parent: FakeEl | null = null;
  listeners: Record<string, Listener[]> = {};
  private classes = new Set<string>();
  classList = {
    toggle: (c: string, on?: boolean) => { if (on ?? !this.classes.has(c)) this.classes.add(c); else this.classes.delete(c); },
    contains: (c: string) => this.classes.has(c),
  };
  constructor(tag: string) { this.tagName = tag.toUpperCase(); }
  append(...n: FakeEl[]): void { for (const c of n) { c.parent = this; this.children.push(c); } }
  appendChild(c: FakeEl): FakeEl { this.append(c); return c; }
  remove(): void { if (this.parent) { this.parent.children = this.parent.children.filter((c) => c !== this); this.parent = null; } }
  addEventListener(t: string, fn: Listener): void { (this.listeners[t] ??= []).push(fn); }
  click(): void { if (!this.disabled) for (const fn of this.listeners.click ?? []) fn({}); }
}
function buttons(root: FakeEl): FakeEl[] {
  const out: FakeEl[] = [];
  for (const c of root.children) { if (c.tagName === 'BUTTON') out.push(c); out.push(...buttons(c)); }
  return out;
}
const byText = (root: FakeEl, t: string) => buttons(root).find((b) => b.textContent === t)!;
const info = (o: Partial<WatchBarInfo> = {}): WatchBarInfo => ({ speed: 1, skipping: false, progress01: 0, day: 3, hour: 7, voteText: null, canJumpIn: true, ...o });

let ui: FakeEl;
beforeEach(() => {
  ui = new FakeEl('div');
  (globalThis as any).document = { createElement: (t: string) => new FakeEl(t), head: new FakeEl('head') };
});

function make(withChronicle = true) {
  const host = { setSpeed: vi.fn(), skip: vi.fn(), cancelSkip: vi.fn(), jumpIn: vi.fn(), ...(withChronicle ? { openChronicle: vi.fn() } : {}) };
  const bar = createWatchBar(ui as unknown as HTMLElement, host);
  return { host, bar, el: bar.element as unknown as FakeEl };
}

describe('watch bar', () => {
  it('mounts one container and buttons call the host', () => {
    const { host, bar, el } = make();
    expect(el.id).toBe('gz3-watchbar');
    expect(ui.children).toEqual([el]);
    bar.update(info());
    byText(el, '5x').click();
    byText(el, 'Skip 1 day').click();
    byText(el, 'Skip 7 days').click();
    byText(el, 'Skip 28 days').click();
    byText(el, 'Jump in').click();
    byText(el, 'Chronicle').click();
    byText(el, 'Pause').click();
    expect(host.setSpeed.mock.calls).toEqual([[5], [0]]);
    expect(host.skip.mock.calls).toEqual([[1], [7], [28]]);
    expect(host.jumpIn).toHaveBeenCalled();
    expect(host.openChronicle).toHaveBeenCalled();
  });

  it('shows state: clock, active speed, progress with cancel, vote, jump gate', () => {
    const { host, bar, el } = make();
    bar.update(info({ speed: 15, hour: 9.5 }));
    expect(el.children[0].textContent).toBe('Day 3, 09:00');
    expect(byText(el, '15x').classList.contains('active')).toBe(true);
    expect(byText(el, '1x').classList.contains('active')).toBe(false);
    bar.update(info({ speed: 0 }));
    byText(el, 'Play').click();
    expect(host.setSpeed).toHaveBeenLastCalledWith(15);
    bar.update(info({ skipping: true, progress01: 0.5, voteText: 'Waiting for 2 players', canJumpIn: false }));
    const prog = el.children.find((c) => c.className === 'wb-prog')!;
    expect(prog.style.display).toBe('flex');
    expect(prog.children[0].children[0].style.width).toBe('50%');
    byText(el, 'Cancel').click();
    expect(host.cancelSkip).toHaveBeenCalled();
    expect(byText(el, 'Jump in').disabled).toBe(true);
    expect(byText(el, 'Skip 1 day').disabled).toBe(true);
  });

  it('has no Chronicle button without the host callback, and dispose removes it', () => {
    const { bar, el } = make(false);
    expect(buttons(el).some((b) => b.textContent === 'Chronicle')).toBe(false);
    bar.dispose();
    expect(ui.children.length).toBe(0);
  });
});
