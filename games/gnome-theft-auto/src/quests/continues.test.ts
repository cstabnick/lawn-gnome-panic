// G12#1 (FX24): a `continues` part starts itself where its prereq part ended, once, and survives a reload.
// D48 (FX24): a choice option's `outroWhen` (choice-gated outro) and per-option `doneText`.
//   npx vitest run src/quests/continues.test.ts      (from games/gnome-theft-auto)
import * as THREE from 'three';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../engine/audio', () => ({ play: vi.fn(), setEngine: vi.fn(), setSkid: vi.fn(), unlockAudio: vi.fn() }));
import { CONTINUE_DELAY_S, createQuests, SAVE_KEY } from './quests';
import type { CutsceneRequest, GiverDef, QuestDef, QuestDeps, QuestSave } from './types';

const givers: Record<string, GiverDef> = {
  g1: { id: 'g1', name: 'Giver', label: 'Talk', x: 0, z: 0, exit: { x: 0, z: 0, yaw: 0 }, room: 'street', letter: 'G' },
};
const intro = (lines: string): QuestDef['cutscene'] => ({ kind: 'dialogue', lines: [{ speaker: 'pip', text: lines }] });
const quests: QuestDef[] = [
  {
    id: 'p1', title: 'Part One', giver: 'g1', doneText: 'One done', hoa: 'off', cutscene: intro('one'),
    objectives: [{ kind: 'visit', text: 'Go east', at: [100, 0], radius: 3, hint: 'East' }],
  },
  {
    id: 'p2', title: 'Part Two', giver: 'g1', prereq: 'p1', continues: true, doneText: 'Two done', hoa: 'off', cutscene: intro('two'),
    objectives: [{ kind: 'visit', text: 'Go north', at: [100, 100], radius: 3, hint: 'North' }],
  },
  {
    id: 'pick', title: 'Pick', giver: 'g1', prereq: 'p2', doneText: 'Default done', hoa: 'off',
    objectives: [{
      kind: 'choice',
      text: 'Pick',
      optionA: { label: 'A', at: [-50, 0], endingText: 'A!', outro: 'fx24-test-a', doneText: 'A done',
        outroWhen: { quest: 'cam', is: 'B', outro: 'fx24-test-a-left' } },
      optionB: { label: 'B', at: [50, 0], endingText: 'B!', outro: 'fx24-test-b', doneText: 'B done' },
    }],
  },
];

function makeDeps() {
  const played: CutsceneRequest[] = [];
  const toast = vi.fn();
  const banner = vi.fn();
  const placePlayer = vi.fn();
  const player = { x: 0, y: 0, z: 0, yaw: 0, vehicle: null, exit: vi.fn() };
  const deps: QuestDeps = {
    scene: new THREE.Scene(),
    world: { walkPoints: [{ x: 0, z: 0 }], boxes: [] } as unknown as QuestDeps['world'],
    npcs: { list: [], spawnNamed: vi.fn(), scare: vi.fn() } as unknown as QuestDeps['npcs'],
    hud: { setWorld: vi.fn(), set: vi.fn(), toast, banner, setObjective: vi.fn(), setVisible: vi.fn() },
    cutscene: { active: false, play: (req, onDone) => { played.push(req); onDone(); }, update: vi.fn(), skip: vi.fn() },
    placePlayer,
    unlock: vi.fn(),
    play: vi.fn(),
    player: player as unknown as QuestDeps['player'],
  };
  return { deps, played, toast, banner, placePlayer };
}

const saved = (): Record<string, QuestSave> => JSON.parse(localStorage.getItem(SAVE_KEY)!) as Record<string, QuestSave>;
const introsOf = (played: CutsceneRequest[], text: string): number =>
  played.filter((r) => r.kind === 'dialogue' && r.lines.some((l) => l.text === text)).length;

describe('continues: a part that follows another part starts itself (G12#1)', () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
    });
  });

  it('starts p2 in place a few seconds after p1 ends, and only once', () => {
    const d = makeDeps();
    const q = createQuests(d.deps, quests, givers);
    q.interact(0, 0);
    expect(q.getJournal().activeId).toBe('p1');
    d.placePlayer.mockClear();
    q.update(0.1, 100, 0); // p1 done
    expect(saved().p1.state).toBe('done');
    expect(q.getJournal().activeId).toBeNull();
    q.update(CONTINUE_DELAY_S / 2, 100, 0);
    expect(q.getJournal().activeId).toBeNull();
    q.update(CONTINUE_DELAY_S, 100, 0);
    expect(q.getJournal().activeId).toBe('p2');
    expect(introsOf(d.played, 'two')).toBe(1);
    expect(d.placePlayer).not.toHaveBeenCalled(); // no walk back to the giver
    for (let i = 0; i < 10; i++) q.update(1, 100, 0);
    expect(introsOf(d.played, 'two')).toBe(1);
  });

  it('a reload after p2 began resumes it without replaying its intro', () => {
    const a = makeDeps();
    const q = createQuests(a.deps, quests, givers);
    q.interact(0, 0);
    q.update(0.1, 100, 0);
    q.update(CONTINUE_DELAY_S + 0.1, 100, 0);
    expect(saved().p2.state).toBe('active');
    const b = makeDeps();
    const q2 = createQuests(b.deps, quests, givers);
    expect(q2.getJournal().activeId).toBe('p2');
    for (let i = 0; i < 10; i++) q2.update(1, 0, 0);
    expect(introsOf(b.played, 'two')).toBe(0);
  });

  it('a reload between the parts does not auto-start p2; its giver offers it', () => {
    const a = makeDeps();
    const q = createQuests(a.deps, quests, givers);
    q.interact(0, 0);
    q.update(0.1, 100, 0); // p1 done; reload before the delay runs out
    const b = makeDeps();
    const q2 = createQuests(b.deps, quests, givers);
    for (let i = 0; i < 10; i++) q2.update(1, 0, 0);
    expect(q2.getJournal().activeId).toBeNull();
    q2.interact(0, 0);
    expect(q2.getJournal().activeId).toBe('p2');
    expect(introsOf(b.played, 'two')).toBe(1);
  });
});

describe('choice options: outroWhen and doneText (D48)', () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
    });
  });

  const pickWith = (cam: 'A' | 'B', at: number): { warned: string[]; toasts: unknown[] } => {
    localStorage.setItem(SAVE_KEY, JSON.stringify({
      p1: { state: 'done', step: 1, cracked: [] },
      p2: { state: 'done', step: 1, cracked: [] },
      cam: { state: 'done', step: 1, cracked: [], ending: cam },
    }));
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const d = makeDeps();
    const q = createQuests(d.deps, quests, givers);
    q.interact(0, 0);
    expect(q.getJournal().activeId).toBe('pick');
    q.update(0.1, at, 0);
    const warned = warn.mock.calls.map((c) => String(c[0]));
    warn.mockRestore();
    return { warned, toasts: d.toast.mock.calls.map((c) => c[0]) };
  };

  it('plays the gated outro when the other quest chose `is`, else the option outro', () => {
    expect(pickWith('B', -50).warned.some((w) => w.includes('fx24-test-a-left'))).toBe(true);
    expect(pickWith('A', -50).warned.some((w) => w.includes('fx24-test-a') && !w.includes('-left'))).toBe(true);
    expect(pickWith('B', 50).warned.some((w) => w.includes('fx24-test-b'))).toBe(true);
  });

  it('toasts the chosen option\'s doneText', () => {
    expect(pickWith('A', -50).toasts).toContain('A done');
    expect(pickWith('A', 50).toasts).toContain('B done');
  });
});
