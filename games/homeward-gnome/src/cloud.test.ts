import { describe, expect, it } from 'vitest';
import { buildCloudSlot, mergeSaveTexts } from './cloud';

function save(clock: number, pieces: { id: string; tips: number }[], done: Record<string, string> = {}, trust: Record<string, number> = {}): string {
  return JSON.stringify({
    v: 1,
    day: 2,
    clock,
    pieces: pieces.map((p) => ({ ...p, kind: 'plank', a: [0, 0, 0], rot: 0 })),
    jobs: { done, active: [] },
    trust,
  });
}

describe('mergeSaveTexts', () => {
  it('keeps pieces from both sides and takes the max of their tips', () => {
    const local = save(100, [{ id: 'p1', tips: 2 }, { id: 'p2', tips: 1 }]);
    const remote = save(200, [{ id: 'p2', tips: 5 }, { id: 'p3', tips: 0 }]);
    const merged = JSON.parse(mergeSaveTexts(local, remote)) as { pieces: { id: string; tips: number }[] };
    const byId = new Map(merged.pieces.map((p) => [p.id, p.tips]));
    expect([...byId.keys()].sort()).toEqual(['p1', 'p2', 'p3']);
    expect(byId.get('p2')).toBe(5);
  });

  it('is idempotent', () => {
    const local = save(300, [{ id: 'p1', tips: 1 }], { a: 'hatOff' }, { pothouse: 2 });
    const remote = save(100, [{ id: 'p2', tips: 3 }], { a: 'thanks', b: 'manyThanks' }, { pothouse: 1, sodbrush: 4 });
    const once = mergeSaveTexts(local, remote);
    expect(mergeSaveTexts(once, remote)).toBe(once);
    expect(mergeSaveTexts(once, once)).toBe(once);
  });

  it('takes the remote text when there is no local save', () => {
    const remote = save(100, [{ id: 'p1', tips: 1 }]);
    expect(mergeSaveTexts(null, remote)).toBe(remote);
  });

  it('keeps the better grade per job and the higher trust per settlement', () => {
    const local = save(300, [], { a: 'thanks' }, { pothouse: 2 });
    const remote = save(100, [], { a: 'hatOff' }, { pothouse: 1, spillford: 3 });
    const merged = JSON.parse(mergeSaveTexts(local, remote)) as {
      jobs: { done: Record<string, string> };
      trust: Record<string, number>;
    };
    expect(merged.jobs.done.a).toBe('hatOff');
    expect(merged.trust).toMatchObject({ pothouse: 2, spillford: 3 });
  });
});

describe('cloud slot', () => {
  it('resolves syncCloud quickly when signed out', async () => {
    const storage = new Map<string, string>();
    const slot = buildCloudSlot({
      storage: {
        getItem: (k) => storage.get(k) ?? null,
        setItem: (k, v) => void storage.set(k, v),
        removeItem: (k) => void storage.delete(k),
      },
      signedIn: () => false,
      load: () => Promise.reject(new Error('should not load while signed out')),
      now: () => 0,
    });
    const started = Date.now();
    const r = await slot.syncAtStartup(4000);
    expect(r.kind).toBe('off');
    expect(Date.now() - started).toBeLessThan(1000);
  });
});
