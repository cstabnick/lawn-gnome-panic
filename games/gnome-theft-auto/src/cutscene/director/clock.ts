// Pure scene-clock rules: the mount gate and the fade curve. No THREE, no DOM. Moved verbatim from director.ts (epic 9).

/** The part of a mount the clock needs: a mount step's end is a gate until the sequence is done. */
export interface GatedMount { done: boolean; end: number }

/** A mount step's end is a gate: the clock waits for the real mount sequence to finish. */
export function gate(clock: number, mounts: Iterable<GatedMount>, next: number): number {
  let n = next;
  for (const m of mounts) {
    if (!m.done) n = Math.min(n, Math.max(clock, m.end - 0.001));
  }
  return Math.max(clock, n);
}

/** The phase fade (0 clear .. 1 black) for a fade-in or fade-out; 0 in every other phase. */
export function fadePhase(phase: 'off' | 'in' | 'play' | 'out' | 'after', phaseT: number, fadeIn: number, fadeOut: number): number {
  let phaseFade = 0;
  if (phase === 'in') phaseFade = 1 - phaseT / fadeIn;
  else if (phase === 'out') phaseFade = phaseT / fadeOut;
  return phaseFade;
}
