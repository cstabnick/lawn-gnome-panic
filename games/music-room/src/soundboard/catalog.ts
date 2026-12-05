// Every soundboard sound: the campy set first, then each game's own sound effects.
import { CAMPY_SOUNDS } from './catalogCampy';
import { GAME_SOUNDS_A } from './catalogGamesA';
import { GAME_SOUNDS_B } from './catalogGamesB';
import { GAME_SOUNDS_C } from './catalogGamesC';
import { GTA_SOUNDS } from './catalogGta';
import type { SoundboardSound } from './types';

export const SOUNDS: readonly SoundboardSound[] = [
  ...CAMPY_SOUNDS,
  ...GAME_SOUNDS_A,
  ...GAME_SOUNDS_B,
  ...GAME_SOUNDS_C,
  ...GTA_SOUNDS,
];
