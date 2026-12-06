// W4-10e: the returning-player setup also gates the `continues` intro and the mid-quest arrival scene.
import * as THREE from 'three';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../engine/audio', () => ({ play: vi.fn(), setEngine: vi.fn(), setSkid: vi.fn(), unlockAudio: vi.fn() }));
import { SCENES } from '../cutscene/scenes';
import type { SceneScript } from '../cutscene/script';
import { createSetupGate } from '../setup/prelude';
import { CONTINUE_DELAY_S, createQuests, SAVE_KEY } from './quests';
import type { CutsceneRequest, GiverDef, QuestDef, QuestDeps } from './types';

const givers: Record<string, GiverDef> = {
  g1: { id: 'g1', name: 'Giver', label: 'Talk', x: 0, z: 0, exit: { x: 0, z: 0, yaw: 0 }, room: 'street', letter: 'G' },
};
const authoredShot = { kind: 'cut', at: [1, 2, 3], look: [0, 1, 0] } as unknown as NonNullable<SceneScript['setup']>['shot'];
const introScript = (id: string, setup?: SceneScript['setup']): SceneScript => ({
  id, stage: { kind: 'world' }, actors: [{ id: 'tansy', preset: 'tansy', at: [5, 5] }], steps: [], ...(setup ? { setup } : {}),
});
const sceneId = Object.keys(SCENES).find((k) => (SCENES[k].actors ?? []).some((a) => !a.player && !a.hidden && !a.seatedIn) && SCENES[k].stage.kind === 'world') ?? Object.keys(SCENES)[0];
const makeQuests = (p1Script: boolean): QuestDef[] => [
  { id: 'p1', title: 'Part One', giver: 'g1', doneText: 'x', hoa: 'off',
    cutscene: p1Script ? { kind: 'script', script: introScript('p1-intro') } : { kind: 'dialogue', lines: [{ speaker: 'pip', text: 'one' }] },
    objectives: [{ kind: 'visit', text: 'Go east', at: [100, 0], radius: 3, hint: 'East' }] },
  { id: 'p2', title: 'Part Two', giver: 'g1', prereq: 'p1', continues: true, doneText: 'x', hoa: 'off',
    cutscene: { kind: 'script', script: introScript('p2-intro', { place: 'Authored Place', shot: authoredShot, card: 'Authored card' }) },
    objectives: [{ kind: 'visit', text: 'Go north', at: [100, 100], radius: 3, hint: 'North', scene: sceneId }] },
];

function setup(gapHours: number | null) {
  const played: CutsceneRequest[] = [];
  const deps: QuestDeps = {
    scene: new THREE.Scene(),
    world: { walkPoints: [{ x: 0, z: 0 }], boxes: [] } as unknown as QuestDeps['world'],
    npcs: { list: [], spawnNamed: vi.fn(), scare: vi.fn() } as unknown as QuestDeps['npcs'],
    hud: { setWorld: vi.fn(), set: vi.fn(), toast: vi.fn(), banner: vi.fn(), setObjective: vi.fn(), setVisible: vi.fn() },
    cutscene: { active: false, play: (req, onDone) => { played.push(req); onDone(); }, update: vi.fn(), skip: vi.fn() },
    placePlayer: vi.fn(), unlock: vi.fn(), play: vi.fn(),
    player: { x: 0, y: 0, z: 0, yaw: 0, vehicle: null, exit: vi.fn() } as unknown as QuestDeps['player'],
    setupGate: createSetupGate({ gapHours: () => gapHours, optionOn: () => true, finishedQuestThisSession: () => false, placeAt: () => 'Derived Place' }),
  };
  return { deps, played };
}
const ids = (played: CutsceneRequest[]): string[] => played.flatMap((r) => (r.kind === 'script' ? [r.script.id] : []));
const captions = (s: SceneScript): string[] => s.steps.flatMap((st) => (st.do === 'caption' && st.text ? [st.text] : []));

describe('setup at the continues and arrival call sites (W4-10e)', () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k),
    });
  });

  it('continues part: an authored setup shows when the part is the first scene of the session', () => {
    localStorage.setItem(SAVE_KEY, JSON.stringify({ p1: { state: 'done', step: 1, cracked: [] } }));
    const { deps, played } = setup(30);
    const q = createQuests(deps, makeQuests(false), givers);
    q.interact(0, 0);
    expect(ids(played)).toEqual(['setup-p2-intro', 'p2-intro']);
    const s = played.flatMap((r) => (r.kind === 'script' ? [r.script] : []))[0];
    expect(captions(s)).toEqual(['Authored Place', 'Authored card']);
    expect(s.steps[0]).toMatchObject({ do: 'cam', shot: authoredShot });
  });

  it('continues part after a legacy dialogue intro: the dialogue took the session setup, none repeats', () => {
    const { deps, played } = setup(30);
    const q = createQuests(deps, makeQuests(false), givers);
    q.interact(0, 0);
    q.update(0.1, 100, 0);
    q.update(CONTINUE_DELAY_S + 0.1, 100, 0);
    expect(ids(played).filter((i) => i.startsWith('setup-'))).toEqual(['setup-legacy']);
    expect(ids(played)).toContain('p2-intro');
  });

  it('once per session: the giver intro used the gate, so the continues part and the arrival do not repeat it', () => {
    const { deps, played } = setup(30);
    const q = createQuests(deps, makeQuests(true), givers);
    q.interact(0, 0);
    q.update(0.1, 100, 0);
    q.update(CONTINUE_DELAY_S + 0.1, 100, 0);
    q.update(0.1, 100, 100);
    expect(ids(played).filter((i) => i.startsWith('setup-'))).toEqual(['setup-p1-intro']);
    expect(ids(played)).toContain('p2-intro');
  });

  it('mid-quest arrival: resuming a returning player sees the setup before the arrival scene', () => {
    localStorage.setItem(SAVE_KEY, JSON.stringify({ p1: { state: 'done', step: 1, cracked: [] }, p2: { state: 'active', step: 0, cracked: [] } }));
    const { deps, played } = setup(30);
    const q = createQuests(deps, makeQuests(true), givers);
    expect(q.getJournal().activeId).toBe('p2');
    q.update(0.1, 100, 100);
    expect(ids(played)).toEqual([`setup-${SCENES[sceneId].id}`, SCENES[sceneId].id]);
  });

  it('binge player (2 h): no setup at the intro, the continuation or the arrival', () => {
    const { deps, played } = setup(2);
    const q = createQuests(deps, makeQuests(true), givers);
    q.interact(0, 0);
    q.update(0.1, 100, 0);
    q.update(CONTINUE_DELAY_S + 0.1, 100, 0);
    q.update(0.1, 100, 100);
    expect(ids(played).some((i) => i.startsWith('setup-'))).toBe(false);
    expect(ids(played)).toContain('p2-intro');
  });
});
