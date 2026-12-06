import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';

vi.mock('../../engine/audio', () => ({ play: vi.fn(), setEngine: vi.fn(), setSkid: vi.fn(), unlockAudio: vi.fn() }));
import { worldChangeBuilder, worldStates, type WorldChangeCtx } from '../registry';
import { OPENING_SECONDS } from './greenAndBarn';

function memoryStorage(): Storage {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => { m.set(k, String(v)); },
    removeItem: (k: string) => { m.delete(k); },
    clear: () => m.clear(),
    key: () => null,
    get length() { return m.size; },
  } as Storage;
}

function ctxWith(night: () => number, isOn?: (id: string) => boolean): WorldChangeCtx {
  return { scene: new THREE.Scene(), groundY: () => 0, night, ending: () => 'A' as const, isOn };
}

const named = (root: THREE.Object3D, name: string): THREE.Object3D => root.getObjectByName(name)!;

describe('greenAndBarn world changes', () => {
  beforeEach(() => { vi.stubGlobal('localStorage', memoryStorage()); });
  afterEach(() => { vi.unstubAllGlobals(); });

  for (const id of ['W03', 'W04']) {
    it(`${id} builds props`, () => {
      const out = worldChangeBuilder(id)!(ctxWith(() => 1));
      expect(out.root.children.length).toBeGreaterThanOrEqual(3);
      expect(() => out.update?.(0.1, 1)).not.toThrow();
    });
  }

  it('W03-before is registered and shown only while W03 is off', () => {
    const s = worldStates().find((w) => w.key === 'W03-before')!;
    expect(s).toBeTruthy();
    expect(s.show(() => false)).toBe(true);
    expect(s.show((id) => id === 'W03')).toBe(false);
    const out = s.build(ctxWith(() => 0));
    // 7 notices, 2 chalk crosses, the court gate board
    expect(out.root.children.length).toBe(10);
    expect(out.root.getObjectByName('condemned-notice-nest')).toBeTruthy();
  });

  it('W03 opening day ends after 20 minutes of update time and does not come back', () => {
    const out = worldChangeBuilder('W03')!(ctxWith(() => 0));
    expect(named(out.root, 'w03-opening').visible).toBe(true);
    expect(named(out.root, 'w03-open').visible).toBe(false);
    for (let i = 0; i < 1190; i++) out.update!(1, i);
    expect(named(out.root, 'w03-opening').visible).toBe(true);
    for (let i = 0; i < 20; i++) out.update!(1, 1190 + i);
    expect(OPENING_SECONDS).toBe(1200);
    expect(named(out.root, 'w03-opening').visible).toBe(false);
    expect(named(out.root, 'w03-open').visible).toBe(true);
    // A fresh build (a reload) reads the saved 'done'.
    const again = worldChangeBuilder('W03')!(ctxWith(() => 0));
    expect(named(again.root, 'w03-opening').visible).toBe(false);
  });

  it('W03 opening day ends at the first dawn', () => {
    let n = 0;
    const out = worldChangeBuilder('W03')!(ctxWith(() => n));
    n = 0.9; out.update!(1, 1);
    expect(named(out.root, 'w03-opening').visible).toBe(true);
    n = 0.1; out.update!(1, 2);
    expect(named(out.root, 'w03-opening').visible).toBe(false);
    expect(named(out.root, 'w03-open').visible).toBe(true);
  });

  it('the brass trio shows on opening day, then only when day % 7 === 5', () => {
    let n = 0;
    const out = worldChangeBuilder('W03')!(ctxWith(() => n));
    const trio = named(out.root, 'w03-trio');
    expect(trio.visible).toBe(true); // opening day
    const dawn = (t: number): void => { n = 0.9; out.update!(1, t); n = 0.1; out.update!(1, t + 1); };
    const seen: boolean[] = [];
    for (let day = 1; day <= 8; day++) { dawn(day * 10); seen.push(trio.visible); }
    // After dawn k the day count is k; the trio shows only when k % 7 === 5.
    expect(seen).toEqual([false, false, false, false, true, false, false, false]);
  });
});
