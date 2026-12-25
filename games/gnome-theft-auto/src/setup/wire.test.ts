// W4-10c wire-level: the stored gta-position-v1 `t` -> gap -> gate, as app.ts does it.
import { describe, expect, it } from 'vitest';
import { encodePosition, readPosition } from '../save/positionSave';
import { createSetupGate, gapHoursSince } from './prelude';
import type { SceneScript } from '../cutscene/script';

const HOUR = 3_600_000;
const NOW = 1_800_000_000_000;
const script: SceneScript = { id: 'x-intro', stage: { kind: 'world' }, actors: [{ id: 'tansy', preset: 'tansy', at: [5, 5] }], steps: [] };

function gateFor(hoursAgo: number, over: { option?: boolean; finished?: boolean } = {}) {
  const store = { getItem: () => encodePosition({ x: 0, z: 0, yaw: 0 }, NOW - hoursAgo * HOUR) };
  const gap = gapHoursSince(readPosition(store)?.t, NOW);
  return createSetupGate({ gapHours: () => gap, optionOn: () => over.option ?? true, finishedQuestThisSession: () => over.finished ?? false, placeAt: () => 'Downtown' });
}
function run(gate: ReturnType<typeof gateFor>): { played: number; went: number } {
  const r = { played: 0, went: 0 };
  gate.before({ script }, (_s, done) => { r.played++; done(); }, () => { r.went++; });
  return r;
}

describe('setup wiring', () => {
  it('30 h old: the prelude plays, then the scene', () => expect(run(gateFor(30))).toEqual({ played: 1, went: 1 }));
  it('2 h old (binge): no prelude', () => expect(run(gateFor(2))).toEqual({ played: 0, went: 1 }));
  it('option off: no prelude', () => expect(run(gateFor(30, { option: false }))).toEqual({ played: 0, went: 1 }));
  it('quest finished this session: no prelude', () => expect(run(gateFor(30, { finished: true }))).toEqual({ played: 0, went: 1 }));
  it('second scene in the session: no repeat', () => {
    const g = gateFor(30);
    expect(run(g).played).toBe(1);
    expect(run(g)).toEqual({ played: 0, went: 1 });
  });
});
