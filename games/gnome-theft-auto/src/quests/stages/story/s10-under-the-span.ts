// Story row 10: the stages its scenes play on (new ones), and extra quest ids for existing stages' usedBy.
// Row 10 (m10-under-the-span): the scrap heaps of the Underspan yard (new stage), Hogweed's yard under the Unfinished Span
// ('hogweed', E17) and Side-Valve Salvage's bay ('side-valve-bay') for the intro and the outro.
import { cam, mark, type Stage } from '../kit';

export const STAGES: readonly Stage[] = [
  {
    id: 'scrap-bin-alley',
    name: 'The Scrap Heaps, the Underspan yard',
    region: 'dust-flats',
    center: [580, -17],
    radius: 22,
    facing: Math.PI,
    time: 'day',
    built: 'dressed',
    usedBy: ['m10-under-the-span'],
    look: 'Three heaps of scrap in the dust of the Underspan yard, under the Unfinished Span: a big one by the road, a small one by the pedal generator, one on the far side of the big heap.',
    sounds: 'Weld crackle, a pedal generator whirring, traffic thumping over the Skyway.',
    marks: [
      mark('player', [591, -4], [596, -3], 'stand', 'at the big heap, sleeves up'),
      mark('player', [565.5, -29.5], [564.5, -26.5], 'stand', 'at the small heap, reaching in to the elbow'),
      mark('player', [599, -6.5], [596, -3], 'stand', 'on the far side of the big heap, holding a panel up to the light'),
    ],
    cameras: [
      cam('wide', [575, 3, -29], [565, 1.2, -26.5], 'establishing: the small heap by the pedal generator, the yard behind'),
    ],
    walks: [],
    vehicles: [],
    paths: [],
    set: [],
  },
];

/** Existing stage id -> quest ids (this row's) to add to its usedBy. */
export const USES: Readonly<Record<string, readonly string[]>> = {
  'side-valve-bay': ['m10-under-the-span'],
  hogweed: ['m10-under-the-span'],
};
