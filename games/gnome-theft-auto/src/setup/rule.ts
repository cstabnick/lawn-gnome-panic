// W4-10a: the returning-player setup rule. Pure: no DOM, no three.js, no save I/O, no app imports.
// Plan: docs/roadmaps/gta-world-fill/wave4/w4-10/plan.md

/** Gap (hours since the last play) at which the place-and-speaker setup starts. */
export const SETUP_GAP_HOURS = 24;
/** Gap at which the "last time" line is added too. */
export const SETUP_LONG_GAP_HOURS = 72;
/** Hard limits for any setup. */
export const SETUP_MAX_LINES = 2;
export const SETUP_MAX_SHOTS = 1;

export type SetupKind = 'none' | 'place-and-speaker' | 'place-speaker-last-time';

export interface SetupInput {
  /** Hours since the last play, or null when unknown (fresh save, bad or future timestamp, dev start). */
  gapHours: number | null;
  finishedQuestThisSession: boolean;
  /** True once any setup has shown this session. */
  shownThisSession: boolean;
  /** The Options toggle (default on). */
  optionOn: boolean;
}

export function setupFor(input: SetupInput): SetupKind {
  const { gapHours, finishedQuestThisSession, shownThisSession, optionOn } = input;
  if (!optionOn || shownThisSession || finishedQuestThisSession) return 'none';
  if (gapHours === null || !Number.isFinite(gapHours) || gapHours < SETUP_GAP_HOURS) return 'none';
  return gapHours >= SETUP_LONG_GAP_HOURS ? 'place-speaker-last-time' : 'place-and-speaker';
}

/** 1 = hand-authored (15 scenes), 2 = derived is enough (23), 3 = other main intros and arrivals,
 *  4 = side quests and city contracts, 5 = legacy-dialogue quests. */
export type SceneTier = 1 | 2 | 3 | 4 | 5;

export type SetupLineKind = 'place-and-speaker' | 'last-time';
export interface SetupLine {
  kind: SetupLineKind;
  /** Where the text comes from: the scene's own `setup` (tier 1) or derived from the world and cast. */
  source: 'authored' | 'derived';
}
export interface SetupLines {
  lines: SetupLine[];
  /** At most one establishing shot; null when none is wanted. */
  shot: 'authored' | 'derived' | null;
}

export interface SetupSceneFacts {
  /** The scene already opens on a wide shot and holds the first line 2 s or more: no extra shot. */
  opensWide?: boolean;
  /** The quest has a "where you left off" line (side quests and city contracts do not). */
  hasLeftOffLine?: boolean;
}

export function setupLinesFor(level: SetupKind, sceneTier: SceneTier, facts: SetupSceneFacts = {}): SetupLines {
  if (level === 'none') return { lines: [], shot: null };
  const source = sceneTier === 1 ? 'authored' : 'derived';
  const lines: SetupLine[] = [{ kind: 'place-and-speaker', source }];
  // Line 2 only for the long gap, and only for quests that have a left-off line; tier 4 never has one.
  const recapOk = level === 'place-speaker-last-time' && sceneTier !== 4 && facts.hasLeftOffLine !== false;
  if (recapOk) lines.push({ kind: 'last-time', source: 'derived' });
  const shot = facts.opensWide ? null : source;
  return { lines: lines.slice(0, SETUP_MAX_LINES), shot };
}
