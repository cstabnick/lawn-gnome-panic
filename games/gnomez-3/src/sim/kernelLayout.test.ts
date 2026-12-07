// The JS glue (kernelStream.ts) and the AssemblyScript hook modules copy kernel offsets from assembly/sim.ts.
// This keeps every copy in sync.
import { describe, expect, it } from 'vitest';
import sim from '../../assembly/sim.ts?raw';
import glue from './kernelStream.ts?raw';

const asFiles = import.meta.glob('../../assembly/*.ts', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

function offsetsOf(src: string): Map<string, number> {
  const out = new Map<string, number>();
  for (const m of src.matchAll(/const (\w+): usize\s*= (0x[0-9A-Fa-f]+);/g)) out.set(m[1], Number(m[2]));
  return out;
}

const simOffsets = (): Map<string, number> => offsetsOf(sim);
const PAGES_96MB = 1536 * 65536;

describe('kernel layout sync', () => {
  it('every offset copied into kernelStream.ts matches assembly/sim.ts', () => {
    const offsets = simOffsets();
    const copied = [...glue.matchAll(/const (\w+) = (0x[0-9a-fA-F]+);/g)];
    expect(copied.length).toBeGreaterThan(20);
    for (const [, name, hex] of copied) {
      expect(offsets.get(name), name).toBe(Number(hex));
    }
  });

  it('every same-named offset in every assembly/*.ts hook module agrees with sim.ts', () => {
    const offsets = simOffsets();
    const files = Object.entries(asFiles).filter(([path]) => !path.endsWith('/sim.ts'));
    expect(files.length).toBeGreaterThanOrEqual(7); // rng, control, folk, citronella, sites, policy, standing
    for (const [path, src] of files) {
      for (const [name, value] of offsetsOf(src)) {
        expect(offsets.get(name), `${path} ${name}`).toBe(value);
      }
    }
  });

  it('the kernel grid cap matches the glue, and the big planes fit in the 96 MB memory', () => {
    const cap = Number(/MAX_GRID_N: i32 = (\d+)/.exec(sim)![1]);
    expect(Number(/const MAX_GRID_N = (\d+);/.exec(glue)![1])).toBe(cap);
    expect(cap).toBe(2048 * 2048);
    const o = simOffsets();
    expect(o.get('AG_UID')! + 262144 * 4).toBeLessThanOrEqual(PAGES_96MB);
    // GnomeZ 3 planes, in order, none overlapping the next, the last inside the 96 MB memory.
    expect(o.get('AG_CTRL')!).toBeGreaterThanOrEqual(o.get('AG_SKILL')! + 262144);
    expect(o.get('AG_CTRL')! + 262144).toBeLessThanOrEqual(o.get('AG_FOLK')!);
    expect(o.get('AG_FOLK')! + 262144).toBeLessThanOrEqual(o.get('AG_STANDING')!);
    expect(o.get('AG_STANDING')! + 262144).toBeLessThanOrEqual(o.get('AG_RANK')!);
    expect(o.get('AG_RANK')! + 262144).toBeLessThanOrEqual(o.get('AG_SERUM')!);
    expect(o.get('AG_SERUM')! + 262144).toBeLessThanOrEqual(o.get('AG_ORDER')!);
    expect(o.get('AG_ORDER')! + 262144).toBeLessThanOrEqual(o.get('AG_LOYAL')!);
    expect(o.get('AG_LOYAL')! + 262144 * 4).toBeLessThanOrEqual(o.get('REPEL')!);
    expect(o.get('REPEL')! + 4194304).toBeLessThanOrEqual(o.get('FAC_POLICY')!);
    expect(o.get('FAC_POLICY')! + 32 * 32).toBeLessThanOrEqual(o.get('FAC_LEADER')!);
    expect(o.get('FAC_LEADER')! + 32 * 4).toBeLessThanOrEqual(o.get('FAC_APPROVAL')!);
    expect(o.get('FAC_APPROVAL')! + 32).toBeLessThanOrEqual(o.get('ORDERS')!);
    expect(o.get('ORDERS')! + 64 * 16).toBeLessThanOrEqual(o.get('BASE_SITE')!);
    expect(o.get('BASE_SITE')! + 512).toBeLessThanOrEqual(o.get('SITE_DEF')!);
    expect(o.get('SITE_DEF')! + 256).toBeLessThanOrEqual(PAGES_96MB);
    expect(o.get('SITE_DEF')! + 256).toBe(0x5ae0c00);
  });

  it('record sizes: agent 64 B, faction 256 B, base 24 B (kernel, glue and stream types agree)', () => {
    expect(/const AGENT_REC_BYTES: i32 = 64;/.test(sim)).toBe(true);
    expect(/const FACTION_REC_BYTES: i32 = 256;/.test(sim)).toBe(true);
    expect(/const BASE_REC_BYTES: i32 = 24;/.test(sim)).toBe(true);
    expect(/const AGENT_REC_BYTES = 64;/.test(glue)).toBe(true);
    expect(/const FACTION_REC_BYTES = 256;/.test(glue)).toBe(true);
    expect(/const BASE_REC_BYTES = 24;/.test(glue)).toBe(true);
  });
});
