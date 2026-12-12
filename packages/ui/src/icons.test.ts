import { describe, expect, it } from 'vitest';
import { ICON_NAMES, iconSvg } from './icons';

describe('icons', () => {
  it('every icon is one-weight stroke art on a 24 grid, decorative, no fill', () => {
    expect(ICON_NAMES.length).toBeGreaterThan(10);
    for (const n of ICON_NAMES) {
      const s = iconSvg(n, 18);
      expect(s).toContain('viewBox="0 0 24 24"');
      expect(s).toContain('stroke-width="2"');
      expect(s).toContain('fill="none"');
      expect(s).toContain('aria-hidden="true"');
      expect(s).toContain('width="18"');
      expect(s).not.toMatch(/fill="#|style=/);
    }
  });
  it('names are unique', () => {
    expect(new Set(ICON_NAMES).size).toBe(ICON_NAMES.length);
  });
});
