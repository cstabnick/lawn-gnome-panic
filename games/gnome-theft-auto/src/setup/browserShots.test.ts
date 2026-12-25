// Browser check follow-up: a tier-1 setup shot that frames a named actor must find that actor in the setup script.
import { describe, expect, it } from 'vitest';
import { SCENES } from '../cutscene/scenes';
import { buildSetupScript, shotActorIds } from './prelude';
import { setupLinesFor } from './rule';

const withSetup = Object.values(SCENES).filter((s) => s.setup);

describe('setup scripts carry the actors their shot names', () => {
  it('finds the tier-1 scenes', () => expect(withSetup.length).toBeGreaterThanOrEqual(15));
  for (const scene of withSetup) {
    it(scene.id, () => {
      const lines = setupLinesFor('place-and-speaker', 1, { hasLeftOffLine: false });
      const built = buildSetupScript({ script: scene, tier: 1 }, lines, () => 'Place');
      expect(built, 'setup script').toBeTruthy();
      const have = new Set((built!.actors ?? []).map((a) => a.id));
      for (const id of shotActorIds(scene.setup!.shot)) {
        expect(have.has(id), `actor ${id}`).toBe(true);
      }
    });
  }
});
