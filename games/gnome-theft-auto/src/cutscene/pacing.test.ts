// The pacing checker over every registered scene (pacing.ts). A scene in PACING_BASELINE (not yet re-directed) is only
// reported; every other scene must have no unwaived fault. `npm run cutscene-report -w games/gnome-theft-auto` prints the
// full report grouped by re-direction lane (direction/lanes.md).
import { describe, expect, it } from 'vitest';
import { installFakeDom } from '../testing/fakeDom';
import type { SceneScript, StageEnv } from './script';
import { compile, sampleFrame } from './timeline';
import { lineTiming } from './textSpeed';

installFakeDom();
const g = globalThis as Record<string, unknown>;
if (!g.window) g.window = { addEventListener: () => {}, removeEventListener: () => {} };
const { checkPacing, countByCode, formatPacing, formatTally, inBaseline, keyFrameFaults, lineIndex, PACING, framing, tallyShots } = await import('./pacing');
const { PACING_BASELINE } = await import('./pacing.baseline');
const { LANES, laneOf, sceneUses } = await import('./lanes');
const { coverage } = await import('./direct');
const { envFor } = await import('./check');
const { SCENES } = await import('./scenes/index');
const { QUESTS } = await import('../quests/defs');

const uses = sceneUses(QUESTS);
const all = Object.values(SCENES);
const index = lineIndex(all);
const results = all.map((s) => checkPacing(s, envFor(s), { kindHint: uses.get(s.id)?.kind, lines: index }));
const byId = new Map(results.map((r) => [r.id, r]));
const tallies = new Map(all.map((s) => [s.id, tallyShots(s)] as const));
const keyFrames = new Map(all.map((s) => [s.id, keyFrameFaults(s, envFor(s))] as const));
/**
 * GR6 (FX05): the scenes whose key frames were re-shot must keep every close line and intro card on a face. Every other
 * scene is only reported (the act epics add theirs here as they re-shoot them).
 */
const KEY_FRAME_STRICT = new Set([
  // FX22: every act I-II scene (rows 1-35).
  'asphalt-intro', 'asphalt-mid', 'asphalt-outro', 'ch3-salvage-raid-p1-intro', 'ch3-salvage-raid-p1-mid',
  'ch3-salvage-raid-p2-intro', 'ch3-salvage-raid-p2-mid', 'compost-forge', 'dew-run-intro', 'dew-run-outro',
  'diner-route-south-intro', 'diner-route-south-mid', 'diner-route-south-outro', 'dons-cigars-intro',
  'dons-cigars-mid', 'dons-cigars-outro', 'dress-rehearsal-intro', 'dress-rehearsal-outro', 'even-estates-intro',
  'even-estates-mid', 'even-estates-outro', 'first-contract-intro', 'first-contract-outro',
  'm17-the-dew-buyer-intro', 'm17-the-dew-buyer-mid', 'm17-the-dew-buyer-outro', 'm19-squall-box-forecast-intro',
  'm19-squall-box-forecast-outro', 'm22-off-air-intro', 'm22-off-air-outro', 'm24-the-burrow-door-intro',
  'm24-the-burrow-door-outro', 'm25-one-leg-to-stand-on-intro', 'm25-one-leg-to-stand-on-mid',
  'm25-one-leg-to-stand-on-outro', 'm26-the-knot-hole-intro', 'm26-the-knot-hole-mid', 'm26-the-knot-hole-outro',
  'm27-heap-of-trouble-intro', 'm27-heap-of-trouble-outro', 'm28-sibling-rivalry-intro', 'm28-sibling-rivalry-mid',
  'm28-sibling-rivalry-outro', 'm29-the-kicked-board-intro', 'm29-the-kicked-board-mid',
  'm29-the-kicked-board-outro', 'm30-cams-big-night-intro', 'm30-cams-big-night-mid', 'm30-cams-big-night-outro',
  'm31-granny-cracks-intro', 'm31-granny-cracks-mid', 'm31-granny-cracks-outro', 'm32-driftwoods-chart-intro',
  'm32-driftwoods-chart-mid', 'm32-driftwoods-chart-outro', 'm33-the-bench-lock-intro', 'm33-the-bench-lock-mid',
  'm33-the-bench-lock-outro', 'mowers-keepers-intro', 'mowers-keepers-outro', 'parade-permits-intro',
  'prologue-intro', 'prologue-outro', 'quarter-inch-gate', 'quarter-inch-intro', 'quarter-inch-mid',
  'quarter-inch-outro', 'roof-on-credit-intro', 'roof-on-credit-mid', 'roof-on-credit-outro', 'salvage-raid-intro',
  'sprinkler-intro', 'sprinkler-outro', 'sweepers-wages-intro', 'sweepers-wages-mid', 'sweepers-wages-outro',
  'tablet-intro', 'tablet-outro', 'tax-break-in-intro', 'tax-break-in-outro', 'two-coat-handover', 'two-coat-intro',
  'two-coat-outro', 'under-the-span-intro', 'under-the-span-mid', 'under-the-span-outro', 'vesper-diner',
  'vespers-offer-intro',
  'drainpipe-court-intro', 'drainpipe-court-mid', 'drainpipe-court-outro',
  'founders-boot-intro', 'founders-boot-outro',
  'm21-penthouse-viewing-intro', 'm21-penthouse-viewing-gate', 'm21-penthouse-viewing-mid', 'm21-penthouse-viewing-outro', 'm21-penthouse-viewing-outro-table',
  'm34-forty-seven-wrenches-intro', 'm34-forty-seven-wrenches-mid', 'm34-forty-seven-wrenches-outro',
  'm39-couch-surfing-intro', 'm39-couch-surfing-mid', 'm39-couch-surfing-outro',
  'm41-pinwheel-ridge-intro', 'm41-pinwheel-ridge-mid', 'm41-pinwheel-ridge-outro',
  'm43-saltbucket-boardwalk-intro', 'm43-saltbucket-boardwalk-mid', 'm43-saltbucket-boardwalk-outro',
  'm44-the-bathtub-queen-intro', 'm44-the-bathtub-queen-mid', 'm44-the-bathtub-queen-outro',
  'm46-starfall-at-the-anthill-p1-intro', 'm46-starfall-at-the-anthill-p2-intro', 'm46-starfall-at-the-anthill-p2-outro',
  'm46-starfall-at-the-anthill-p3-intro', 'm46-starfall-at-the-anthill-p3-outro', 'm46-starfall-at-the-anthill-intro',
  'm46-starfall-at-the-anthill-mid', 'm46-starfall-at-the-anthill-outro',
  'm50-trellisdown-tasting-intro', 'm50-trellisdown-tasting-mid', 'm50-trellisdown-tasting-outro',
  'm52-the-test-cut-p1-intro', 'm52-the-test-cut-p1-mid', 'm52-the-test-cut-p2-intro', 'm52-the-test-cut-p2-outro',
  'm52-the-test-cut-p3-intro', 'm52-the-test-cut-p3-outro', 'm52-the-test-cut-intro', 'm52-the-test-cut-outro',
  // FX23 (act III): the scenes it re-blocked for close shots.
  'kiln-resin-intro', 'kiln-resin-outro', 'tundra-intro', 'tundra-outro', 'm46-starfall-at-the-anthill-field',
  'm37-snowdrop-slope-intro', 'm37-snowdrop-slope-mid', 'm37-snowdrop-slope-outro', 'm38-pail-pond-intro', 'm38-pail-pond-outro',
  'm40-the-capwood-run-intro', 'm40-the-capwood-run-outro', 'm42-rutbottom-impound-intro', 'm42-rutbottom-impound-outro',
  'm45-rootwell-admissions-intro', 'm45-rootwell-admissions-mid', 'm47-hedgeworth-links-intro', 'm47-hedgeworth-links-outro',
  'm48-the-groundskeepers-secret-intro', 'm48-the-groundskeepers-secret-mid', 'm48-the-groundskeepers-secret-outro',
  'm49-loamdeep-intro', 'm49-loamdeep-outro', 'm51-the-flock-stands-intro', 'm51-the-flock-stands-outro',
  'all-hats-p1-intro', 'all-hats-p1-toll', 'all-hats-p1-cut', 'all-hats-p1-outro', 'all-hats-p2-intro', 'all-hats-p2-gap', 'all-hats-p2-outro',
  'all-hats-p3-intro', 'all-hats-p3-outro', 'all-hats-p4-intro', 'all-hats-p4-roots', 'all-hats-p4-guard', 'all-hats-outro',  // FX24: the rest of act IV and the finale.
  'cams-cell-intro', 'cams-cell-mid', 'cams-cell-outro', 'cams-cell-outro-left', 'countess-relents-intro',
  'countess-relents-mid', 'countess-relents-outro', 'diggs-medal-intro', 'diggs-medal-outro', 'diggs-medal-shed',
  'even-cut-hat', 'even-cut-intro', 'even-cut-jam', 'even-cut-p1-intro', 'even-cut-p1-outro', 'even-cut-p2-intro',
  'even-cut-p2-outro', 'even-cut-p3-intro', 'even-cut-p3-outro', 'even-cut-outro', 'even-cut-outro-a',
  'even-cut-outro-a-left', 'even-cut-outro-b', 'even-cut-outro-b-left', 'four-taps-intro', 'four-taps-mid',
  'four-taps-outro', 'heist-board-caravan', 'heist-board-intro', 'heist-board-outro', 'm58-the-reeves-barn-intro',
  'm58-the-reeves-barn-outro', 'm60-the-moles-dig-intro', 'm60-the-moles-dig-mid', 'm60-the-moles-dig-outro',
  'm66-porcelain-hearts-intro', 'm66-porcelain-hearts-mid', 'm66-porcelain-hearts-outro',
  'm67-emergency-assessment-intro', 'm67-emergency-assessment-mid', 'm67-emergency-assessment-outro',
  'm68-lights-out-intro', 'm68-lights-out-mid', 'm68-lights-out-outro', 'm69-the-combine-wakes-intro',
  'm69-the-combine-wakes-mid', 'm69-the-combine-wakes-outro', 'mortar-for-a-mower-fit', 'mortar-for-a-mower-intro',
  'mortar-for-a-mower-outro', 'runway-intro', 'sandpit-drop-intro', 'sandpit-drop-outro', 'spade-truce-intro',
  'spade-truce-outro',
  // GR6 side scenes re-blocked for the face (FX08): the speaker's facing side, the Last Tube restage of Tessie.
  'sq-castaway-drydock-intro', 'sq-castaway-drydock-outro', 'sq-porcelain-blues-intro', 'sq-porcelain-blues-outro',
  'sq-fescue-fugitive-hollow', 'sq-big-lou-embargo-intro', 'sq-grid-truthers-intro', 'sq-mulch-pyramid-intro',
  'sq-porcelain-support-intro', 'sq-tessie-intro', 'sq-tessie-tabloid', 'sq-hose-revolt-intro',
]);

// npm sets npm_lifecycle_event to the script's name: the report prints for `npm run cutscene-report` (or CUTSCENE_REPORT=1).
const env = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {};
const wantReport = env.npm_lifecycle_event === 'cutscene-report' || !!env.CUTSCENE_REPORT;

function report(): string {
  const out: string[] = ['', '=== Cutscene pacing report (direction/bible.md; thresholds in src/cutscene/pacing.ts PACING) ==='];
  const totals: string[] = [];
  for (const lane of LANES) {
    const ids = all.map((s) => s.id).filter((id) => laneOf(id, uses.get(id)) === lane);
    ids.sort((a, b) => (uses.get(a)?.order ?? 1e9) - (uses.get(b)?.order ?? 1e9));
    const rs = ids.map((id) => byId.get(id)!);
    const n = rs.reduce((k, r) => k + r.faults.length, 0);
    totals.push(`${lane.padEnd(8)} ${String(rs.length).padStart(3)} scenes  ${String(n).padStart(4)} faults  ${rs.filter((r) => inBaseline(r.id, PACING_BASELINE)).length} in baseline`);
    out.push('', `--- ${lane}: ${rs.length} scenes, ${n} faults ---`);
    for (const r of rs) {
      out.push(`${inBaseline(r.id, PACING_BASELINE) ? '[baseline] ' : '[directed] '}${formatPacing(r)}`, formatTally(tallies.get(r.id)!));
    }
  }
  // GR6 key frames (pacing.ts keyFrameFaults): close lines and intro cards that hide the face.
  out.push('', '=== Key frames (GR6: close lines and intro cards show the face) ===');
  const kf = all.map((s) => [s.id, keyFrames.get(s.id)!] as const).filter(([, f]) => f.length > 0);
  for (const [id, fs] of kf) {
    out.push(`${KEY_FRAME_STRICT.has(id) ? '[strict] ' : ''}${id}: ${fs.length} key-frame fault(s)`);
    for (const f of fs) out.push(`    t=${f.t.toFixed(1).padStart(5)}  ${f.code.padEnd(16)} ${f.detail}${f.text ? `  "${f.text.length > 50 ? `${f.text.slice(0, 47)}...` : f.text}"` : ''}`);
  }
  if (kf.length === 0) out.push('(none)');
  const codes = Object.entries(countByCode(results)).sort((a, b) => b[1] - a[1]).map(([c, k]) => `${c} ${k}`).join(', ');
  out.push('', '=== Totals ===', ...totals, `By code: ${codes}`);
  const monotone = all.filter((s) => tallies.get(s.id)!.monotone).map((s) => s.id);
  const thin = all.filter((s) => { const t = tallies.get(s.id)!; return t.sound.sfx + t.sound.stingers < 2; }).map((s) => s.id);
  out.push('', '=== Variety ===', ...(monotone.length ? monotone : ['(none)']));
  out.push('', '=== Sound ===', ...(thin.length ? thin : ['(none)']), '');
  return out.join('\n');
}

describe('pacing checker', () => {
  it('report', () => {
    if (wantReport) (globalThis as { process?: { stdout: { write(s: string): void } } }).process?.stdout.write(`${report()}
`);
    expect(results.length).toBe(all.length);
  });

  it.each(all.filter((s) => !inBaseline(s.id, PACING_BASELINE)).map((s) => [s.id] as const))(
    '%s (re-directed) has no unwaived pacing fault', (id) => {
      const r = byId.get(id)!;
      expect(r.faults.length === 0 ? `${id}: OK` : formatPacing(r)).toBe(`${id}: OK`);
    },
  );

  it('every baseline entry is a real scene that still has faults (remove it from the baseline once it passes)', () => {
    const stale: string[] = [];
    for (const b of PACING_BASELINE) {
      if (b.endsWith('*')) continue;
      const r = byId.get(b);
      if (!r) stale.push(`${b}: no such scene`);
      else if (r.faults.length === 0) stale.push(`${b}: passes now, remove it from pacing.baseline.ts`);
    }
    expect(stale).toEqual([]);
  });

  it('GR6: the strict scenes are real scenes', () => {
    expect([...KEY_FRAME_STRICT].filter((id) => !SCENES[id])).toEqual([]);
  });

  it.each([...KEY_FRAME_STRICT].filter((id) => SCENES[id]).map((id) => [id] as const))(
    '%s (GR6) shows the face on every close line and intro card', (id) => {
      const fs = keyFrames.get(id)!;
      expect(fs.map((f) => `t=${f.t.toFixed(1)} ${f.code}: ${f.detail}${f.text ? ` "${f.text}"` : ''}`)).toEqual([]);
    },
  );

  it('every waiver says why', () => {
    const bad = all.flatMap((s) => (s.direction?.waive ?? []).filter((w) => w.why.trim().length < 4).map((w) => `${s.id}: ${w.code}`));
    expect(bad).toEqual([]);
  });
});

// ---- The rules on small made-up scenes -------------------------------------------------------------------------------

const flat: StageEnv = { ground: () => 0 };
const room = (steps: SceneScript['steps'], extra: Partial<SceneScript> = {}): SceneScript => ({
  id: 'test-arrival',
  stage: { kind: 'room', room: 'mulch-club' },
  actors: [
    { id: 'a', at: [-1, 0], yaw: Math.PI / 2, scale: 1 },
    { id: 'b', at: [1, 0], yaw: -Math.PI / 2, scale: 1 },
  ],
  steps,
  ...extra,
});
const codes = (s: SceneScript): string[] => checkPacing(s, flat).faults.map((f) => f.code);

describe('pacing rules', () => {
  it('a well-covered exchange passes', () => {
    const c = coverage('a', 'b');
    const s = room([
      { do: 'cam', shot: c.single('a') },
      { do: 'say', who: 'a', text: 'You took the mower.' },
      { do: 'cam', shot: c.single('b') },
      { do: 'say', who: 'b', text: 'I borrowed it with intent.' },
      { do: 'cam', shot: c.ots('a') },
      { do: 'say', who: 'a', text: 'Bring it back.' },
    ]);
    expect(codes(s)).toEqual([]);
  });

  it('coverage keeps every shot on one side of the line', () => {
    for (const side of [1, -1] as const) {
      const c = coverage('a', 'b', side);
      const signs = [c.single('a'), c.single('b'), c.ots('a'), c.ots('b')].map((shot) => {
        const f = sampleFrame(compile(room([{ do: 'cam', shot }, { do: 'wait', s: 1 }]), lineTiming('normal')), 0.5, flat);
        return Math.sign(f.camera.pos[2]);
      });
      expect(new Set(signs).size).toBe(1);
    }
  });

  it('frames a frame shot at its size', () => {
    const tl = compile(room([{ do: 'cam', shot: { kind: 'frame', who: 'a', size: 'cu' } }, { do: 'wait', s: 1 }]), lineTiming('normal'));
    const f = sampleFrame(tl, 0.5, flat);
    const fr = framing(f.camera, f.actors.a);
    expect(fr.inFrame).toBe(true);
    expect(fr.fill).toBeGreaterThan(1.2);
  });

  it('flags long lines, monologues, narration, flash and dead shots, dead air', () => {
    const s = room([
      { do: 'cam', shot: { kind: 'frame', who: 'a', size: 'ws' } },
      { do: 'cam', shot: { kind: 'frame', who: 'a', size: 'ms' } },
      { do: 'say', who: 'Narrator', text: 'It was a dark and stormy night in Turfton.' },
      { do: 'say', who: 'Narrator', text: 'Again.' },
      { do: 'say', who: 'a', text: 'One two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen.' },
      { do: 'say', who: 'a', text: 'Two.' },
      { do: 'say', who: 'a', text: 'Three.' },
      { do: 'say', who: 'a', text: 'Four.' },
      { do: 'wait', s: 4 },
      { do: 'cam', shot: { kind: 'frame', who: 'b', size: 'ms' } },
      { do: 'wait', s: 0.3 },
      { do: 'cam', shot: { kind: 'frame', who: 'a', size: 'ms' } },
      { do: 'say', who: 'a', text: 'Done.' },
    ]);
    const c = codes(s);
    for (const k of ['dead-shot', 'opens-on-narration', 'narration', 'line-long', 'speaker-run', 'lines-per-shot', 'dead-air', 'shot-short']) {
      expect(c, k).toContain(k);
    }
  });

  it('flags a speaker out of frame, too small, a cut mid-line and a jump across the line', () => {
    const c = coverage('a', 'b', 1);
    const flip = coverage('a', 'b', -1);
    const s = room([
      { do: 'cam', shot: { kind: 'frame', who: 'b', size: 'cu' } },
      { do: 'say', who: 'a', text: 'I am talking but you are looking at him, and he is not even listening to me.', async: true },
      { do: 'wait', s: 1.2 },
      { do: 'cam', shot: { kind: 'frame', who: 'a', size: 'ws', toward: 'b' } },
      { do: 'wait', s: 3 },
      { do: 'cam', shot: c.single('a') },
      { do: 'say', who: 'a', text: 'Now on this side.' },
      { do: 'cam', shot: flip.single('b') },
      { do: 'say', who: 'b', text: 'And now the other.' },
    ]);
    const k = codes(s);
    for (const code of ['speaker-unseen', 'line-outruns-shot', 'crosses-line']) expect(k, code).toContain(code);
    const small = room([{ do: 'cam', shot: { kind: 'frame', who: 'a', size: 'ws' } }, { do: 'say', who: 'a', text: 'Can anyone see me?' }]);
    expect(codes(small)).toContain('speaker-small');
  });

  it('honours a waiver with a reason', () => {
    const s = room([{ do: 'cam', shot: { kind: 'frame', who: 'a', size: 'ws' } }, { do: 'say', who: 'a', text: 'Can anyone see me?' }],
      { direction: { waive: [{ code: 'speaker-small', why: 'lost in the crowd on purpose' }] } });
    const r = checkPacing(s, flat);
    expect(r.faults.map((f) => f.code)).not.toContain('speaker-small');
    expect(r.waived.map((f) => f.code)).toContain('speaker-small');
  });

  it('keeps its numbers in one place', () => {
    expect(PACING.lineWordsMax).toBeGreaterThan(PACING.lineWordsTarget);
  });
});

describe('shot tally', () => {
  const cam = (size: 'cu' | 'ms') => ({ do: 'cam' as const, shot: { kind: 'frame' as const, who: 'a', size } });
  it('three identical frame cams in a row are monotone', () => {
    const t = tallyShots(room([cam('cu'), cam('cu'), cam('cu')]));
    expect(t.longestRun).toBe(3);
    expect(t.monotone).toBe(true);
  });
  it('alternating sizes are not monotone', () => {
    const t = tallyShots(room([cam('cu'), cam('ms'), cam('cu'), cam('ms')]));
    expect(t.monotone).toBe(false);
    expect(t.longestRun).toBe(1);
  });
  it('a say with sfx counts as one sfx', () => {
    const t = tallyShots(room([{ do: 'say', who: 'a', text: 'Hi there.', sfx: 'punch' }]));
    expect(t.sound.sfx).toBe(1);
    expect(formatTally(t)).toContain('sfx 1');
  });
});
