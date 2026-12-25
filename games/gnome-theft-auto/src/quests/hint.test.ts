import * as THREE from 'three';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../engine/audio', () => ({ play: vi.fn(), setEngine: vi.fn(), setSkid: vi.fn(), unlockAudio: vi.fn() }));
import { createQuests } from './quests';
import type { GiverDef, QuestDef, QuestDeps } from './types';

const givers: Record<string, GiverDef> = {
  g1: { id: 'g1', name: 'Pip', label: 'Talk', x: 0, z: 0, exit: { x: 0, z: 0, yaw: 0 }, room: 'street', letter: 'G' },
};
function quest(id: string): QuestDef {
  return { id, title: id, giver: 'g1', doneText: 'Done', hoa: 'off', objectives: [{ kind: 'visit', text: 'Go', at: [100, 0], radius: 3, hint: 'East' }] };
}

function makeDeps(): QuestDeps {
  return {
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
  };
}

describe('contract waiting hint', () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
    });
  });

  it('toasts a waiting contract once, then stays quiet across reloads', () => {
    const first = createQuests(makeDeps(), [quest('h1')], givers);
    expect(first.hint()).toBe('A side job is waiting at Pip.');
    expect(first.hint()).toBeNull();
    const reload = createQuests(makeDeps(), [quest('h1')], givers);
    expect(reload.hint()).toBeNull();
  });

  it('toasts again when a different contract is waiting', () => {
    expect(createQuests(makeDeps(), [quest('h1')], givers).hint()).not.toBeNull();
    expect(createQuests(makeDeps(), [quest('h2')], givers).hint()).toBe('A side job is waiting at Pip.');
  });
});
