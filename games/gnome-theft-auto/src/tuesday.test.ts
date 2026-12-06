/// <reference types="vite/client" />
// D25 (R2-FX09): "Tuesday" is a planted gag, not a tic. Every source file that says it is listed here, with why it stays.
// Planted uses are unlimited; the "budget" uses are the one-per-place extras, at most three per region.
import { describe, expect, it } from 'vitest';

/** Every non-test source file as text, keyed by its path under src/ (vite inlines them; no node types needed). */
const RAW = import.meta.glob(['./**/*.ts', '!./**/*.test.ts'], { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const SOURCES = new Map(Object.entries(RAW).map(([k, v]) => [k.replace(/^\.\//, ''), v]));

type Use = { count: number; kind: 'planted' | 'budget'; why: string };
const ALLOW: Record<string, Use> = {
  // The Flock: R-235 (6) "no sitting on Tuesdays".
  'societies/config.ts': { count: 1, kind: 'planted', why: 'the Flock bench' },
  'societies/flock/build.ts': { count: 2, kind: 'planted', why: 'the Flock bench and stool' },
  'societies/flock/life.ts': { count: 7, kind: 'planted', why: 'the Flock rule' },
  'societies/flock/sermon.ts': { count: 2, kind: 'planted', why: 'the Flock rule' },
  'societies/flock/tent.ts': { count: 2, kind: 'planted', why: 'the Flock rules board' },
  'quests/societyQuests.ts': { count: 4, kind: 'planted', why: 'the Long Vigil is on a Tuesday' },
  // Cam's betrayal code is the story's Tuesday (#34, #35, #62) and the prologue's "Must be Tuesday".
  'cutscene/scenes/story/ch1.ts': { count: 1, kind: 'planted', why: 'the prologue: Must be Tuesday' },
  'cutscene/scenes/story/m34-forty-seven-wrenches.ts': { count: 1, kind: 'planted', why: "Cam's code" },
  'cutscene/scenes/story/m35-salvage-raid.ts': { count: 3, kind: 'planted', why: "Cam's code" },
  'cutscene/scenes/story/m62-cams-cell.ts': { count: 2, kind: 'planted', why: '"Sorry about the Tuesday."' },
  'quests/stages/story/s35-salvage-raid.ts': { count: 1, kind: 'planted', why: "Cam's code" },
  'quests/story/35-salvage-raid.ts': { count: 2, kind: 'planted', why: "Cam's code" },
  // Pardonlin's folly (built on Tuesday, ruined on Wednesday) and Teacup Quays' chemist ladder are planted.
  'pardonlin/districts/gardens.ts': { count: 2, kind: 'planted', why: 'the folly' },
  'pardonlin/talk/gardens.ts': { count: 1, kind: 'planted', why: 'the folly' },
  'pardonlin/talk/teacupQuays.ts': { count: 12, kind: 'planted', why: 'the chemist ladder: ask about Tuesday' },
  // The budget: one per place, about three per region.
  'pardonlin/interiors.ts': { count: 2, kind: 'budget', why: 'Cafe Pardon regulars' },
  'pardonlin/talk/leftBank.ts': { count: 1, kind: 'budget', why: 'the noisy studio' },
  'coast/life.ts': { count: 1, kind: 'budget', why: 'the swabbed deck' },
  'eurokit/signs.ts': { count: 1, kind: 'budget', why: 'the strike sign' },
  'living/roadside.ts': { count: 2, kind: 'budget', why: 'the bus sign' },
  'radio/content.ts': { count: 1, kind: 'budget', why: 'Sorrel on pond mud' },
  'workplaces/mechanic/briefs.ts': { count: 1, kind: 'budget', why: 'the disco brief' },
};

describe('the Tuesday gag (D25)', () => {
  const counts = new Map<string, number>();
  for (const [f, text] of SOURCES) {
    const n = (text.match(/Tuesday/g) ?? []).length;
    if (n) counts.set(f, n);
  }

  it('appears only where the allow-list says, no more often than listed', () => {
    const got = Object.fromEntries([...counts].sort());
    const want = Object.fromEntries(Object.entries(ALLOW).map(([k, v]) => [k, v.count]).sort());
    expect(got).toEqual(want);
  });

  it('keeps the budget uses to three per region', () => {
    const perRegion = new Map<string, number>();
    for (const [f, u] of Object.entries(ALLOW)) {
      if (u.kind !== 'budget') continue;
      const region = f.split('/')[0];
      perRegion.set(region, (perRegion.get(region) ?? 0) + u.count);
    }
    for (const [region, n] of perRegion) expect(n, region).toBeLessThanOrEqual(3);
  });
});
