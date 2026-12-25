// W4-10d: the 15 tier-1 scenes carry a hand-written setup (place, establishing shot, who-card line).
import { describe, expect, it } from 'vitest';
import { SCENES } from '../cutscene/scenes';

/** Scene id -> [id of the first speaker in the scene, a name the card must carry]. */
const TIER1: Record<string, [string, string]> = {
  'm40-the-capwood-run-intro': ['lulu', 'Lugnut Lulu'],
  'cams-cell-intro': ['cam', 'Turncoat Cam'],
  'm67-emergency-assessment-intro': ['hedda', 'Hedda Galley'],
  'm69-the-combine-wakes-intro': ['ernie', 'Ash-Shovel Ernie'],
  'four-taps-intro': ['lou', 'Big Lou'],
  'm51-the-flock-stands-intro': ['saxifrage', 'Mother Saxifrage'],
  'm30-cams-big-night-intro': ['cam', 'Turncoat Cam'],
  'm68-lights-out-intro': ['hyssop', 'Hyssop Doormat'],
  'm28-sibling-rivalry-intro': ['juniper', 'Juniper Vance'],
  'm33-the-bench-lock-intro': ['tansy', 'Tansy Clayfoot'],
  'tundra-intro': ['loam', 'Father Loam'],
  'm50-trellisdown-tasting-intro': ['juniper', 'Juniper Vance'],
  'm31-granny-cracks-intro': ['bramble', 'Farmer Bramble'],
  'dress-rehearsal-intro': ['chard', 'Chard Levelright'],
  'm48-the-groundskeepers-secret-intro': ['thrift', 'Thrift Hosepipe'],
};

function firstSpeaker(steps: readonly { do: string; who?: string }[]): string | undefined {
  return steps.find((s) => s.do === 'say')?.who;
}

describe('tier-1 setups', () => {
  it('lists 15 scenes', () => expect(Object.keys(TIER1)).toHaveLength(15));
  for (const [id, [speaker, name]] of Object.entries(TIER1)) {
    it(id, () => {
      const scene = Object.values(SCENES).find((s) => s.id === id);
      expect(scene, `scene ${id}`).toBeTruthy();
      const setup = scene!.setup;
      expect(setup, 'setup block').toBeTruthy();
      expect(setup!.shot.kind).toBeTruthy();
      expect(setup!.place.length).toBeGreaterThan(0);
      expect(setup!.card.length).toBeGreaterThan(0);
      expect(setup!.card.length).toBeLessThanOrEqual(70);
      expect(firstSpeaker(scene!.steps)).toBe(speaker);
      expect(setup!.card).toContain(name);
    });
  }
});
