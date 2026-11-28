import { describe, expect, it } from 'vitest';
import { SCENES } from './scenes';
import type { SceneScript } from './script';
import { RADIO, RADIO_HINTS } from '../radio/calls';

const SETS = ['drain', 'patio', 'shed', 'greenhouse', 'pit', 'none'];
const CAST_IDS = ['player', 'gaffer', 'tansy', 'sodwell', 'trooper', 'lookout', 'mower'];

const MARKS: Record<string, string[]> = {
  drain: ['emerge', 'land', 'guardA', 'guardB', 'guardExit', 'overlook', 'player'],
  patio: ['player', 'lights'],
  shed: ['player', 'talkA', 'talkB', 'door', 'peek'],
  greenhouse: ['player', 'sodwell', 'troopA', 'troopB', 'troopC', 'hide'],
  pit: ['player', 'mower', 'sodwell', 'fence'],
};

const SCENE_IDS = ['opening', 'patio-intro', 'shed-intro', 'greenhouse-intro', 'pit-intro', 'ending'];
const CALL_IDS = [
  'drain-start', 'drain-pebbles', 'drain-guards', 'patio-start', 'patio-camera', 'shed-start', 'shed-key',
  'shed-door', 'greenhouse-start', 'greenhouse-ration', 'pit-start', 'hint-drain', 'hint-patio', 'hint-shed',
  'hint-greenhouse', 'hint-pit',
];

/** Every 'mark:x' string anywhere in a scene (positions, subjects, walk paths). */
function marksIn(scene: SceneScript): string[] {
  const found: string[] = [];
  for (const m of JSON.stringify(scene).matchAll(/"mark:([^"]+)"/g)) found.push(m[1]);
  return found; // mark names without the 'mark:' prefix
}

describe('cutscene scripts', () => {
  it('has every scene id', () => {
    for (const id of SCENE_IDS) expect(SCENES[id], id).toBeDefined();
  });

  for (const id of SCENE_IDS) {
    const scene = SCENES[id];

    it(`${id}: set is a StageId or 'none'`, () => {
      expect(SETS).toContain(scene.set);
    });

    it(`${id}: actors use known cast`, () => {
      for (const a of scene.actors) expect(CAST_IDS).toContain(a.cast);
    });

    it(`${id}: every step's who and subject is a declared actor`, () => {
      const ids = new Set(scene.actors.map((a) => a.id));
      for (const step of scene.steps) {
        if ('who' in step) expect(ids, JSON.stringify(step)).toContain(step.who);
        if (step.do === 'cam' && step.shot.kind !== 'game') {
          const at = step.shot.at;
          if (typeof at === 'string' && !at.startsWith('mark:')) expect(ids, JSON.stringify(step)).toContain(at);
        }
        if (step.do === 'say') expect(ids, JSON.stringify(step)).toContain(step.who);
      }
    });

    it(`${id}: only allowed marks are used`, () => {
      const allowed = scene.set === 'none' ? [] : MARKS[scene.set];
      for (const a of scene.actors) {
        if (typeof a.at === 'string') expect(allowed, a.id).toContain(a.at.slice(5));
      }
      // Covers actor positions, walk paths and shot subjects alike.
      for (const m of marksIn(scene)) expect(allowed, m).toContain(m);
    });
  }
});

describe('radio calls', () => {
  it('has every call id', () => {
    for (const id of CALL_IDS) expect(RADIO[id], id).toBeDefined();
  });

  for (const id of CALL_IDS) {
    it(`${id}: 2+ lines, non-empty, under 120 characters`, () => {
      const call = RADIO[id];
      expect(call.lines.length).toBeGreaterThanOrEqual(2);
      for (const line of call.lines) {
        expect(line.text.trim().length).toBeGreaterThan(0);
        expect(line.text.length).toBeLessThan(120);
        expect(CAST_IDS).toContain(line.who);
      }
    });
  }

  it('every RADIO_HINTS value exists in RADIO', () => {
    for (const [stage, callId] of Object.entries(RADIO_HINTS)) {
      expect(SETS, stage).toContain(stage);
      expect(RADIO[callId], callId).toBeDefined();
    }
  });
});
