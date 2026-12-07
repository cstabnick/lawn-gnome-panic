import { describe, expect, it } from 'vitest';
import { SITE_PACKS } from '../packs';
import { SITE_SCRIPTS } from './index';
import type { Area, Trigger } from '../scriptTypes';

const ITEMS = ['food', 'water', 'meds', 'serum', 'sourgrass', 'torch', 'candle', 'brazier', 'black-dew', 'mats', 'gear'];

function areaOf(t: Trigger): Area | undefined {
  return 'area' in t ? t.area : undefined;
}

describe('site scripts data', () => {
  for (const pack of SITE_PACKS) {
    describe(pack.id, () => {
      const s = SITE_SCRIPTS[pack.script];
      it('exists and is sized', () => {
        expect(s).toBeTruthy();
        expect(s.id).toBe(pack.script);
        expect(s.beats.length).toBeGreaterThanOrEqual(3);
        expect(s.beats.length).toBeLessThanOrEqual(8);
        expect(new Set(s.beats.map((b) => b.id)).size).toBe(s.beats.length);
      });
      it('areas fit the footprint', () => {
        const { w, h } = pack.rules.footprint;
        for (const b of s.beats) for (const t of b.when) {
          const a = areaOf(t);
          if (a) {
            expect(Math.abs(a.dx)).toBeLessThanOrEqual(w / 2);
            expect(Math.abs(a.dy)).toBeLessThanOrEqual(h / 2);
          }
        }
      });
      it('flags, items and text are valid', () => {
        const set = new Set<string>();
        for (const b of s.beats) for (const e of b.then) if (e.do === 'flag') set.add(e.key);
        for (const b of s.beats) {
          for (const t of b.when) {
            if (t.kind === 'flag') expect(set.has(t.key)).toBe(true);
            if (t.kind === 'use' && t.item) expect(ITEMS).toContain(t.item);
          }
          for (const e of b.then) {
            if (e.do === 'give' || e.do === 'take') expect(ITEMS).toContain(e.item);
            if (e.do === 'say') expect(e.text.length).toBeLessThanOrEqual(160);
            if (e.do === 'note') expect(e.body.length).toBeLessThanOrEqual(400);
          }
        }
      });
    });
  }
});
