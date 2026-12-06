// Gnome Theft Auto: the Loch Moss glen village pieces (W3-3): a fisher's hut, an eel smoker, a net rack and a sunken rowing boat.
// Rules: docs/roadmaps/prefab-library/_common.md. Life-size metres, front on +z.
import type { PrefabDef } from '../types';

const TARRED = 0x2a2622;
const GREY_GREEN_NET = 0x7f8f7a;
const TAN_NET = 0xb0915e;

export const GTA_LOCH_GLEN: readonly PrefabDef[] = [
  {
    id: 'loch-fishing-hut', name: 'Loch Fishing Hut', category: 'prop', uses: ['place'],
    tags: ['hut', 'fishing', 'fisher', 'shed', 'cabin', 'tar', 'tarred', 'turf', 'reed', 'creel', 'creels', 'rope', 'lantern', 'loch', 'glen', 'gta'], emoji: [],
    footprint: { r: 2.2, h: 2.6 },
    about: 'Gnome Theft Auto: a tarred plank fisher\'s hut 3.0 m (x) by 2.4 m (z), 2.6 m to the ridge, with a turf-and-reed lean-to roof, a plank door at front left with a hanging storm lantern beside it, a shuttered hatch, three creels stacked beside the door, a coil of rope on the ground and a slate chimney. Front on +z.',
    examine: [
      'A tarred plank hut under a sagging lean-to roof of turf and reed, with a slate chimney and a stack of creels outside the door.',
      'Glen saying: a hut that smells of tar keeps out the rain and the fish, and not much else.',
      'Tip: hang the storm lantern on its hook before dark, or the hut will assume you are not coming back and start to sulk.',
      'Joke: the creels are stacked three high, the most anyone on this shore has managed without a row about it.',
      'The shutter on the hatch has been painted shut for so long that the fish inside have begun to paint it back.',
    ],
    parts: [
      { s: 'box', d: [3.0, 1.6, 2.4], at: [0, 0.8, 0], c: TARRED },                                         // tarred walls
      { s: 'box', d: [3.2, 0.14, 2.6], at: [0, 2.05, 0], rot: [18, 0, 0], c: 'moss' },                     // turf roof, lean-to
      { s: 'box', d: [3.1, 0.1, 0.2], at: [0, 2.2, -1.3], rot: [18, 0, 0], c: 'straw' },                  // reed ridge at the back
      { s: 'box', d: [0.8, 1.3, 0.06], at: [-0.6, 0.65, 1.22], c: 'wood-dark' },                           // plank door
      { s: 'box', d: [0.6, 0.5, 0.05], at: [0.9, 1.1, 1.22], c: 'wood' },                                  // shuttered hatch
      { s: 'box', d: [0.05, 0.05, 0.25], at: [0.4, 1.7, 1.35], c: 'iron-dark' },                           // lantern bracket
      { s: 'box', d: [0.14, 0.2, 0.14], at: [0.4, 1.5, 1.35], c: 'brass' },                                // lantern cage
      { s: 'ball', d: [0.04], at: [0.4, 1.5, 1.35], c: 'flame', glow: true, seg: 6 },                     // lantern flame
      { s: 'box', d: [0.3, 0.9, 0.3], at: [0.9, 2.3, -0.6], c: 'slate' },                                  // slate chimney
      { s: 'box', d: [0.36, 0.06, 0.36], at: [0.9, 2.78, -0.6], c: 'slate' },                              // chimney cap
      { s: 'cyl', d: [0.2, 0.17, 0.36], at: [-1.2, 0.18, 1.7], c: 'straw', seg: 8 },                      // creel
      { s: 'cyl', d: [0.2, 0.17, 0.36], at: [-0.8, 0.18, 1.7], c: 'straw', seg: 8 },                      // creel
      { s: 'cyl', d: [0.2, 0.17, 0.36], at: [-1.2, 0.54, 1.7], c: 'straw', seg: 8 },                      // creel on top
      { s: 'ring', d: [0.2, 0.03], at: [-0.2, 0.03, 1.7], rot: [90, 0, 0], c: 'burlap', seg: 8 },          // coil of rope
    ],
  },
  {
    id: 'eel-smoker', name: 'Eel Smoker', category: 'prop', uses: ['place'],
    tags: ['smoker', 'smoke', 'smokehouse', 'eel', 'eels', 'chimney', 'barrel', 'fire', 'fish', 'hanging', 'glen', 'loch', 'gta'], emoji: [],
    footprint: { r: 0.5, h: 1.5 },
    about: 'Gnome Theft Auto: an eel smoker 1.5 m tall: a tarred barrel-chimney on four flat stones over a low fire pit, a small wooden door in its front side, a stone-dark cap, and a pole rack of hanging dark eels beside it. Front on +z.',
    examine: [
      'A tall tarred barrel of a chimney on four flat stones, with a low fire pit beneath and a rack of dark eels hanging in the smoke.',
      'Glen saying: the smoke makes the eels patient, the eels make the smoker patient, and between them nothing is ever hurried.',
      'Tip: stand upwind of the smoker, unless you enjoy being mistaken for a kipper by the next gnome along the road.',
      'Joke: the eels hang in a long line, all of them waiting their turn, which is more than can be said for the gnomes.',
      'The little wooden door in its side has never once been opened by the smoker, who says it is only there for the eels.',
    ],
    parts: [
      { s: 'ball', d: [0.12], at: [-0.3, 0.036, -0.3], c: 'stone', scale: [1, 0.3, 1], seg: 6 },        // stones
      { s: 'ball', d: [0.12], at: [0.3, 0.036, -0.3], c: 'stone', scale: [1, 0.3, 1], seg: 6 },
      { s: 'ball', d: [0.12], at: [-0.3, 0.036, 0.3], c: 'stone-dark', scale: [1, 0.3, 1], seg: 6 },
      { s: 'ball', d: [0.12], at: [0.3, 0.036, 0.3], c: 'stone-dark', scale: [1, 0.3, 1], seg: 6 },
      { s: 'cyl', d: [0.2, 0.2, 0.03], at: [0, 0.015, 0], c: 'iron-dark', seg: 8 },                    // fire pit
      { s: 'ball', d: [0.05], at: [0, 0.06, 0], c: 'flame', glow: true, seg: 6 },                       // embers
      { s: 'cyl', d: [0.3, 0.22, 1.2], at: [0, 0.66, 0], c: TARRED, seg: 10 },                          // barrel chimney
      { s: 'box', d: [0.4, 0.6, 0.04], at: [0, 0.4, 0.31], c: 'wood-dark' },                             // side door
      { s: 'cone', d: [0.34, 0.2], at: [0, 1.36, 0], c: 'stone-dark', seg: 10 },                         // sooty cap
      { s: 'cyl', d: [0.03, 0.03, 1.0], at: [-0.95, 0.5, 0.55], c: 'wood-dark', seg: 6 },                // rack pole
      { s: 'cyl', d: [0.03, 0.03, 1.0], at: [-0.35, 0.5, 0.55], c: 'wood-dark', seg: 6 },                // rack pole
      { s: 'box', d: [0.7, 0.04, 0.04], at: [-0.65, 1.0, 0.55], c: 'wood' },                             // rack bar
      { s: 'pill', d: [0.02, 0.3], at: [-0.8, 0.7, 0.55], rot: [0, 0, 8], c: 'chitin', seg: 6 },        // eels
      { s: 'pill', d: [0.02, 0.3], at: [-0.65, 0.68, 0.55], rot: [0, 0, -6], c: 'chitin', seg: 6 },
      { s: 'pill', d: [0.02, 0.3], at: [-0.5, 0.72, 0.55], rot: [0, 0, 4], c: 'chitin', seg: 6 },
    ],
  },
  {
    id: 'net-drying-rack', name: 'Net Drying Rack', category: 'prop', uses: ['place'],
    tags: ['net', 'nets', 'rack', 'drying', 'pole', 'poles', 'crossbar', 'float', 'floats', 'glass', 'fishing', 'loch', 'glen', 'gta'], emoji: [],
    about: 'Gnome Theft Auto: a drying rack of two leaning poles about 1.8 m tall with a crossbar 2.2 m wide, a draped fishing net made of alternating grey-green and tan panels, and three glass floats tied to its foot. Front on +z.',
    examine: [
      'Two leaning poles and a crossbar, with a net draped over it in grey-green and rope-tan patches, and three glass floats tied at the bottom.',
      'Glen saying: a net mended every night will catch something by morning, though no one has ever agreed what.',
      'Tip: shake the net out before you hang it, or the knots will dry in the shape of an argument.',
      'Joke: the floats are made of glass, and they are the only things on this shore that are harder to lose than the net.',
      'Someone has hung one old boot from the crossbar, and the net has been tangling round it in protest ever since.',
    ],
    parts: [
      { s: 'cyl', d: [0.04, 0.04, 1.85], at: [1.0, 0.93, 0], rot: [0, 0, 12], c: 'wood-dark', seg: 6 },   // leaning pole
      { s: 'cyl', d: [0.04, 0.04, 1.85], at: [-1.0, 0.93, 0], rot: [0, 0, -12], c: 'wood-dark', seg: 6 }, // leaning pole
      { s: 'cyl', d: [0.03, 0.03, 2.2], at: [0, 1.7, 0], rot: [0, 0, 90], c: 'wood', seg: 6 },          // crossbar
      { s: 'box', d: [0.3, 1.0, 0.02], at: [-0.75, 1.15, 0], rot: [6, 0, 0], c: GREY_GREEN_NET },       // net panel
      { s: 'box', d: [0.3, 1.0, 0.02], at: [-0.45, 1.15, 0], rot: [6, 0, 0], c: TAN_NET },
      { s: 'box', d: [0.3, 1.0, 0.02], at: [-0.15, 1.15, 0], rot: [6, 0, 0], c: GREY_GREEN_NET },
      { s: 'box', d: [0.3, 1.0, 0.02], at: [0.15, 1.15, 0], rot: [6, 0, 0], c: TAN_NET },
      { s: 'box', d: [0.3, 1.0, 0.02], at: [0.45, 1.15, 0], rot: [6, 0, 0], c: GREY_GREEN_NET },
      { s: 'box', d: [0.3, 1.0, 0.02], at: [0.75, 1.15, 0], rot: [6, 0, 0], c: TAN_NET },
      { s: 'ball', d: [0.07], at: [-0.6, 0.5, 0.03], c: 'glaze-blue', seg: 6 },                        // glass float
      { s: 'ball', d: [0.07], at: [0, 0.5, 0.03], c: 'glaze-blue', seg: 6 },
      { s: 'ball', d: [0.07], at: [0.6, 0.5, 0.03], c: 'glaze-blue', seg: 6 },
    ],
  },
  {
    id: 'sunken-rowing-boat', name: 'Sunken Rowing Boat', category: 'prop', uses: ['place'],
    tags: ['boat', 'rowing', 'rowboat', 'sunken', 'wreck', 'clinker', 'oar', 'oars', 'gravel', 'reed', 'shore', 'loch', 'glen', 'gta'], emoji: [],
    about: 'Gnome Theft Auto: a clinker rowing boat 2.4 m long (z), half sunk bow-up on a gravel shore, with one side plank missing, a bench thwart, an oar in its lock and a tuft of reed through the hole. Lowest point at y 0. Front on +z.',
    examine: [
      'A clinker rowing boat half sunk on the gravel, bow raised to the sky, with one plank gone from its side and reed growing through the gap.',
      'Shore saying: the boat is older than the loch, and the loch has never once admitted to it.',
      'Tip: the oar still in its lock makes a good handhold for climbing out of the reeds, though it has never been asked to row.',
      'Joke: the boat has been sinking for so long that it has become quite good at it, and it is in no hurry to finish.',
      'Someone has carved a name into the stern board, scratched it out, and carved it again just underneath, more firmly.',
    ],
    parts: [
      { s: 'box', d: [2.4, 0.04, 1.8], at: [0, 0.02, 0], c: 'stone' },                                  // gravel shore
      { s: 'box', d: [0.9, 0.35, 2.4], at: [0, 0.485, 0], rot: [-15, 0, 0], c: 'wood' },                // hull
      { s: 'box', d: [0.06, 0.08, 2.4], at: [-0.42, 0.68, 0], rot: [-15, 0, 0], c: 'wood-light' },     // gunwale
      { s: 'box', d: [0.06, 0.08, 2.4], at: [0.42, 0.68, 0], rot: [-15, 0, 0], c: 'wood-light' },      // gunwale
      { s: 'box', d: [0.7, 0.02, 2.2], at: [0, 0.6, 0], rot: [-15, 0, 0], c: 'wood-dark' },           // inside floor
      { s: 'box', d: [0.8, 0.05, 0.1], at: [0, 0.62, 0.2], rot: [-15, 0, 0], c: 'wood-light' },        // bench thwart
      { s: 'box', d: [0.02, 0.12, 0.5], at: [0.47, 0.5, -0.5], rot: [-15, 0, 0], c: 'black' },         // missing plank gap
      { s: 'cyl', d: [0.025, 0.025, 1.8], at: [0.55, 0.7, -0.25], rot: [90, 0, 0], c: 'wood-light', seg: 6 }, // oar shaft
      { s: 'box', d: [0.16, 0.4, 0.02], at: [0.55, 0.7, -1.2], c: 'wood' },                            // oar blade
      { s: 'cyl', d: [0.008, 0.008, 0.5], at: [0.45, 0.6, -0.5], rot: [0, 0, -25], c: 'leaf', seg: 5 }, // reed through the gap
      { s: 'cyl', d: [0.008, 0.008, 0.4], at: [0.5, 0.55, -0.6], rot: [0, 0, -40], c: 'leaf-dark', seg: 5 },
    ],
  },
];
