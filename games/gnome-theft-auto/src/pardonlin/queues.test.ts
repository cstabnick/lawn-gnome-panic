import { describe, expect, it } from 'vitest';
import { pardonlinPlans } from './plans';
import { QUEUES, QUEUE_RESIDENTS, queueMembers } from './queues';

const BOUNDS = { x0: -1795, x1: -1400, z0: -900, z1: 1100 };

describe('Pardonlin queues', () => {
  const all = queueMembers();
  const flat = all.flatMap((q) => q.members.map((m, i) => ({ q: q.queue, i, ...m })));

  it('has gnomes in every queue, inside Pardonlin', () => {
    expect(all.length).toBe(QUEUES.length);
    for (const q of all) expect(q.members.length, q.queue).toBeGreaterThan(0);
    for (const m of flat) {
      expect(m.x).toBeGreaterThan(BOUNDS.x0);
      expect(m.x).toBeLessThan(BOUNDS.x1);
      expect(m.z).toBeGreaterThan(BOUNDS.z0);
      expect(m.z).toBeLessThan(BOUNDS.z1);
    }
  });

  it('keeps every queuer 0.45 m from every other queuer and from the talking heads', () => {
    const others = [...flat.map((m) => ({ id: `${m.q}#${m.i}`, x: m.x, z: m.z })), ...QUEUE_RESIDENTS.map((r) => ({ id: r.id, x: r.x, z: r.z }))];
    for (let a = 0; a < others.length; a++) {
      for (let b = a + 1; b < others.length; b++) {
        const d = Math.hypot(others[a].x - others[b].x, others[a].z - others[b].z);
        expect(d, `${others[a].id} vs ${others[b].id}`).toBeGreaterThanOrEqual(0.45);
      }
    }
  });

  it('stands clear of queue posts, solid props and suitcases', () => {
    const props = pardonlinPlans().flatMap((p) => p.props);
    for (const m of flat) {
      for (const p of props) {
        const solid = !!p.solid;
        if (p.id !== 'pl-queue-post' && p.id !== 'lost-suitcase' && !solid) continue;
        const dx = m.x - p.x, dz = m.z - p.z;
        if (Math.abs(dx) > 3 || Math.abs(dz) > 3) continue;
        const r = p.id === 'lost-suitcase' ? 0.55 : p.solid && 'r' in p.solid ? p.solid.r + 0.3 : p.solid ? Math.max(p.solid.w, p.solid.d) / 2 + 0.3 : 0.45;
        expect(Math.hypot(dx, dz), `${m.q}#${m.i} vs ${p.id} at ${p.x},${p.z}`).toBeGreaterThanOrEqual(Math.max(0.45, r));
      }
    }
  });

  it('flags the bakery queue as morning only', () => {
    expect(QUEUES.find((q) => q.id === 'bakery')?.when).toBe('morning');
    expect(QUEUES.filter((q) => q.when === 'morning').length).toBe(1);
  });

  it('has talking heads with pl- ids and short bubbles', () => {
    expect(QUEUE_RESIDENTS.length).toBeGreaterThanOrEqual(2);
    for (const r of QUEUE_RESIDENTS) {
      expect(r.id.startsWith('pl-')).toBe(true);
      expect(r.bubble.length, r.id).toBeLessThanOrEqual(90);
    }
  });
});
