// Audit probe (W4-14): prints every open area in Pardonlin wider than the limit, for the town as it is committed
// (with the planting) and, with AUDIT_BASE=1, for the town before any planting (the audit's "before" count).
// The assertion lives in openAreas.test.ts; this one only reports. Run: npx vitest run src/pardonlin/openAreas.probe.test.ts --silent=false
import { describe, it } from 'vitest';
import { districtAt } from './layout';
import { findOpenAreas } from './openAreas';
import { buildTown, pardonlinPlans } from './plans';

declare const process: { env: Record<string, string | undefined> };

describe('Pardonlin open-area probe', () => {
  it('lists the open areas', () => {
    const plans = process.env.AUDIT_BASE ? buildTown([]) : pardonlinPlans();
    const areas = findOpenAreas(plans);
    const lines = areas.map((a) => `  (${a.x}, ${a.z}) r=${a.r.toFixed(1)} ${districtAt(a.x, a.z) ?? 'no district'}`);
    console.log(`open areas over 12 m: ${areas.length}\n${lines.join('\n')}`);
  }, 120_000);
});
