// The room's own campy sounds, synthesized in ./campy.ts. One entry per id, in the order of CAMPY_IDS.
import { type CampyId, playCampy } from './campy';
import { CAMPY_GROUP, type SoundboardSound } from './types';

const META: ReadonlyArray<readonly [CampyId, string, string]> = [
  ['sad-trombone', 'Sad Trombone', '🎺'],
  ['rimshot', 'Ba-Dum-Tss', '🥁'],
  ['slide-whistle-up', 'Slide Whistle Up', '⬆️'],
  ['slide-whistle-down', 'Slide Whistle Down', '⬇️'],
  ['boing', 'Boing', '🌀'],
  ['kazoo-fanfare', 'Kazoo Fanfare', '🎉'],
  ['duck-quack', 'Duck Call', '🦆'],
  ['air-horn', 'Air Horn', '📯'],
  ['wolf-whistle', 'Wolf Whistle', '😙'],
  ['crickets', 'Awkward Crickets', '🦗'],
  ['dun-dun-dunn', 'Dun Dun DUNNN', '😱'],
  ['ta-da', 'Ta-Da!', '✨'],
  ['cuckoo', 'Cuckoo Clock', '🕰️'],
  ['squeaky-toy', 'Squeaky Toy', '🧸'],
  ['whoopee', 'Whoopee Cushion', '💨'],
  ['drumroll', 'Drumroll Please', '🥁'],
  ['applause', 'Applause', '👏'],
  ['record-scratch', 'Record Scratch', '💿'],
  ['wrong-buzzer', 'Wrong Answer', '❌'],
  ['ding-ding', 'Correct!', '🔔'],
  ['harp-gliss', 'Dream Sequence', '🌈'],
  ['spooky-theremin', 'Spooky Theremin', '👻'],
  ['banana-slip', 'Banana Slip', '🍌'],
  ['gnome-giggle', 'Gnome Giggle', '🍄'],
];

export const CAMPY_SOUNDS: readonly SoundboardSound[] = META.map(([id, title, icon]) => ({
  id: `${CAMPY_GROUP}:${id}`,
  group: CAMPY_GROUP,
  groupName: 'Campy Classics',
  title,
  icon,
  load: () => Promise.resolve(() => playCampy(id)),
}));
