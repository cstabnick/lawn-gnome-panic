// jsdom is not installed in this repo, so the test runs on a tiny fake DOM (just what votePanel touches).
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createVotePanel } from './votePanel';

class El {
  id = '';
  tag: string;
  style: Record<string, string> = { cssText: '', display: '' };
  children: El[] = [];
  parent: El | null = null;
  private own = '';
  private handlers: (() => void)[] = [];
  constructor(tag: string) { this.tag = tag; }
  get textContent(): string { return this.own + this.children.map((c) => c.textContent).join(''); }
  set textContent(v: string) { this.own = v; this.children = []; }
  append(...kids: El[]): void { for (const k of kids) { k.parent = this; this.children.push(k); } }
  remove(): void { if (this.parent) this.parent.children = this.parent.children.filter((c) => c !== this); this.parent = null; }
  addEventListener(_t: string, fn: () => void): void { this.handlers.push(fn); }
  click(): void { for (const h of this.handlers) h(); }
  all(): El[] { return this.children.flatMap((c) => [c, ...c.all()]); }
  querySelector(sel: string): El | null { return this.all().find((e) => `#${e.id}` === sel) ?? null; }
  querySelectorAll(sel: string): El[] { return this.all().filter((e) => e.tag === sel); }
}

afterEach(() => vi.unstubAllGlobals());
const mk = (): { ui: HTMLElement; root: El } => {
  vi.stubGlobal('document', { createElement: (t: string) => new El(t) });
  const root = new El('div');
  return { ui: root as unknown as HTMLElement, root };
};

describe('votePanel', () => {
  it('shows the proposal, calls onVote once, then waits; hides when the proposal goes', () => {
    const { ui, root } = mk();
    const onVote = vi.fn();
    const p = createVotePanel(ui, { onVote });
    const card = root.querySelector('#gz3-votepanel')!;
    expect(card.style.display).toBe('none');
    p.update({ topic: 'warp:5', label: 'Skip time?', yes: 1, no: 0, of: 2 }, 1);
    expect(card.style.display).toBe('block');
    expect(card.textContent).toContain('Skip time?');
    const [agree, decline] = card.querySelectorAll('button');
    agree.click();
    expect(onVote).toHaveBeenCalledWith('warp:5', true);
    expect(card.textContent).toContain('Waiting for the others...');
    agree.click();
    expect(onVote).toHaveBeenCalledTimes(1);
    p.update(null, 1);
    expect(card.style.display).toBe('none');
    p.update({ topic: 'warp:15', label: 'More?', yes: 0, no: 0, of: 2 }, 1);
    decline.click();
    expect(onVote).toHaveBeenLastCalledWith('warp:15', false);
  });

  it('shows the time banner for warp above 1 and hides it at 1', () => {
    const { ui, root } = mk();
    const p = createVotePanel(ui, { onVote() {} });
    const banner = root.querySelector('#gz3-warpbanner')!;
    p.update(null, 15);
    expect(banner.style.display).toBe('block');
    expect(banner.textContent).toBe('Time is passing (x15)');
    p.update(null, 1);
    expect(banner.style.display).toBe('none');
    p.dispose();
    expect(root.children.length).toBe(0);
  });
});
