import { describe, expect, it } from 'vitest';
import { GLAZE_THEME, GLAZE_TARGETS, glazeSheetCss } from './glazeShopTheme';

// Pure CSS-string checks (no DOM). Rule blocks are found with a flat regex: @media wrappers are skipped
// because the inner rules are plain `selector{...}` blocks with no nested braces.

const CSS = glazeSheetCss();

function stripComments(css: string): string {
  return css.replace(/\/\*[\s\S]*?\*\//g, '');
}

interface Block {
  selectors: string[];
  body: string;
}

function ruleBlocks(css: string): Block[] {
  const out: Block[] = [];
  const re = /([^{}]+)\{([^{}]*)\}/g;
  const clean = stripComments(css);
  let m: RegExpExecArray | null;
  while ((m = re.exec(clean)) !== null) {
    const head = m[1].trim();
    if (head.startsWith('@')) continue;
    out.push({ selectors: head.split(',').map((s) => s.trim()).filter(Boolean), body: m[2] });
  }
  return out;
}

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function selectorMatches(selector: string, target: string): boolean {
  // The target may be the whole selector or the trailing compound of a scoped one ("#root .gz-btn").
  return new RegExp(`(^|[\\s>+~])${escapeRe(target)}(?![\\w-])`).test(selector);
}

function minHeightPx(body: string): number | null {
  const m = /min-height\s*:\s*(\d+(?:\.\d+)?)px/.exec(body);
  return m ? Number(m[1]) : null;
}

describe('glazeSheetCss', () => {
  it('builds a non-empty string', () => {
    expect(typeof CSS).toBe('string');
    expect(CSS.trim().length).toBeGreaterThan(0);
  });
});

describe('glaze touch targets', () => {
  it('has targets to check', () => {
    expect(GLAZE_TARGETS.length).toBeGreaterThan(0);
  });

  for (const target of GLAZE_TARGETS) {
    it(`${target} has a rule with min-height >= 44px (390x844 touch)`, () => {
      const blocks = ruleBlocks(CSS).filter((b) => b.selectors.some((s) => selectorMatches(s, target)));
      expect(blocks.length, `no rule for ${target}`).toBeGreaterThan(0);
      const heights = blocks.map((b) => minHeightPx(b.body)).filter((h): h is number => h !== null);
      expect(Math.max(0, ...heights), `${target} min-height`).toBeGreaterThanOrEqual(44);
    });
  }
});

describe('glaze theme and layout', () => {
  it('accent is a #rrggbb hex and appears in the CSS', () => {
    expect(GLAZE_THEME.accent).toMatch(/^#[0-9a-fA-F]{6}$/);
    expect(CSS.toLowerCase()).toContain(GLAZE_THEME.accent.toLowerCase());
  });

  it('has a landscape phone media block (max-height:500px)', () => {
    expect(CSS).toMatch(/@media\s*\(\s*max-height\s*:\s*500px\s*\)/);
  });

  it('scrolls vertically when content overflows', () => {
    expect(CSS).toMatch(/overflow-y\s*:\s*auto/);
  });

  it('pads for the bottom safe-area inset', () => {
    expect(CSS).toMatch(/env\(\s*safe-area-inset-bottom/);
  });
});
