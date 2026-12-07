// FX07 (D1, GR2): Founders' Green does not exist until #15 (ch1-founders-boot) turns world change W03 on. Before that the
// court and skate blocks are "the condemned blocks" (a squat the regulars run, playable from the start), and every name,
// map label and toast says so. This module is the one switch the map, the toasts and the Gnomlet app read.
import { isChanged } from '../worldChanges/defs';
import { flag } from '../core/flags';

/** The after-name (W03 on). */
export const GREEN_NAME = "Founders' Green";
/** The before-name of the court and skate blocks (W03 off). Lower case: it reads inside a sentence. */
export const CONDEMNED_NAME = 'the condemned blocks';
/** The same, as a map label or a title. */
export const CONDEMNED_LABEL = 'The condemned blocks';

const RECHECK_MS = 1000;
let cached: boolean | null = null;
let checkedAt = -Infinity;

/** `?worldchange=...W03...` forces the Green open (screenshots), like the world-change runtime does. */
function forcedOpen(): boolean {
  try {
    const raw = flag('worldchange', { doc: 'forces the listed world change ids on (comma-separated), for screenshots and checks', kind: 'dev' }) ?? '';
    return raw.split(',').map((s) => s.trim()).includes('W03');
  } catch {
    return false;
  }
}

/** True once W03 is on (the quest save is read at most once a second; safe to call every frame). */
export function greenOpen(now: number = Date.now()): boolean {
  if (cached === null || now - checkedAt >= RECHECK_MS) {
    checkedAt = now;
    cached = forcedOpen() || isChanged('W03');
  }
  return cached;
}

/** The place name for the court and skate blocks now: "Founders' Green" or "the condemned blocks". */
export function greenName(open: boolean = greenOpen()): string {
  return open ? GREEN_NAME : CONDEMNED_NAME;
}

/** Test hook: forget the cached answer. */
export function resetGreenOpenCache(): void {
  cached = null;
  checkedAt = -Infinity;
}
