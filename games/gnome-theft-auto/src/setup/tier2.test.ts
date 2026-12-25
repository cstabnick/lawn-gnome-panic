// W4-10e: the 23 tier-2 scenes use a derived setup place unless the scene carries its own `setup` block. Every one must
// end up with a place that names a region or district of the game, and the overrides must win over the derived place.
// Audit table: docs/roadmaps/gta-world-fill/wave4/w4-10e-tier2/places.md
import { describe, expect, it } from 'vitest';
import { SCENES } from '../cutscene/scenes';
import { BIOME_NAMES, biomeAt } from '../config';
import { DISTRICT_NAMES, districtAt } from '../worldBuild/districts';
import { regionCardText } from '../hud';
import { buildSetupScript } from './prelude';
import { setupLinesFor } from './rule';

const TIER2 = [
  'm29-the-kicked-board-intro', 'm52-the-test-cut-intro', 'first-contract-intro', 'tablet-intro', 'mowers-keepers-intro',
  'countess-relents-intro', 'even-cut-p1-intro', 'm17-the-dew-buyer-intro', 'm44-the-bathtub-queen-intro',
  'm47-hedgeworth-links-intro', 'sweepers-wages-intro', 'sprinkler-intro', 'm34-forty-seven-wrenches-intro',
  'm43-saltbucket-boardwalk-intro', 'm52-the-test-cut-p1-intro', 'm52-the-test-cut-p3-intro', 'all-hats-p1-intro',
  'even-cut-p2-intro', 'dew-run-intro', 'm66-porcelain-hearts-intro', 'even-cut-intro', 'm26-the-knot-hole-intro',
  'm38-pail-pond-intro',
];
/** Scenes whose derived place is wrong and carry an explicit `setup.place` (see places.md). */
const OVERRIDDEN = ['first-contract-intro', 'm44-the-bathtub-queen-intro', 'even-cut-p1-intro', 'even-cut-p2-intro', 'even-cut-intro'];

const KNOWN = [...Object.values(BIOME_NAMES), ...Object.values(DISTRICT_NAMES)];
const placeAt = (x: number, z: number): string => {
  const d = districtAt(x, z);
  return regionCardText(BIOME_NAMES[biomeAt(x, z)], d ? DISTRICT_NAMES[d] : null);
};
const sceneById = (id: string) => Object.values(SCENES).find((s) => s.id === id);

/** The first text the setup would show for the scene: the authored place, or the derived "place. who" line. */
function firstLine(id: string): string {
  const script = sceneById(id)!;
  const built = buildSetupScript({ script }, setupLinesFor('place-and-speaker', 2), placeAt);
  const cap = built?.steps.find((s) => s.do === 'caption' && s.text);
  return cap && cap.do === 'caption' && cap.text ? cap.text : '';
}

describe('tier-2 setup places', () => {
  it('lists 23 distinct scenes that exist', () => {
    expect(new Set(TIER2).size).toBe(23);
    for (const id of TIER2) expect(sceneById(id), id).toBeTruthy();
  });

  for (const id of TIER2) {
    it(`${id} has a non-empty place that names a known region or district`, () => {
      const scene = sceneById(id)!;
      const line = scene.setup ? scene.setup.place : firstLine(id);
      expect(line.length, 'place').toBeGreaterThan(0);
      expect(KNOWN.some((k) => line.includes(k)), `"${line}" names one of the known places`).toBe(true);
    });
  }

  for (const id of OVERRIDDEN) {
    it(`${id} uses its explicit place override`, () => {
      const scene = sceneById(id)!;
      expect(scene.setup, 'setup block').toBeTruthy();
      expect(scene.setup!.place.length).toBeGreaterThan(0);
      expect(KNOWN.some((k) => scene.setup!.place.startsWith(k))).toBe(true);
      expect(firstLine(id)).toBe(scene.setup!.place);
    });
  }

  it('does not override a scene whose derived place is right', () => {
    for (const id of TIER2) if (!OVERRIDDEN.includes(id)) expect(sceneById(id)!.setup, id).toBeUndefined();
  });
});
