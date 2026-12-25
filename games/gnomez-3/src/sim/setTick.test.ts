// E12.7: the kernel clock follows the world tick on resume (createSession tickBase) and in new windows.
// Real kernel and a small world: slow, so long timeouts.
import { describe, expect, it } from 'vitest';
import { createSession, createWindowSession } from '../play/session';

const REGIONS = 4;
const TIMEOUT = 400_000;

describe('kernel tick follows the world tick (E12.7)', () => {
  it('a resumed session starts its kernel at the saved world tick and rolls the day with tick % 1440', async () => {
    const s = await createSession(2024, 'peninsula', REGIONS, { tickBase: 1500 });
    expect(s.sim.readStats().tick).toBe(1500);
    expect(s.tickBase).toBe(0);
    expect(s.clock().tick).toBe(1500);
    expect(s.clock().day).toBe(1);
    expect(s.sim.readStats().day).toBe(1);

    s.sim.step(1380); // 1500 + 1380 = 2880 = 2 * 1440
    expect(s.sim.readStats().tick).toBe(2880);
    expect(s.clock().day).toBe(2);
    expect(s.sim.readStats().day).toBe(2);
  }, TIMEOUT);

  it('a new window starts at the parent world tick with tickBase 0', async () => {
    const a = await createSession(2024, 'peninsula', REGIONS, { tickBase: 1500 });
    a.sim.step(10);
    const parentWorld = a.sim.readStats().tick + a.tickBase;
    expect(parentWorld).toBe(1510);

    const b = await createWindowSession(a);
    expect(b.sim.readStats().tick).toBe(parentWorld);
    expect(b.tickBase).toBe(0);
    expect(b.clock().tick).toBe(parentWorld);
  }, TIMEOUT);
});
