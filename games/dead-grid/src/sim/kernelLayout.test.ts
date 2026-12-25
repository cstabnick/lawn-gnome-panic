// The JS glue (kernelStream.ts) copies kernel offsets from assembly/sim.ts. This keeps the copies in sync.
import { describe, expect, it } from 'vitest';
import sim from '../../assembly/sim.ts?raw';
import glue from './kernelStream.ts?raw';

function simOffsets(): Map<string, number> {
  const out = new Map<string, number>();
  for (const m of sim.matchAll(/const (\w+): usize\s*= (0x[0-9A-Fa-f]+);/g)) out.set(m[1], Number(m[2]));
  return out;
}

describe('kernel layout sync', () => {
  it('every offset copied into kernelStream.ts matches assembly/sim.ts', () => {
    const offsets = simOffsets();
    const copied = [...glue.matchAll(/const (\w+) = (0x[0-9a-fA-F]+);/g)];
    expect(copied.length).toBeGreaterThan(20);
    for (const [, name, hex] of copied) {
      expect(offsets.get(name), name).toBe(Number(hex));
    }
  });

  it('the kernel grid cap matches the glue, and the big planes fit in the 96 MB memory', () => {
    const cap = Number(/MAX_GRID_N: i32 = (\d+)/.exec(sim)![1]);
    expect(Number(/const MAX_GRID_N = (\d+);/.exec(glue)![1])).toBe(cap);
    expect(cap).toBe(2048 * 2048);
    const ag = simOffsets().get('AG_UID')!;
    expect(ag + 262144 * 4).toBeLessThanOrEqual(1536 * 65536);
  });
});
