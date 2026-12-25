// Guard: a quest's "lead-in" (the scripted world scene that opens it, with a time-of-day sky) cannot silently vanish.
// A quest HAS A LEAD-IN when one of its entry scenes resolves through SCENES to a script whose `sky` is set. The entry
// scene is the quest's script cutscene, or, when it has none, the first visit objective's scene.
import { describe, expect, it, vi } from 'vitest';

vi.mock('../engine/audio', () => ({
  play: vi.fn(),
  setEngine: vi.fn(),
  setSkid: vi.fn(),
  unlockAudio: vi.fn(),
}));
import { QUESTS } from './defs';
import { SCENES } from '../cutscene/scenes';
import type { SceneScript } from '../cutscene/script';
import type { QuestDef } from './types';

/** The lead-in of a quest: the registered scene id that opens it and its sky, or null when it has none. */
function leadIn(q: QuestDef): { sceneId: string; sky?: string } | null {
  let id: string | undefined;
  if (q.cutscene?.kind === 'script') {
    id = typeof q.cutscene.script === 'string' ? q.cutscene.script : undefined;
  } else {
    const visit = q.objectives.find((o) => o.kind === 'visit' && o.scene);
    if (visit && visit.kind === 'visit') id = visit.scene;
  }
  if (!id) return null;
  const script = SCENES[id];
  if (!script || !script.sky) return null;
  return { sceneId: id, sky: script.sky };
}

/** Quests that must keep a lead-in (a world scene with a sky). Every one that has a lead-in today. */
const PINNED_LEAD_INS: readonly string[] = [
  'ch1-founders-boot-p1',
  'ch1-founders-boot-p2',
  'ch2-unmowed-tablet',
  'ch2-vespers-offer',
  'ch3-kiln-resin-ice',
  'ch3-salvage-raid',
  'ch3-salvage-raid-p1',
  'ch3-salvage-raid-p2',
  'ch3-tundra-drift-run',
  'ch4-runway-flares',
  'ch4-sandpit-drop',
  'ch4-spade-truce',
  'ch5-even-cut',
  'ch5-even-cut-p1',
  'ch5-even-cut-p2',
  'ch5-even-cut-p3',
  'city-glow-band-express',
  'city-impound-run',
  'city-penthouse-exclusive',
  'city-skyway-robbery',
  'm02-roof-on-credit',
  'm05-sweepers-wages',
  'm07-even-estates',
  'm09-where-asphalt-sleeps',
  'm11-the-dons-cigars',
  'm12-quarter-inch-at-home',
  'm13-diner-on-route-south',
  'm14-drainpipe-court',
  'm17-the-dew-buyer',
  'm19-squall-box-forecast',
  'm21-penthouse-viewing',
  'm22-off-air',
  'm24-the-burrow-door',
  'm25-one-leg-to-stand-on',
  'm26-the-knot-hole',
  'm27-heap-of-trouble',
  'm28-sibling-rivalry',
  'm29-the-kicked-board',
  'm30-cams-big-night',
  'm31-granny-cracks',
  'm32-driftwoods-chart',
  'm33-the-bench-lock',
  'm34-forty-seven-wrenches',
  'm37-snowdrop-slope',
  'm38-pail-pond',
  'm39-couch-surfing',
  'm40-the-capwood-run',
  'm41-pinwheel-ridge',
  'm42-rutbottom-impound',
  'm43-saltbucket-boardwalk',
  'm44-the-bathtub-queen',
  'm45-rootwell-admissions',
  'm46-starfall-at-the-anthill',
  'm46-starfall-at-the-anthill-p1',
  'm46-starfall-at-the-anthill-p2',
  'm46-starfall-at-the-anthill-p3',
  'm47-hedgeworth-links',
  'm48-the-groundskeepers-secret',
  'm49-loamdeep',
  'm50-trellisdown-tasting',
  'm51-the-flock-stands',
  'm52-the-test-cut',
  'm52-the-test-cut-p1',
  'm52-the-test-cut-p2',
  'm52-the-test-cut-p3',
  'm54-the-heist-board',
  'm56-mortar-for-a-mower',
  'm58-the-reeves-barn',
  'm60-the-moles-dig',
  'm61-diggs-medal',
  'm62-cams-cell',
  'm63-four-taps',
  'm64-all-hats',
  'm64-all-hats-p1',
  'm64-all-hats-p2',
  'm64-all-hats-p3',
  'm65-the-countess-relents',
  'm66-porcelain-hearts',
  'm67-emergency-assessment',
  'm68-lights-out',
  'm69-the-combine-wakes',
  'prologue-fresh-kiln',
  'sq-big-lou-embargo',
  'sq-biscuit-hotdog',
  'sq-castaway-drydock',
  'sq-fescue-fugitive',
  'sq-grid-truthers',
  'sq-hoa-audit',
  'sq-hose-revolt',
  'sq-mulch-pyramid',
  'sq-on-the-house',
  'sq-porcelain-blues',
  'sq-porcelain-support',
  'sq-snail-rigging',
  'sq-tessie',
];

/**
 * Pinned quests that fail the check: missing from `quests`, no lead-in, a lead-in whose sky is not one of the three,
 * or a scene that is not a world stage. The real test expects [] on QUESTS.
 */
function missingLeadIns(quests: readonly QuestDef[]): string[] {
  const skies = ['noon', 'golden', 'night'];
  return PINNED_LEAD_INS.filter((id) => {
    const q = quests.find((x) => x.id === id);
    if (!q) return true;
    const li = leadIn(q);
    if (!li) return true;
    const script: SceneScript | undefined = SCENES[li.sceneId];
    if (!script || !skies.includes(script.sky ?? '')) return true;
    return script.stage.kind !== 'world';
  });
}

/** Scene ids a quest names by string: its script cutscene and outro, every visit scene and every beat. */
function referencedSceneIds(q: QuestDef): string[] {
  const ids: string[] = [];
  for (const spec of [q.cutscene, q.outro]) {
    if (spec?.kind === 'script' && typeof spec.script === 'string') ids.push(spec.script);
  }
  for (const o of q.objectives) if (o.kind === 'visit' && o.scene) ids.push(o.scene);
  for (const id of Object.values(q.beats ?? {})) ids.push(id);
  return ids;
}

describe('quest lead-ins', () => {
  it('every pinned lead-in quest exists and still has its trigger', () => {
    for (const id of PINNED_LEAD_INS) {
      const q = QUESTS.find((x) => x.id === id);
      expect(q, `quest ${id}`).toBeDefined();
      const li = leadIn(q!);
      expect(li, `lead-in of ${id}`).not.toBeNull();
      const script = SCENES[li!.sceneId];
      expect(script, `scene ${li!.sceneId}`).toBeDefined();
      expect(['noon', 'golden', 'night']).toContain(script.sky);
      expect(script.stage.kind, `stage of ${li!.sceneId}`).toBe('world');
    }
  });

  it('no quest points at a scene id that is not registered', () => {
    const missing = QUESTS.flatMap((q) =>
      referencedSceneIds(q)
        .filter((id) => !(id in SCENES))
        .map((id) => `${q.id} -> ${id}`),
    );
    expect(missing).toEqual([]);
  });

  it('a lead-in is not lost by accident', () => {
    const count = QUESTS.filter((q) => leadIn(q)?.sky).length;
    expect(count).toBeGreaterThanOrEqual(PINNED_LEAD_INS.length);
  });

  it('the pinned check bites: a quest with its lead-in stripped is reported', () => {
    expect(missingLeadIns(QUESTS)).toEqual([]);
    const broken = QUESTS.map((q) =>
      q.id === PINNED_LEAD_INS[0]
        ? { ...q, cutscene: undefined, objectives: q.objectives.map((o) => ({ ...o, scene: undefined })) }
        : q,
    ) as QuestDef[];
    expect(missingLeadIns(broken)).toEqual([PINNED_LEAD_INS[0]]);
  });
});
