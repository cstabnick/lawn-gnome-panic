// W4-10 rest: the setup gate on the three paths setupSites.test.ts does not cover: the legacy dialogue intro, the
// contract request intro, and a quest outro. Same harness as setupSites.test.ts; the gate is shared across the session.
import * as THREE from 'three';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../engine/audio', () => ({ play: vi.fn(), setEngine: vi.fn(), setSkid: vi.fn(), unlockAudio: vi.fn() }));
import type { SceneScript } from '../cutscene/script';
import { createSetupGate } from '../setup/prelude';
import { createQuests, SAVE_KEY } from './quests';
import type { CutsceneRequest, GiverDef, QuestDef, QuestDeps } from './types';

const givers: Record<string, GiverDef> = {
  g1: { id: 'g1', name: 'Giver', label: 'Talk', x: 0, z: 0, exit: { x: 0, z: 0, yaw: 0 }, room: 'street', letter: 'G' },
  g2: { id: 'g2', name: 'Other', label: 'Talk', x: 50, z: 0, exit: { x: 50, z: 0, yaw: 0 }, room: 'street', letter: 'O' },
};
const introScript = (id: string): SceneScript => ({
  id, stage: { kind: 'world' }, actors: [{ id: 'tansy', preset: 'tansy', at: [5, 5] }], steps: [],
});
const outroScript = (): SceneScript => ({
  id: 'o1', stage: { kind: 'world' }, actors: [{ id: 'tansy', preset: 'tansy', at: [5, 5] }],
  steps: [{ do: 'caption', text: 'Outro line' }, { do: 'wait', s: 0.1 }, { do: 'caption', text: null }],
});
const dialogueIntro = { kind: 'dialogue' as const, lines: [{ speaker: 'pip', text: 'hi' }] };

/** A visit-only quest from a giver. `cutscene` absent = a contract request; `outro` = a quest outro script 'o1'. */
function quest(id: string, giver: string, opts: { cutscene?: QuestDef['cutscene']; outro?: boolean; prereq?: string } = {}): QuestDef {
  return {
    id, title: id, giver, doneText: 'x', hoa: 'off', ...(opts.prereq ? { prereq: opts.prereq } : {}),
    ...(opts.cutscene ? { cutscene: opts.cutscene } : {}),
    ...(opts.outro ? { outro: { kind: 'script', script: outroScript() } } : {}),
    objectives: [{ kind: 'visit', text: 'Go east', at: [100, 0], radius: 3, hint: 'East' }],
  };
}

/** The harness: a session-level gate whose "finished a quest" flag is wired to onQuestFinished, as in the game. */
function setup(gapHours: number | null) {
  const played: CutsceneRequest[] = [];
  let finished = false;
  const deps: QuestDeps = {
    scene: new THREE.Scene(),
    world: { walkPoints: [{ x: 0, z: 0 }], boxes: [] } as unknown as QuestDeps['world'],
    npcs: { list: [], spawnNamed: vi.fn(), scare: vi.fn() } as unknown as QuestDeps['npcs'],
    hud: { setWorld: vi.fn(), set: vi.fn(), toast: vi.fn(), banner: vi.fn(), setObjective: vi.fn(), setVisible: vi.fn() },
    cutscene: { active: false, play: (req, onDone) => { played.push(req); onDone(); }, update: vi.fn(), skip: vi.fn() },
    placePlayer: vi.fn(), unlock: vi.fn(), play: vi.fn(),
    player: { x: 0, y: 0, z: 0, yaw: 0, vehicle: null, exit: vi.fn() } as unknown as QuestDeps['player'],
    onQuestFinished: () => { finished = true; },
    setupGate: createSetupGate({ gapHours: () => gapHours, optionOn: () => true, finishedQuestThisSession: () => finished, placeAt: () => 'Derived Place' }),
  };
  return { deps, played };
}
const kinds = (played: CutsceneRequest[]): string[] => played.map((r) => String(r.kind));
const scriptIds = (played: CutsceneRequest[]): string[] => played.flatMap((r) => (r.kind === 'script' ? [r.script.id] : []));
const setupCount = (played: CutsceneRequest[]): number => scriptIds(played).filter((i) => i.startsWith('setup-')).length;
const captions = (s: SceneScript): string[] => s.steps.flatMap((st) => (st.do === 'caption' && st.text ? [st.text] : []));
const firstScript = (played: CutsceneRequest[]): SceneScript => {
  const r = played.find((x) => x.kind === 'script');
  if (!r || r.kind !== 'script') throw new Error('no script played');
  return r.script;
};

describe('setup gate on the legacy dialogue, contract and outro paths (W4-10 rest)', () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
    });
  });

  describe('legacy dialogue intro', () => {
    it('gap 30 h, first scene: setup plays first, then the dialogue', () => {
      const { deps, played } = setup(30);
      const q = createQuests(deps, [quest('p1', 'g1', { cutscene: dialogueIntro })], givers);
      q.interact(0, 0);
      q.update(0.1, 0, 0);
      expect(kinds(played)).toEqual(['script', 'dialogue']);
      expect(scriptIds(played)[0]).toMatch(/^setup-/);
      expect(captions(firstScript(played)).length).toBeGreaterThan(0);
      expect(captions(firstScript(played))[0]).toContain('Derived Place');
    });

    it('gap 2 h (binge): only the dialogue plays', () => {
      const { deps, played } = setup(2);
      const q = createQuests(deps, [quest('p1', 'g1', { cutscene: dialogueIntro })], givers);
      q.interact(0, 0);
      q.update(0.1, 0, 0);
      expect(kinds(played)).toEqual(['dialogue']);
      expect(setupCount(played)).toBe(0);
    });

    it('same session twice: the setup plays once, the second intro is bare', () => {
      const { deps, played } = setup(30);
      const q = createQuests(deps, [quest('p1', 'g1', { cutscene: dialogueIntro }), quest('p2', 'g2', { cutscene: dialogueIntro })], givers);
      q.interact(0, 0);
      q.update(0.1, 0, 0);
      q.update(0.1, 100, 0); // finish p1 (no outro) so the other giver takes a new job
      q.interact(50, 0);
      q.update(0.1, 50, 0);
      expect(setupCount(played)).toBe(1);
      expect(kinds(played)).toEqual(['script', 'dialogue', 'dialogue']);
    });
  });

  describe('contract request intro (no cutscene)', () => {
    it('gap 30 h, first scene: setup plays first, then the contract', () => {
      const { deps, played } = setup(30);
      const q = createQuests(deps, [quest('p1', 'g1')], givers);
      q.interact(0, 0);
      q.update(0.1, 0, 0);
      expect(kinds(played)).toEqual(['script', 'contract']);
      expect(scriptIds(played)[0]).toMatch(/^setup-/);
      expect(captions(firstScript(played))[0]).toContain('Derived Place');
    });

    it('gap 2 h (binge): only the contract plays', () => {
      const { deps, played } = setup(2);
      const q = createQuests(deps, [quest('p1', 'g1')], givers);
      q.interact(0, 0);
      q.update(0.1, 0, 0);
      expect(kinds(played)).toEqual(['contract']);
      expect(setupCount(played)).toBe(0);
    });

    it('same session twice: the setup plays once, the second contract is bare', () => {
      const { deps, played } = setup(30);
      const q = createQuests(deps, [quest('p1', 'g1'), quest('p2', 'g2')], givers);
      q.interact(0, 0);
      q.update(0.1, 0, 0);
      q.update(0.1, 100, 0); // finish p1 (no outro) so the other giver takes a new job
      q.interact(50, 0);
      q.update(0.1, 50, 0);
      expect(setupCount(played)).toBe(1);
      expect(kinds(played)).toEqual(['script', 'contract', 'contract']);
    });
  });

  describe('quest outro', () => {
    // An active save puts the quest in progress, so no giver intro plays; completing the visit at (100, 0) plays the outro.
    const activeSave = () => localStorage.setItem(SAVE_KEY, JSON.stringify({ p1: { state: 'active', step: 0, cracked: [] } }));

    it('gap 30 h, first scene of the session: setup plays before the outro', () => {
      activeSave();
      const { deps, played } = setup(30);
      const q = createQuests(deps, [quest('p1', 'g1', { outro: true })], givers);
      q.update(0.1, 100, 0);
      expect(scriptIds(played)).toEqual(['setup-o1', 'o1']);
      expect(captions(firstScript(played))[0]).toContain('Derived Place');
    });

    it('gap 2 h (binge): only the outro plays', () => {
      activeSave();
      const { deps, played } = setup(2);
      const q = createQuests(deps, [quest('p1', 'g1', { outro: true })], givers);
      q.update(0.1, 100, 0);
      expect(scriptIds(played)).toEqual(['o1']);
      expect(setupCount(played)).toBe(0);
    });

    it('same session twice: the setup does not repeat on a later scene', () => {
      activeSave();
      const { deps, played } = setup(30);
      const q = createQuests(deps, [quest('p1', 'g1', { outro: true }), quest('p2', 'g2', { cutscene: dialogueIntro })], givers);
      q.update(0.1, 100, 0);
      q.interact(50, 0);
      q.update(0.1, 50, 0);
      expect(setupCount(played)).toBe(1);
      expect(scriptIds(played)).toEqual(['setup-o1', 'o1']);
      expect(kinds(played)).toEqual(['script', 'script', 'dialogue']);
    });
  });
});
