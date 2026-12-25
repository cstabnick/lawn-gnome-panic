// Cutscene script runtime constants: the foley and ambience-bed id lists and the default intro card length. Moved out of
// script.ts (which re-exports them, so importers are unchanged). Its types come back as type-only imports.

import type { ExtraBed, FoleySfx } from './script';

/** Every FoleySfx id, in the order above (cueFoley.ts must have one synth per id). */
export const FOLEY_SFX: readonly FoleySfx[] = [
  'cloth', 'paper', 'pour', 'clink', 'chair', 'keys', 'zip', 'bell', 'crunch', 'creak', 'thunder',
  'gulp', 'tap', 'pop', 'clatter', 'latch', 'squeak', 'shovel', 'flutter', 'static', 'snap', 'rustle',
];
/** Every ExtraBed id (cueBeds.ts must build each). */
export const EXTRA_BEDS: readonly ExtraBed[] = ['snow', 'shore', 'cave', 'market', 'meadow', 'storm', 'office', 'garden'];

/** Default seconds a character intro card holds (the 'intro' step). */
export const INTRO_SECONDS = 3.2;
