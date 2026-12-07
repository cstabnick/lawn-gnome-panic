// FX07 (D1, GR2): before ch1-founders-boot (#15, world change W03) the court and skate blocks are "the condemned blocks",
// so no text a player can see before #15 may say "Founders' Green". This walks every quest that can be played before #15
// (the story rows below 15, and the side quests whose unlock chain starts there) and every string on them: titles,
// objectives, hints, points, done text, comms, bulletins, unlock reasons and giver names.
import { describe, expect, it } from 'vitest';
import { PARKS, parkNameNow } from '../parks/blocks';
import { CONDEMNED_NAME, GREEN_NAME, greenName } from '../parks/greenOpen';
import { placeBlips } from '../map/mapPois';
import { COMMS } from './comms';
import { COAST_GIVERS } from './coastQuests';
import { GLAZE_GIVERS } from './glazeQuests';
import { GIVERS, QUESTS } from './defs';
import { STORY_BULLETINS, STORY_COMMS, STORY_GIVERS } from './story';
import { STORY_ROWS } from './storyRows';
import { SIDE_UNLOCKS } from './unlocks';

const BEFORE_FOUNDERS_BOOT = 15;
const FOUNDERS = /founders['’]?\s+green/i;

/** Every string reachable from a value (the texts a player can read on it). */
function strings(value: unknown, out: string[] = [], seen = new Set<unknown>()): string[] {
  if (typeof value === 'string') out.push(value);
  else if (value && typeof value === 'object' && !seen.has(value)) {
    seen.add(value);
    for (const v of Object.values(value)) strings(v, out, seen);
  }
  return out;
}

/** Quest ids playable before #15: built story rows below 15, then side quests unlocked from those, following the chain. */
function playableBeforeBoot(): Set<string> {
  const built = new Set(QUESTS.map((q) => q.id));
  const ids = new Set(
    Object.entries(STORY_ROWS)
      .filter(([id, row]) => row < BEFORE_FOUNDERS_BOOT && built.has(id))
      .map(([id]) => id),
  );
  let grew = true;
  while (grew) {
    grew = false;
    for (const u of SIDE_UNLOCKS) {
      if (ids.has(u.after) && !ids.has(u.questId)) {
        ids.add(u.questId);
        grew = true;
      }
    }
  }
  return ids;
}

/** Every text a player can see for one quest, as "where: text" pairs (so a failure names the place). */
function visibleTexts(ids: Set<string>): Array<[string, string]> {
  const givers: Record<string, unknown> = { ...GIVERS, ...STORY_GIVERS, ...COAST_GIVERS, ...GLAZE_GIVERS };
  const out: Array<[string, string]> = [];
  const add = (where: string, value: unknown): void => {
    for (const s of strings(value)) out.push([where, s]);
  };
  for (const q of QUESTS) {
    if (!ids.has(q.id)) continue;
    add(`quest ${q.id}`, q);
    add(`comms ${q.id}`, COMMS[q.id]);
    add(`story comms ${q.id}`, STORY_COMMS[q.id]);
    add(`bulletins ${q.id}`, STORY_BULLETINS[q.id]);
    add(`giver of ${q.id}`, givers[q.giver]);
  }
  for (const u of SIDE_UNLOCKS) {
    if (ids.has(u.questId)) add(`unlock why ${u.questId}`, u.why);
  }
  return out;
}

describe('Founders\' Green is not named before #15 (FX07 GR2)', () => {
  const ids = playableBeforeBoot();

  it('covers the story rows below 15 and their side quests', () => {
    expect(ids.has('m09-where-asphalt-sleeps')).toBe(true);
    expect(ids.has('m14-drainpipe-court')).toBe(true);
    expect(ids.has('sq-court-regulars')).toBe(true);
    expect(ids.has('ch1-founders-boot')).toBe(false);
  });

  it('no pre-#15 quest text, comms, bulletin, unlock reason or giver says Founders\' Green', () => {
    const bad = visibleTexts(ids).filter(([, text]) => FOUNDERS.test(text));
    expect(bad).toEqual([]);
  });

  it('no park name before #15 is Founders\' Green', () => {
    for (const p of PARKS) {
      expect(FOUNDERS.test(parkNameNow(p, false))).toBe(false);
    }
  });

  it('map blips: none labelled Founders\' Green before #15, one after', () => {
    const labelled = (open: boolean): boolean => placeBlips(open).some((b) => FOUNDERS.test(b.label ?? ''));
    expect(labelled(false)).toBe(false);
    expect(labelled(true)).toBe(true);
  });

  it('greenName is the condemned blocks before #15 and Founders\' Green after', () => {
    expect(greenName(false)).toBe(CONDEMNED_NAME);
    expect(greenName(true)).toBe(GREEN_NAME);
  });
});
