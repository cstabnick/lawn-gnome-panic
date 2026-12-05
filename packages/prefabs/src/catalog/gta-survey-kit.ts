// Gnome Theft Auto (FX07, D2): the Even-Estates sites before the build (survey pegs and string, the Levelright tripod, PLOT ACQUIRED) and after it.
import type { PrefabDef } from '../types';

const BEIGE = 0xd9c8a5;
const FLAG = 0xff6a1a;

export const GTA_SURVEY_KIT: readonly PrefabDef[] = [
  {
    id: 'survey-peg', name: 'Survey Peg', category: 'prop', uses: ['place'],
    tags: ['peg', 'stake', 'survey', 'surveyor', 'marker', 'flag', 'orange', 'plot', 'levelright', 'even-estates', 'site', 'gta'], emoji: [],
    about: 'Gnome Theft Auto: a surveyor\'s peg, a wooden stake about 0.5 tall with a small orange flag at the tip. Marks a corner of a plot. Plain colours.',
    examine: [
      'A short wooden stake hammered into the lawn, with a scrap of orange cloth on top so nobody can say they did not see it.',
      'Levelright saying: a peg in the ground is a house in the air, and a house in the air is only a matter of time and beige.',
      'Tip: do not pull the peg. A pulled peg is a plot that has changed its mind, and the foreman has not been told.',
      'Joke: the peg has been in the same spot for longer than the grass around it, and the grass has started to take it personally.',
      'On the side of the stake, in pencil: PLOT. Under it, smaller: STILL PLOT.',
    ],
    parts: [
      { s: 'box', d: [0.05, 0.5, 0.05], at: [0, 0.25, 0], c: 'wood-light' },                           // stake
      { s: 'box', d: [0.11, 0.08, 0.012], at: [0.08, 0.45, 0], c: FLAG },                              // flag
      { s: 'box', d: [0.05, 0.05, 0.05], at: [0, 0.525, 0], c: 'wood-dark' },                          // tip
    ],
  },
  {
    id: 'survey-string-line', name: 'Survey String Line', category: 'prop', uses: ['place'],
    tags: ['string', 'line', 'survey', 'pegs', 'twine', 'plot', 'boundary', 'yellow', 'levelright', 'even-estates', 'site', 'gta'], emoji: [],
    footprint: { r: 2, h: 0.5 },
    about: 'Gnome Theft Auto: a yellow string pulled tight between two survey pegs 4 long, about 0.45 above the ground. Marks a plot edge. Plain colours.',
    examine: [
      'A bright yellow string pulled tight between two pegs, four long, so a house knows exactly where to stand and where not to.',
      'Levelright saying: a line is straight until somebody trips on it, and then it is a lesson in the importance of a straight line.',
      'Tip: step over the string, not through it. It is only twine, but the plot behind it has been paid for.',
      'Joke: the string has never sagged. The foreman checks it every morning with a spirit level, and every morning the level apologises.',
      'Somebody has tied a tiny bow at one peg. It is the only crooked thing on the whole plot, and it has been left alone on purpose.',
    ],
    parts: [
      { s: 'box', d: [0.05, 0.5, 0.05], at: [-2, 0.25, 0], c: 'wood-light' },                          // peg
      { s: 'box', d: [0.11, 0.08, 0.012], at: [-1.92, 0.45, 0], c: FLAG },                              // flag
      { s: 'box', d: [0.05, 0.5, 0.05], at: [2, 0.25, 0], c: 'wood-light' },                            // peg
      { s: 'box', d: [0.11, 0.08, 0.012], at: [2.08, 0.45, 0], c: FLAG },                               // flag
      { s: 'box', d: [3.95, 0.012, 0.012], at: [0, 0.4, 0], c: 'yellow' },                              // string
    ],
  },
  {
    id: 'survey-tripod', name: 'Levelright Survey Tripod', category: 'prop', uses: ['place'],
    tags: ['tripod', 'theodolite', 'survey', 'surveyor', 'level', 'scope', 'yellow', 'instrument', 'levelright', 'even-estates', 'site', 'gta'], emoji: [],
    footprint: { r: 0.7, h: 1.7 },
    about: 'Gnome Theft Auto: a Levelright survey tripod about 1.7 tall: three yellow legs and a dark theodolite head with a small scope. Plain colours.',
    examine: [
      'Three yellow legs holding up a dark brass-and-iron box with a small spyglass on top, pointed at a spot on the lawn that is not special.',
      'Levelright saying: look through the glass and the world is level, and if it is not level, move the world.',
      'Tip: the scope is aimed at the next plot. Do not stand in front of it. The plot would have to be re-measured, and it is very tired.',
      'Joke: it has measured the lawn four hundred times and the lawn has never once been the same length twice, which Levelright blames on the lawn.',
      'A brass plate on the head reads LEVELRIGHT, and underneath, in a hand that has had a long week: LEVEL ENOUGH.',
    ],
    parts: [
      { s: 'cyl', d: [0.018, 0.024, 1.52], at: [0, 0.725, -0.315], rot: [18, 0, 0], c: 'yellow', seg: 6 },   // leg back
      { s: 'cyl', d: [0.018, 0.024, 1.52], at: [0.315, 0.725, 0.1], rot: [0, 0, 18], c: 'yellow', seg: 6 }, // leg right
      { s: 'cyl', d: [0.018, 0.024, 1.52], at: [-0.315, 0.725, 0.1], rot: [0, 0, -18], c: 'yellow', seg: 6 }, // leg left
      { s: 'cyl', d: [0.12, 0.12, 0.05], at: [0, 1.46, 0], c: 'iron-dark', seg: 8 },                       // mounting plate
      { s: 'box', d: [0.2, 0.22, 0.14], at: [0, 1.6, 0], c: 'iron-dark' },                                 // theodolite body
      { s: 'cyl', d: [0.045, 0.045, 0.34], at: [0, 1.66, 0.08], rot: [90, 0, 0], c: 'iron', seg: 8 },       // scope
      { s: 'cyl', d: [0.06, 0.06, 0.04], at: [0, 1.66, 0.26], rot: [90, 0, 0], c: 'glass', seg: 8 },       // lens
      { s: 'box', d: [0.06, 0.04, 0.012], at: [0, 1.6, 0.076], c: 'brass' },                               // brass plate
      { s: 'box', d: [0.04, 0.06, 0.04], at: [0, 1.76, -0.02], c: 'blue' },                                // level bubble housing
    ],
  },
  {
    id: 'plot-board', name: 'Plot Acquired Board', category: 'prop', uses: ['place'],
    tags: ['board', 'sign', 'notice', 'plot', 'acquired', 'beige', 'posts', 'thorne', 'even-estates', 'site', 'gta'], emoji: [],
    footprint: { r: 1.6, h: 2.7 },
    about: 'Gnome Theft Auto: a blank beige board 3 by 1.6 on two dark posts, about 2.8 tall. The game prints the notice on its +z face. Plain colours.',
    examine: [
      'A big beige board on two dark posts, put up by the road so the plot knows who owns it before it has been asked.',
      'Thorne saying: a lawn that has been acquired is a lawn that has been improved, and a lawn that has been improved is a lawn that is quiet.',
      'Tip: the board faces the road, not the plot. The plot has no say in what is written about it, and is used to that.',
      'Joke: the board went up the day the plot was acquired. The plot found out about it three weeks later, from the board.',
      'Somebody has scratched a small daisy into the bottom corner. It has been painted over twice and keeps coming back.',
    ],
    parts: [
      { s: 'box', d: [0.12, 2.7, 0.12], at: [-1.3, 1.35, -0.08], c: 'wood-dark' },                         // post
      { s: 'box', d: [0.12, 2.7, 0.12], at: [1.3, 1.35, -0.08], c: 'wood-dark' },                          // post
      { s: 'box', d: [3.16, 1.76, 0.05], at: [0, 2.0, -0.02], c: 'wood' },                                 // frame
      { s: 'box', d: [3.0, 1.6, 0.08], at: [0, 2.0, 0], c: BEIGE },                                        // board
    ],
  },
  {
    id: 'site-flood-lamp', name: 'Site Flood Lamp', category: 'prop', uses: ['place'],
    tags: ['flood', 'lamp', 'floodlight', 'light', 'post', 'night', 'site', 'building', 'hoarding', 'warm', 'levelright', 'even-estates', 'gta'], emoji: [],
    footprint: { r: 0.5, h: 3.4 },
    about: 'Gnome Theft Auto: a building-site flood lamp, a dark pole about 3.4 tall with a tilted lamp head whose lens glows warm yellow. Plain colours; the glow is emissive, no light source.',
    examine: [
      'A tall dark pole with a square lamp head tipped down at the yard, and a lens the colour of weak tea that glows from dusk to whenever the foreman remembers.',
      'Site saying: a lit site is a safe site, and a safe site is one where nobody has yet been asked what is being built.',
      'Tip: do not stare into the lens. It is not that bright, but it is very sure of itself.',
      'Joke: the lamp lights the same square of yard every night, and the yard has stopped pretending to be surprised.',
      'A strip of tape on the pole reads LEVEL, and the lamp is leaning a little, which nobody has dared mention.',
    ],
    parts: [
      { s: 'cyl', d: [0.06, 0.08, 3.2], at: [0, 1.6, 0], c: 'iron-dark', seg: 6 },                         // pole
      { s: 'box', d: [0.5, 0.06, 0.3], at: [0, 3.2, 0.1], rot: [20, 0, 0], c: 'iron-dark' },               // lamp body
      { s: 'box', d: [0.42, 0.02, 0.24], at: [0, 3.17, 0.13], rot: [20, 0, 0], c: 0xffe3a0, glow: true },  // lens
    ],
  },
  {
    id: 'wildflower-clump', name: 'Wildflower Clump', category: 'prop', uses: ['place'],
    tags: ['wildflower', 'flower', 'flowers', 'clump', 'weeds', 'grass', 'cancelled', 'regrowth', 'even-estates', 'site', 'gta'], emoji: [],
    about: 'Gnome Theft Auto: a small tuft of grass about 1.2 across with eight flowers of mixed colours. Fixed scenery (not the mowable Wildflower Patch), for places that change with the story.',
    examine: [
      'A tuft of grass about as wide as a gnome is tall, with flowers in pink, yellow, white and blue standing up through it as if they had always been there.',
      'Saying: the lawn is only the patient part of the meadow, and the meadow always comes back for it.',
      'Tip: do not pull the pink one. It is holding up the yellow one, and the yellow one has opinions.',
      'Joke: the flowers are not in rows, not level and not the same height. Levelright has lodged a complaint, and the flowers have not replied.',
      'A single bright bloom leans out of the clump toward the road, as if it were waiting for someone to notice that the sign has changed.',
    ],
    parts: [
      { s: 'ball', d: [0.6], at: [0, 0.18, 0], scale: [1, 0.3, 0.8], c: 'leaf', seg: 8 },             // mound
      { s: 'cone', d: [0.08, 0.28], at: [-0.25, 0.28, 0.1], c: 'leaf-dark', seg: 5 },                // grass blade
      { s: 'cone', d: [0.08, 0.26], at: [0.22, 0.27, -0.1], c: 'moss', seg: 5 },                     // grass blade
      { s: 'cyl', d: [0.012, 0.012, 0.35], at: [-0.35, 0.25, 0.0], c: 'leaf', seg: 4 },             // stem
      { s: 'ball', d: [0.07], at: [-0.35, 0.45, 0.0], c: 'pink', seg: 6 },                           // bloom
      { s: 'cyl', d: [0.012, 0.012, 0.5], at: [-0.1, 0.33, 0.2], c: 'leaf', seg: 4 },               // stem
      { s: 'ball', d: [0.07], at: [-0.1, 0.6, 0.2], c: 'yellow', seg: 6 },                           // bloom
      { s: 'cyl', d: [0.012, 0.012, 0.4], at: [0.1, 0.28, -0.2], c: 'leaf', seg: 4 },               // stem
      { s: 'ball', d: [0.07], at: [0.1, 0.5, -0.2], c: 'white', seg: 6 },                            // bloom
      { s: 'cyl', d: [0.012, 0.012, 0.55], at: [0.3, 0.35, 0.15], c: 'leaf', seg: 4 },              // stem
      { s: 'ball', d: [0.07], at: [0.3, 0.65, 0.15], c: 'sapphire', seg: 6 },                        // bloom
      { s: 'cyl', d: [0.012, 0.012, 0.3], at: [0.0, 0.22, -0.02], c: 'leaf', seg: 4 },              // stem
      { s: 'ball', d: [0.07], at: [0.0, 0.4, -0.02], c: 'orange', seg: 6 },                          // bloom
    ],
  },
];
