// An objective's `wear` (a disguise): the runner calls deps.wear with it when the objective becomes active, and with null
// when it stops being active (the next objective, a fail's retry, abandon or the quest's end), so no override leaks.
import * as THREE from 'three';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../engine/audio', () => ({ play: vi.fn(), setEngine: vi.fn(), setSkid: vi.fn(), unlockAudio: vi.fn() }));
import { createQuests } from './quests';
import type { GiverDef, QuestDef, QuestDeps } from './types';

const givers: Record<string, GiverDef> = {
  g1: { id: 'g1', name: 'Giver', label: 'Talk', x: 0, z: 0, exit: { x: 0, z: 0, yaw: 0 }, room: 'street', letter: 'G' },
};

const GOWN = { back: 'faculty-gown' };
const CAP = { head: 'plain-cap' };

const quests: QuestDef[] = [
  {
    id: 'dq', title: 'Disguise Quest', giver: 'g1', doneText: 'Done', hoa: 'off',
    objectives: [
      { kind: 'visit', text: 'Go east', at: [100, 0], radius: 3, hint: 'East', wear: GOWN },
      { kind: 'visit', text: 'Go north', at: [0, 100], radius: 3, hint: 'North', wear: CAP },
      { kind: 'visit', text: 'Go west', at: [-100, 0], radius: 3, hint: 'West' },
    ],
  },
];

function makeDeps() {
  const wear = vi.fn();
  const deps: QuestDeps = {
    scene: new THREE.Scene(),
    world: { walkPoints: [{ x: 0, z: 0 }], boxes: [] } as unknown as QuestDeps['world'],
    npcs: { list: [], spawnNamed: vi.fn(), scare: vi.fn() } as unknown as QuestDeps['npcs'],
    hud: { setWorld: vi.fn(), set: vi.fn(), toast: vi.fn(), banner: vi.fn(), setObjective: vi.fn(), setVisible: vi.fn() },
    cutscene: { active: false, play: (_req, onDone) => onDone(), update: vi.fn(), skip: vi.fn() },
    placePlayer: vi.fn(),
    unlock: vi.fn(),
    play: vi.fn(),
    watch: { setCap: vi.fn(), clear: vi.fn() } as unknown as QuestDeps['watch'],
    player: { x: 5, y: 0, z: 6, yaw: 1.5, vehicle: null, exit: vi.fn() } as unknown as QuestDeps['player'],
    wear,
  };
  return { deps, wear };
}

describe('objective disguise (wear)', () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
    });
  });

  it('wears the first objective\'s disguise on start', () => {
    const d = makeDeps();
    const e = createQuests(d.deps, quests, givers);
    e.interact(0, 0);
    expect(d.wear.mock.calls).toEqual([[GOWN]]);
  });

  it('swaps the disguise when the objective changes, clearing it for a plain objective', () => {
    const d = makeDeps();
    const e = createQuests(d.deps, quests, givers);
    e.interact(0, 0);
    e.update(0.1, 100, 0);
    expect(d.wear.mock.calls).toEqual([[GOWN], [CAP]]);
    e.update(0.1, 0, 100);
    expect(d.wear.mock.calls.at(-1)).toEqual([null]);
  });

  it('clears the disguise when the quest completes', () => {
    const d = makeDeps();
    const e = createQuests(d.deps, quests, givers);
    e.interact(0, 0);
    e.update(0.1, 100, 0);
    e.update(0.1, 0, 100);
    e.update(0.1, -100, 0);
    expect(d.wear.mock.calls.at(-1)).toEqual([null]);
    expect(d.wear.mock.calls.filter((c) => c[0] === null).length).toBeGreaterThan(0);
  });

  it('clears the disguise on a fail, then wears it again for the restarted step', () => {
    const d = makeDeps();
    const e = createQuests(d.deps, quests, givers);
    e.interact(0, 0);
    d.wear.mockClear();
    expect(e.onPlayerDown!()).toBe(true);
    expect(d.wear.mock.calls).toEqual([[null], [GOWN]]);
  });

  it('clears the disguise when the quest is abandoned', () => {
    const d = makeDeps();
    const e = createQuests(d.deps, quests, givers);
    e.interact(0, 0);
    e.abandonActive();
    expect(d.wear.mock.calls.at(-1)).toEqual([null]);
  });
});
