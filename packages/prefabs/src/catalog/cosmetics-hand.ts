// Achievement cosmetics (hand slot): one new item per achievement that used to share a prefab. See docs/cosmetics.md.
import type { PrefabDef } from '../types';

export const COSMETICS_HAND: PrefabDef[] = [
  {
    id: 'camp-bugle', name: 'Camp Bugle', category: 'trinket', uses: ['hold'],
    grip: [0, 0.12, 0],
    tags: ['bugle', 'horn', 'camp', 'brass', 'trumpet', 'reveille', 'hand', 'reward'], emoji: [],
    about: 'Music Room: the Camp Bugle, a brass bugle held upright by its tube, with a flared bell at the top and a red tassel on the tube. Plain colours, no tint. Achievement reward for Camp Counselor.',
    examine: [
      'A brass bugle with a tube as long as a gnome\'s arm and a flared bell at the top, a red tassel hanging from the bend.',
      'Camp saying: the bugle wakes the campers at dawn, and the campers wake the bugle back, which is why it has a dent.',
      'Tip: hold it by the tube, not the bell. The bell is where the sound comes out, and where the spit goes.',
      'Joke: the bugle plays exactly one tune, and every gnome at camp swears it is a different one.',
      'The tassel was red once. Years of being carried up hills have turned it the colour of a well-loved campfire.',
    ],
    parts: [
      { s: 'cyl', d: [0.014, 0.014, 0.32], at: [0, 0.16, 0], c: 'brass', seg: 8 },                  // tube (min.y = 0)
      { s: 'cyl', d: [0.018, 0.018, 0.02], at: [0, 0.27, 0], c: 'gold', seg: 8 },                   // collar
      { s: 'cone', d: [0.07, 0.16], at: [0, 0.4, 0], rot: [180, 0, 0], c: 'brass', seg: 10 },       // bell, mouth up
      { s: 'cyl', d: [0.07, 0.07, 0.01], at: [0, 0.485, 0], c: 'gold', seg: 10 },                   // bell rim
      { s: 'box', d: [0.03, 0.04, 0.005], at: [0.02, 0.2, 0.016], c: 'red' },                        // tassel
    ],
  },
];
