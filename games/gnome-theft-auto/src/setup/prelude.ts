// W4-10b: the returning-player setup that plays before a quest intro. A tiny SceneScript (one establishing shot, one or
// two caption lines) built from the intro scene's own stage and first speaker, played on the normal director, so its
// Skip button is the one-tap skip and its onDone goes straight to the real scene. Rules live in rule.ts; no new UI.
import type { CamShot, SceneScript, ScriptActor, Step } from '../cutscene/script';
import { introFor } from '../cutscene/castIntros';
import { setupFor, setupLinesFor, type SceneTier } from './rule';

export const SETUP_LINE_MAX = 70;
const LINE_SECONDS = 1.8;
const SHOT_SECONDS = 3.6;

export interface SetupGateDeps {
  /** Hours since the last play, read from gta-position-v1 before it was overwritten; null = unknown. */
  gapHours(): number | null;
  /** The Options toggle "Scene setup" (default on). */
  optionOn(): boolean;
  /** A quest has been finished this session. */
  finishedQuestThisSession(): boolean;
  /** Place text for a world point, e.g. "Old Brick Quarter". */
  placeAt(x: number, z: number): string;
}

export interface SetupInfo {
  /** The intro scene that is about to play. */
  script: SceneScript;
  /** The quest's "where you left off" line (quests/story/previously.ts), when it has one. */
  lastTime?: string;
  tier?: SceneTier;
  /** A world point for the place line when the script has no world speaker (legacy dialogue and contract scenes). */
  at?: [number, number];
  /** Who the scene is about when no actor is on stage; the who-card is introFor(speaker). */
  speaker?: string;
}

export interface SetupGate {
  /** Plays the setup through `play` when the rule says so, then `go`; otherwise just `go`. */
  before(info: SetupInfo, play: (script: SceneScript, done: () => void) => void, go: () => void): void;
  readonly shown: boolean;
}

const clip = (s: string): string => (s.length <= SETUP_LINE_MAX ? s : `${s.slice(0, SETUP_LINE_MAX - 1).trimEnd()}…`);

/** The first actor who is not the player and stands on stage: the one the place and who-card are about. */
function firstSpeaker(script: SceneScript): { id: string; preset?: string; name?: string; at: [number, number]; yaw: number } | null {
  for (const a of script.actors ?? []) {
    if (a.player || a.hidden || a.seatedIn) continue;
    // [x, z] on the ground; flyers give [x, y, z], so the ground position is x and the LAST entry (z).
    const z = a.at.length >= 3 ? (a.at[2] ?? 0) : (a.at[1] ?? 0);
    return { id: a.id, preset: a.preset, name: a.name, at: [a.at[0], z], yaw: a.yaw ?? 0 };
  }
  return null;
}

/** One establishing shot: the scene's own first camera shot in a room; a slow wide dolly onto the speaker outdoors. */
function shotFor(script: SceneScript, sp: ReturnType<typeof firstSpeaker>): CamShot {
  if (script.stage.kind === 'room') {
    for (const st of script.steps) if (st.do === 'cam' && (st.shot.kind === 'cut' || st.shot.kind === 'dolly')) return { ...st.shot, ...(st.shot.kind === 'dolly' ? { s: SHOT_SECONDS } : {}) } as CamShot;
    return { kind: 'dolly', from: [0, 2.2, 6], to: [0, 1.9, 4.2], look: [0, 1.4, -3.4], s: SHOT_SECONDS };
  }
  const [x, z] = sp?.at ?? [0, 0];
  const fx = Math.sin(sp?.yaw ?? 0);
  const fz = Math.cos(sp?.yaw ?? 0);
  return { kind: 'dolly', from: [x + fx * 14, 6, z + fz * 14], to: [x + fx * 10, 4, z + fz * 10], look: [x, 1.2, z], s: SHOT_SECONDS };
}

/** Ids of the actors a shot names (who, toward, over). */
export function shotActorIds(shot: CamShot): string[] {
  const s = shot as { who?: string; toward?: string; over?: string };
  return [s.who, s.toward, s.over].filter((x): x is string => typeof x === 'string');
}

/** The scene's own actor definitions for every id the authored shot names, so a framed speaker exists in the setup. */
function actorsForShot(script: SceneScript, shot: CamShot): ScriptActor[] {
  const out: ScriptActor[] = [];
  for (const id of new Set(shotActorIds(shot))) {
    const a = (script.actors ?? []).find((x) => x.id === id);
    if (a) out.push({ ...a, hidden: false });
  }
  return out;
}

/** The setup scene for `info`, with its text lines; null when there is nothing to show. Pure apart from `placeAt`. */
export function buildSetupScript(info: SetupInfo, lines: ReturnType<typeof setupLinesFor>, placeAt: SetupGateDeps['placeAt']): SceneScript | null {
  if (!lines.lines.length) return null;
  const sp = firstSpeaker(info.script);
  const place = info.script.stage.kind === 'world' && sp ? placeAt(sp.at[0], sp.at[1]) : !sp && info.at ? placeAt(info.at[0], info.at[1]) : '';
  const card = sp ? introFor(sp.preset ?? sp.id, sp.name ? { name: sp.name } : {}) : info.speaker ? introFor(info.speaker) : null;
  const who = card && card.name ? (card.role ? `${card.name}, ${card.role.replace(/\.$/, '')}` : card.name) : !sp && info.speaker ? info.speaker : '';
  const authored = info.script.setup;
  const first = [place, who].filter(Boolean).join('. ');
  const texts: string[] = [];
  for (const l of lines.lines) {
    if (l.kind === 'place-and-speaker' && authored) texts.push(clip(authored.place), clip(authored.card));
    else if (l.kind === 'place-and-speaker' && first) texts.push(clip(first));
    else if (l.kind === 'last-time' && info.lastTime) texts.push(clip(`Last time: ${info.lastTime}`));
  }
  if (!texts.length) return null;
  const steps: Step[] = [{ do: 'cam', shot: authored ? authored.shot : shotFor(info.script, sp), async: true }];
  for (const t of texts) steps.push({ do: 'caption', text: t }, { do: 'wait', s: LINE_SECONDS });
  steps.push({ do: 'caption', text: null });
  return {
    id: `setup-${info.script.id}`,
    stage: info.script.stage,
    ...(authored ? { actors: actorsForShot(info.script, authored.shot) } : {}),
    skippable: true,
    world: 'paused',
    fadeIn: 0.5,
    fadeOut: 0.4,
    steps,
  };
}

export function createSetupGate(deps: SetupGateDeps): SetupGate {
  let shown = false;
  return {
    get shown() { return shown; },
    before(info, play, go) {
      const level = setupFor({
        gapHours: deps.gapHours(),
        finishedQuestThisSession: deps.finishedQuestThisSession(),
        shownThisSession: shown,
        optionOn: deps.optionOn(),
      });
      if (level === 'none') { go(); return; }
      const lines = setupLinesFor(level, info.tier ?? 2, { hasLeftOffLine: !!info.lastTime });
      const script = buildSetupScript(info, lines, deps.placeAt);
      if (!script) { go(); return; }
      shown = true;
      play(script, go);
    },
  };
}

/** Hours between a saved timestamp (ms) and now; null for a missing, zero, non-finite or future timestamp. */
export function gapHoursSince(t: number | null | undefined, now: number = Date.now()): number | null {
  if (typeof t !== 'number' || !Number.isFinite(t) || t <= 0 || t > now) return null;
  return (now - t) / 3_600_000;
}
