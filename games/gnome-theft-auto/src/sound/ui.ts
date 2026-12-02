// UI sounds (R1 FX20, D40): the Gnomlet's open tok and tap tick, the call ring, Gnomey Bird's flap and point. All on the
// player SFX path (centred, never positional), short and dry, "a little too earnest" (sound bible). Recipes: recipes/ui.ts.
import { play2d } from './bus';

export type UiSound = 'tablet-open' | 'tablet-close' | 'tap' | 'ring' | 'bird-flap' | 'bird-point' | 'bird-crash';

/** Plays one UI sound now. Safe to call before audio is unlocked or while muted (then it does nothing). */
export function playUiSound(kind: UiSound): void {
  try {
    play2d(`ui-${kind}`);
  } catch {
    // Audio not ready: a missing click is fine.
  }
}
