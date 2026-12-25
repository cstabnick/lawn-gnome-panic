import { describe, expect, it } from 'vitest';
import type { SceneScript } from '../cutscene/script';
import { SETUP_LINE_MAX, createSetupGate, gapHoursSince, type SetupGateDeps, type SetupInfo } from './prelude';

const intro: SceneScript = {
  id: 'intro-test',
  stage: { kind: 'world' },
  actors: [{ id: 'tansy', preset: 'tansy', at: [10, 20], yaw: 0 }],
  steps: [],
};

const HOUR = 3_600_000;

function makeDeps(over: Partial<{ gapHours: number | null; optionOn: boolean; finished: boolean }> = {}): SetupGateDeps {
  return {
    gapHours: () => (over.gapHours === undefined ? 30 : over.gapHours),
    optionOn: () => (over.optionOn === undefined ? true : over.optionOn),
    finishedQuestThisSession: () => (over.finished ?? false),
    placeAt: () => 'Old Brick Quarter',
  };
}

/** A `play` stub that records each script and keeps its done() so the test can finish it when it chooses. */
function makePlay() {
  const scripts: SceneScript[] = [];
  const dones: Array<() => void> = [];
  const play = (script: SceneScript, done: () => void) => {
    scripts.push(script);
    dones.push(done);
  };
  return { play, scripts, dones };
}

function captionTexts(script: SceneScript): string[] {
  return script.steps.flatMap((s) => (s.do === 'caption' && s.text ? [s.text] : []));
}

describe('createSetupGate', () => {
  it('plays a place-and-speaker setup at a 30 h gap, then goes only after done()', () => {
    const gate = createSetupGate(makeDeps({ gapHours: 30 }));
    const { play, scripts, dones } = makePlay();
    let went = 0;
    const info: SetupInfo = { script: intro };
    gate.before(info, play, () => { went++; });

    expect(scripts).toHaveLength(1);
    const s = scripts[0];
    expect(s.id).toBe('setup-intro-test');
    expect(s.skippable).toBe(true);
    expect(s.steps.filter((st) => st.do === 'cam')).toHaveLength(1);
    const texts = captionTexts(s);
    expect(texts.length).toBeLessThanOrEqual(2);
    for (const t of texts) expect(t.length).toBeLessThanOrEqual(SETUP_LINE_MAX);
    expect(texts[0]).toContain('Old Brick Quarter');
    expect(went).toBe(0);
    dones[0]();
    expect(went).toBe(1);
    expect(gate.shown).toBe(true);
  });

  it('skips the setup on a binge (2 h gap): go runs directly and play is never called', () => {
    const gate = createSetupGate(makeDeps({ gapHours: 2 }));
    const { play, scripts } = makePlay();
    let went = 0;
    gate.before({ script: intro }, play, () => { went++; });
    expect(scripts).toHaveLength(0);
    expect(went).toBe(1);
    expect(gate.shown).toBe(false);
  });

  it('does not play with the option off, even at a 30 h gap', () => {
    const gate = createSetupGate(makeDeps({ gapHours: 30, optionOn: false }));
    const { play, scripts } = makePlay();
    let went = 0;
    gate.before({ script: intro }, play, () => { went++; });
    expect(scripts).toHaveLength(0);
    expect(went).toBe(1);
  });

  it('does not play after a quest finished this session, even at a 100 h gap', () => {
    const gate = createSetupGate(makeDeps({ gapHours: 100, finished: true }));
    const { play, scripts } = makePlay();
    let went = 0;
    gate.before({ script: intro }, play, () => { went++; });
    expect(scripts).toHaveLength(0);
    expect(went).toBe(1);
  });

  it('never shows a second setup in the same session', () => {
    const gate = createSetupGate(makeDeps({ gapHours: 30 }));
    const { play, scripts, dones } = makePlay();
    let went = 0;
    gate.before({ script: intro }, play, () => { went++; });
    dones[0]();
    expect(gate.shown).toBe(true);

    gate.before({ script: intro }, play, () => { went++; });
    expect(scripts).toHaveLength(1);
    expect(went).toBe(2);
  });

  it('a 100 h gap with a left-off line gives two caption lines, the second "Last time: "', () => {
    const gate = createSetupGate(makeDeps({ gapHours: 100 }));
    const { play, scripts } = makePlay();
    gate.before({ script: intro, lastTime: 'Pip found the key.' }, play, () => {});
    const texts = captionTexts(scripts[0]);
    expect(texts).toHaveLength(2);
    expect(texts[1].startsWith('Last time: ')).toBe(true);
  });

  it('a 30 h gap with a left-off line gives one caption line', () => {
    const gate = createSetupGate(makeDeps({ gapHours: 30 }));
    const { play, scripts } = makePlay();
    gate.before({ script: intro, lastTime: 'Pip found the key.' }, play, () => {});
    expect(captionTexts(scripts[0])).toHaveLength(1);
  });

  it('a 100 h gap without a left-off line gives one caption line', () => {
    const gate = createSetupGate(makeDeps({ gapHours: 100 }));
    const { play, scripts } = makePlay();
    gate.before({ script: intro }, play, () => {});
    expect(captionTexts(scripts[0])).toHaveLength(1);
  });

  it('a room-stage script reuses its first cut shot kind', () => {
    const gate = createSetupGate(makeDeps({ gapHours: 30 }));
    const { play, scripts } = makePlay();
    const room: SceneScript = {
      id: 'room-test',
      stage: { kind: 'room', room: 'side-valve' },
      actors: [{ id: 'tansy', preset: 'tansy', at: [0, 0, 0], yaw: 0 }],
      steps: [{ do: 'cam', shot: { kind: 'cut', pos: [0, 1.5, 3], look: 'tansy' } }],
    };
    gate.before({ script: room }, play, () => {});
    const cam = scripts[0].steps.find((st) => st.do === 'cam');
    expect(cam && cam.do === 'cam' ? cam.shot.kind : null).toBe('cut');
  });
});

describe('gapHoursSince', () => {
  const now = 1_800_000_000_000;

  it('is about 30 for a timestamp 30 h old', () => {
    const gap = gapHoursSince(now - 30 * HOUR, now);
    expect(gap).not.toBeNull();
    expect(gap as number).toBeCloseTo(30, 6);
  });

  it('is null for null, zero, NaN and a future timestamp', () => {
    expect(gapHoursSince(null, now)).toBeNull();
    expect(gapHoursSince(undefined, now)).toBeNull();
    expect(gapHoursSince(0, now)).toBeNull();
    expect(gapHoursSince(Number.NaN, now)).toBeNull();
    expect(gapHoursSince(now + HOUR, now)).toBeNull();
  });
});

describe('authored setup block (W4-10e)', () => {
  const shot = { kind: 'cut', at: [1, 2, 3], look: [0, 1, 0] } as unknown as NonNullable<SceneScript['setup']>['shot'];
  it('uses the authored shot and card when the scene has a setup block', () => {
    const p = makePlay();
    createSetupGate(makeDeps()).before({ script: { ...intro, setup: { place: 'Authored Place', shot, card: 'Authored card' } } }, p.play, () => {});
    expect(captionTexts(p.scripts[0])).toEqual(['Authored Place', 'Authored card']);
    expect(p.scripts[0].steps[0]).toMatchObject({ do: 'cam', shot });
  });
  it('falls back to the derived place without one', () => {
    const p = makePlay();
    createSetupGate(makeDeps()).before({ script: intro }, p.play, () => {});
    expect(captionTexts(p.scripts[0])[0]).toContain('Old Brick Quarter');
  });
});
