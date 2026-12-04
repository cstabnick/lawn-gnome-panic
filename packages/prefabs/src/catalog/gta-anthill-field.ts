// Gnome Theft Auto (E13): the Anthill Observatory, the ants' kit and Rootwell Field's airfield kit (control tower,
// windsock mast, runway lights and board, fuel cart). Scenery for games/gnome-theft-auto campus and field.
import type { PrefabDef, Part } from '../types';

// Sugar cubes in the crate: a grid of small white boxes, three columns by three rows by three layers.
const sugarCubes: Part[] = [];
for (const y of [0.125, 0.275, 0.425]) {
  for (const z of [-0.18, 0, 0.18]) {
    for (const x of [-0.2, 0, 0.2]) {
      sugarCubes.push({ s: 'box', d: [0.13, 0.13, 0.13], at: [x, y, z], c: 'white' });
    }
  }
}

export const GTA_ANTHILL_FIELD: readonly PrefabDef[] = [
  {
    id: 'anthill-observatory', name: 'Anthill Observatory', category: 'prop', uses: ['place'],
    tags: ['observatory', 'dome', 'telescope', 'anthill', 'mound', 'stars', 'astronomy', 'tower', 'gta', 'rootwell'], emoji: [],
    footprint: { r: 9, h: 14.5 },
    about: 'Gnome Theft Auto: the Anthill Observatory. Round, about 18 m across and 14 m tall: a pale stone drum on a plinth with a cornice ring, under a verdigris copper hemisphere dome with a dark open slit (parts named slit) up the front and a thick brass telescope poking out of it, a porch door on +z under a little copper hood, a blank name panel (part name-panel) beside the door for a text plate, and three round glowing windows. Life-size metres.',
    examine: [
      'A round drum of pale stone under a green copper dome, with a dark slit up the front and a brass tube poking out of it like a nose.',
      'Saying: a level line is never drawn by a gnome. It is drawn by the stars, and then the stars are asked to wait.',
      'Tip: the door is on the porch. The telescope is the only reason to go in, and it does not like to be hurried.',
      'Joke: the rent to the ants is paid up through the dome, though nobody has yet found the stairs that lead up to it.',
      'Three round windows watch the lawn, and the brass star over the door has been polished so often it is now thinner than a star.',
    ],
    parts: [
      { s: 'cyl', d: [8.9, 8.9, 0.7], at: [0, 0.35, 0], c: 0xb5ad9a, seg: 16 },                         // plinth course
      { s: 'cyl', d: [8.6, 8.6, 5.5], at: [0, 2.75, 0], c: 0xd9d2bf, seg: 16 },                         // drum, pale stone
      { s: 'cyl', d: [8.9, 8.9, 0.5], at: [0, 5.5, 0], c: 0xe8e2d0, seg: 16 },                          // cornice ring
      { s: 'cyl', d: [7.15, 7.4, 1.915], at: [0, 6.7, 0], c: 0x62a590, seg: 18 },                        // dome, verdigris copper hemisphere in six bands
      { s: 'cyl', d: [6.41, 7.15, 1.785], at: [0, 8.56, 0], c: 0x62a590, seg: 18 },
      { s: 'cyl', d: [5.23, 6.41, 1.533], at: [0, 10.22, 0], c: 0x62a590, seg: 18 },
      { s: 'cyl', d: [3.7, 5.23, 1.176], at: [0, 11.57, 0], c: 0x62a590, seg: 18 },
      { s: 'cyl', d: [1.92, 3.7, 0.739], at: [0, 12.53, 0], c: 0x62a590, seg: 18 },
      { s: 'cyl', d: [0.0, 1.92, 0.252], at: [0, 13.02, 0], c: 0x62a590, seg: 18 },
      { s: 'cyl', d: [0.08, 0.08, 1.3], at: [0, 13.8, 0], c: 'brass', seg: 6 },                         // dome finial
      { s: 'ball', d: [0.22], at: [0, 14.45, 0], c: 'brass', seg: 6 },                                  // finial knob
      { s: 'box', d: [1.4, 2.05, 0.1], at: [0, 6.78, 7.35], rot: [-8, 0, 0], c: 'ink', name: 'slit' },   // observing slit, a dark band following the curve
      { s: 'box', d: [1.4, 2.05, 0.1], at: [0, 8.65, 6.83], rot: [-23, 0, 0], c: 'ink', name: 'slit' },
      { s: 'box', d: [1.4, 2.05, 0.1], at: [0, 10.32, 5.85], rot: [-38, 0, 0], c: 'ink', name: 'slit' },
      { s: 'box', d: [1.4, 2.05, 0.1], at: [0, 11.67, 4.47], rot: [-53, 0, 0], c: 'ink', name: 'slit' },
      { s: 'box', d: [1.4, 2.05, 0.1], at: [0, 12.63, 2.78], rot: [-68, 0, 0], c: 'ink', name: 'slit' },
      { s: 'box', d: [1.4, 2.05, 0.1], at: [0, 13.11, 0.9], rot: [-83, 0, 0], c: 'ink', name: 'slit' },
      { s: 'box', d: [1.4, 2.05, 0.1], at: [0, 13.1, -1.03], rot: [-98, 0, 0], c: 'ink', name: 'slit' },
      { s: 'cyl', d: [0.35, 0.35, 3.4], at: [0, 12.41, 5.59], rot: [40, 0, 0], c: 'brass', seg: 10, name: 'telescope' }, // telescope tube out of the slit
      { s: 'cyl', d: [0.52, 0.52, 0.5], at: [0, 13.56, 6.56], rot: [40, 0, 0], c: 'iron-dark', seg: 10 },   // dew hood at the tube's end
      { s: 'cyl', d: [0.38, 0.38, 0.06], at: [0, 13.78, 6.74], rot: [40, 0, 0], c: 'black', seg: 10 },      // lens cap
      { s: 'box', d: [2.4, 3.0, 1.5], at: [0, 1.5, 9.25], c: 0xd9d2bf },                                // door porch
      { s: 'box', d: [0.5, 0.2, 0.8], at: [0, 0.1, 10.4], c: 0xb5ad9a },                                // doorstep
      { s: 'box', d: [1.2, 2.2, 0.04], at: [0, 1.1, 10.03], c: 'wood-dark', name: 'door' },             // door
      { s: 'box', d: [1.2, 0.07, 1.5], at: [-0.52, 2.7, 10.75], rot: [0, 0, 29], c: 0x62a590, mirror: true }, // door canopy, two copper slabs in a pitch
      { s: 'box', d: [0.08, 0.7, 0.08], at: [0.95, 2.25, 10.55], rot: [40, 0, 0], c: 'brass', mirror: true },  // canopy brackets
      { s: 'ball', d: [0.2], at: [0, 3.25, 10.0], c: 'brass', seg: 6 },                                 // brass star over the door
      { s: 'box', d: [2.4, 0.6, 0.04], at: [3.4, 2.4, 7.9], rot: [0, 23.3, 0], c: 0xefe9d8, name: 'name-panel' }, // blank name panel for a text plate
      { s: 'cyl', d: [0.4, 0.4, 0.06], at: [-8.63, 3.0, 0], rot: [0, 0, 90], c: 'yellow', glow: true, seg: 8 }, // window, left
      { s: 'cyl', d: [0.4, 0.4, 0.06], at: [8.63, 3.0, 0], rot: [0, 0, 90], c: 'yellow', glow: true, seg: 8 },  // window, right
      { s: 'cyl', d: [0.4, 0.4, 0.06], at: [0, 3.0, -8.63], rot: [90, 0, 0], c: 'yellow', glow: true, seg: 8 }, // window, back
    ],
  },
  {
    id: 'anthill-telescope', name: 'Anthill Telescope', category: 'prop', uses: ['place'],
    tags: ['telescope', 'observatory', 'brass', 'tube', 'stars', 'lens', 'ladder', 'anthill', 'gta', 'rootwell'], emoji: [],
    footprint: { r: 3, h: 3 },
    about: 'Gnome Theft Auto: the Anthill Telescope. A cast pier with a fork mount, a long brass tube tilted up toward +z, an eyepiece at the low end, a dew cap at the high end and a little step ladder. About 6 m long. Life-size metres.',
    examine: [
      'A long brass tube on a dark green pier, tilted up at the sky with an eyepiece at its low end and a dew cap at its high end.',
      'Saying: look at the stars long enough and they will tell you where the level is. They never say it kindly.',
      'Tip: climb the little step ladder to reach the eyepiece, then let go of the ladder. The telescope will not hold still for you.',
      'Joke: it is the most exact instrument in Rootwell, and it was bought second-hand from a gnome who wanted to get home sooner.',
      'A cloth is folded over the dew cap. Someone is still waiting for the dew to tell them something.',
    ],
    parts: [
      { s: 'cyl', d: [1.0, 1.0, 0.3], at: [0, 0.15, 0], c: 'leaf-dark', seg: 10 },           // pier, base step
      { s: 'cyl', d: [0.7, 0.7, 0.6], at: [0, 0.6, 0], c: 'leaf-dark', seg: 10 },            // pier, middle step
      { s: 'cyl', d: [0.45, 0.45, 0.6], at: [0, 1.2, 0], c: 'leaf-dark', seg: 10 },         // pier, top step
      { s: 'box', d: [1.2, 0.4, 0.5], at: [0, 1.6, 0], c: 'iron-dark' },                    // fork saddle
      { s: 'box', d: [0.2, 1.25, 0.3], at: [0.5, 2.35, 0], c: 'iron-dark', mirror: true },  // fork arms
      { s: 'cyl', d: [0.12, 0.12, 5.0], at: [0, 2.6, 0], rot: [55, 0, 0], c: 'brass', seg: 8 },    // tube, tilted 35 degrees up toward +z
      { s: 'cyl', d: [0.16, 0.16, 0.6], at: [0, 0.993, -2.293], rot: [55, 0, 0], c: 'black', seg: 8 }, // eyepiece, low end
      { s: 'cyl', d: [0.17, 0.17, 0.5], at: [0, 4.179, 2.252], rot: [55, 0, 0], c: 'black', seg: 8 },   // dew cap, high end
      { s: 'box', d: [0.06, 1.0, 0.06], at: [0.6, 0.478, -1.346], rot: [17, 0, 0], c: 'wood' },        // ladder leg
      { s: 'box', d: [0.06, 1.0, 0.06], at: [1.2, 0.478, -1.346], rot: [17, 0, 0], c: 'wood' },
      { s: 'box', d: [0.06, 1.0, 0.06], at: [0.6, 0.478, -1.054], rot: [-17, 0, 0], c: 'wood' },
      { s: 'box', d: [0.06, 1.0, 0.06], at: [1.2, 0.478, -1.054], rot: [-17, 0, 0], c: 'wood' },
      { s: 'box', d: [0.7, 0.05, 0.4], at: [0.9, 0.3, -1.2], c: 'wood-light' },                        // ladder step, low
      { s: 'box', d: [0.7, 0.05, 0.4], at: [0.9, 0.6, -1.2], c: 'wood-light' },                        // ladder step, high
    ],
  },
  {
    id: 'ant-door', name: 'Ant Door', category: 'prop', uses: ['place'],
    tags: ['door', 'mound', 'anthill', 'ants', 'hatch', 'wood', 'knocker', 'letterbox', 'gta', 'rootwell'], emoji: [],
    footprint: { r: 1.2, h: 2.4 },
    about: 'Gnome Theft Auto: the Ant Door. A round plank door in a dark earth frame, set into the side of the mound, about 2.2 m tall, with iron hinges, a sugar-cube knocker and a brass letterbox slot. Front faces +z. Life-size metres.',
    examine: [
      'A round plank door in a dark earth frame, set into the side of the mound, with a sugar-cube knocker and a brass letterbox.',
      'Saying: a door in the mound opens on the first knock and stays shut on the second. Nobody has ever knocked a third time.',
      'Tip: knock with the sugar cube, not the fist. The ants can tell the difference, and they do not care for fists.',
      'Joke: the letterbox is only ever used for rent. It has never once been used for post, and it is still polished every morning.',
      'Not termites. Do not call them termites. They know. The door has been shut since the rent fell behind again.',
    ],
    parts: [
      { s: 'cyl', d: [1.1, 1.1, 0.3], at: [0, 1.1, 0], rot: [90, 0, 0], c: 'dirt', seg: 12 },     // earth frame ring
      { s: 'cyl', d: [0.9, 0.9, 0.04], at: [0, 1.1, 0.18], rot: [90, 0, 0], c: 'wood', seg: 12 }, // round plank door
      { s: 'box', d: [0.12, 0.2, 0.03], at: [-0.78, 0.75, 0.22], c: 'iron-dark' },                // hinge, low
      { s: 'box', d: [0.12, 0.2, 0.03], at: [-0.78, 1.45, 0.22], c: 'iron-dark' },                // hinge, high
      { s: 'box', d: [0.12, 0.12, 0.08], at: [0, 1.25, 0.25], c: 'white' },                       // sugar-cube knocker
      { s: 'box', d: [0.22, 0.05, 0.03], at: [0, 0.85, 0.22], c: 'brass' },                       // letterbox slot
    ],
  },
  {
    id: 'ant-door-open', name: 'Ant Door (Open)', category: 'prop', uses: ['place'],
    tags: ['door', 'mound', 'anthill', 'ants', 'open', 'glow', 'warm', 'light', 'rent', 'gta', 'rootwell'], emoji: [],
    footprint: { r: 1.2, h: 2.4 },
    about: 'Gnome Theft Auto: the Ant Door standing open. The same earth frame ring as ant-door, the round plank door swung back about 100 degrees on its hinges, and a warm amber glow (glow parts) in the recess where the lights are on below. Front faces +z. Life-size metres.',
    examine: [
      'The round plank door has been swung wide on its iron hinges, and the hole behind it glows honey-amber like a very small kitchen.',
      'Saying: a door that stands open is a door that has been paid for, and the ants never leave one open for free.',
      'Tip: the rent is settled, so the ants are in. Do not knock. Wipe your feet on the earth, which is all anyone has.',
      'Joke: the warm light comes from below, which is how you can tell it is the ants and not the Council.',
      'The sugar-cube knocker hangs on the open leaf, polished, and for once nobody is using it.',
      'Not termites. Do not call them termites. They are home, and they know.',
    ],
    parts: [
      { s: 'cyl', d: [1.1, 1.1, 0.3], at: [0, 1.1, 0], rot: [90, 0, 0], c: 'dirt', seg: 12 },            // earth frame ring
      { s: 'ring', d: [0.88, 0.2], at: [0, 1.1, 0.15], c: 0x4a3220, seg: 12 },                              // darker packed lip round the opening
      { s: 'cyl', d: [0.8, 0.8, 0.06], at: [0, 1.1, 0.15], rot: [90, 0, 0], c: 0xffb648, glow: true, seg: 12 }, // glowing interior, recessed behind the lip
      { s: 'cyl', d: [0.5, 0.5, 0.04], at: [0, 1.1, 0.17], rot: [90, 0, 0], c: 0xffd98a, glow: true, seg: 10 }, // brighter heart of the light
      { s: 'cyl', d: [0.9, 0.9, 0.05], at: [-1.106, 1.1, 1.066], rot: [0, -10, 90], c: 'wood', seg: 12 },  // round plank door, swung open about 100 degrees
      { s: 'box', d: [0.12, 0.2, 0.03], at: [-0.96, 0.75, 0.22], c: 'iron-dark' },                         // hinge, low
      { s: 'box', d: [0.12, 0.2, 0.03], at: [-0.96, 1.45, 0.22], c: 'iron-dark' },                         // hinge, high
      { s: 'box', d: [0.08, 0.12, 0.12], at: [-1.0, 1.25, 1.1], c: 'white' },                              // sugar-cube knocker, on the open leaf
    ],
  },
  {
    id: 'ant-door-cut', name: 'Ant Door Cut', category: 'prop', uses: ['place'],
    tags: ['door', 'mound', 'anthill', 'ants', 'slope', 'earth', 'arch', 'cut', 'frame', 'gta', 'rootwell'], emoji: [],
    footprint: { r: 1.8, h: 2.8 },
    about: 'Gnome Theft Auto: a small cut in packed earth that frames an ant door set into a slope. About 3.4 m wide, 2.8 m tall and 1.6 m deep: two sloping earth cheeks, a packed-earth lintel arch over the top and a trodden floor, open in the middle where the ant-door ring (radius 1.1, centre y 1.1) sits. Place it at the same spot and yaw as the door. Front faces +z.',
    examine: [
      'A little notch cut into the mound, with earth cheeks either side and a packed arch over the top, just wide enough for a round door.',
      'Saying: a door set into a hill is a door the hill has agreed to, which is rarer than a door set into a wall.',
      'Tip: duck at the lintel. It looks sturdy, and it is, but it was cut for ants.',
      'Joke: the ants dug it in a weekend. The surveyors have been measuring the weekend ever since.',
      'The floor is trodden smooth by feet that are all, on inspection, extremely small.',
    ],
    parts: [
      { s: 'wedge', d: [0.5, 2.6, 1.6], at: [1.55, 1.3, 0.8], rot: [0, 180, 0], c: 'dirt', mirror: true },    // sloping earth cheeks, tall at the door, low at the front
      { s: 'wedge', d: [3.4, 0.6, 1.6], at: [0, 2.5, 0.8], rot: [0, 180, 0], c: 0x4a3220 },                    // lintel mass of packed earth, thinning toward the front
      { s: 'ring', d: [1.35, 0.25, 180], at: [0, 1.1, 0.4], c: 0x8a6a48, seg: 12 },                            // arch over the door
      { s: 'box', d: [2.4, 0.1, 1.6], at: [0, 0.05, 0.8], c: 0x4a3220 },                                       // trodden floor
    ],
  },
  {
    id: 'ant-vent-hole', name: 'Ant Vent Hole', category: 'prop', uses: ['place'],
    tags: ['vent', 'hole', 'mound', 'anthill', 'ants', 'earth', 'chimney', 'gta', 'rootwell'], emoji: [],
    about: 'Gnome Theft Auto: an ant vent hole. A low ring of packed earth about 1.2 m across and 0.25 m tall round a dark hole, with a few crumbs of grit. Stands on y 0. Life-size metres.',
    examine: [
      'A low rim of packed earth round a dark hole, with a few crumbs of grit about it. Somewhere down there, something is cooking.',
      'Saying: a hole that breathes is a hole that is lived in, and the ants breathe on a schedule.',
      'Tip: do not drop anything down it. The ants will assume it is rent, and will want the rest.',
      'Joke: the ants call it a ventilation shaft. The surveyors call it a hole. Both have it in writing.',
      'A thin warm breath comes out of it, smelling of sugar and sensible rules.',
    ],
    parts: [
      { s: 'ring', d: [0.48, 0.14], at: [0, 0.12, 0], rot: [90, 0, 0], c: 'dirt', seg: 10 },                  // packed earth rim
      { s: 'ring', d: [0.54, 0.07], at: [0, 0.07, 0], rot: [90, 0, 0], c: 0x8a6a48, seg: 10 },               // paler outer skirt
      { s: 'cyl', d: [0.38, 0.38, 0.06], at: [0, 0.03, 0], c: 'black', seg: 10 },                            // the dark hole
      { s: 'ball', d: [0.05], at: [0.5, 0.03, 0.3], c: 'sand', seg: 5 },                                     // grit crumbs
      { s: 'ball', d: [0.04], at: [-0.45, 0.025, 0.42], c: 'chalk', seg: 5 },
    ],
  },
  {
    id: 'grit-heap', name: 'Grit Heap', category: 'prop', uses: ['place'],
    tags: ['grit', 'heap', 'crumbs', 'pile', 'mound', 'anthill', 'ants', 'sand', 'gta', 'rootwell'], emoji: [],
    about: 'Gnome Theft Auto: a grit heap. A little pile of pale grit and crumbs, about 0.8 m wide and 0.35 m tall, built of two or three squashed balls. Stands on y 0. Life-size metres.',
    examine: [
      'A neat little heap of pale grit and crumbs, shovelled out of the mound and left where it landed.',
      'Saying: every mound has a heap by the door, and every heap is evidence that someone has been busy.',
      'Tip: it is not treasure. The ants have checked, twice, and moved it again to be certain.',
      'Joke: the heap grows by one crumb a day. The ants file this under progress.',
    ],
    parts: [
      { s: 'cyl', d: [0.24, 0.4, 0.18], at: [0, 0.09, 0], c: 'sand', seg: 8 },                              // heap, lower skirt
      { s: 'cyl', d: [0.1, 0.24, 0.17], at: [0, 0.265, 0], c: 'sand', seg: 8 },                              // heap, upper mound
      { s: 'ball', d: [0.1], at: [0.02, 0.35, 0.01], scale: [1, 0.7, 1], c: 'chalk', seg: 6 },               // crumb on top
      { s: 'ball', d: [0.13], at: [0.34, 0.1, 0.14], scale: [1, 0.8, 1], c: 0xb8ad94, seg: 6 },              // lump, east
      { s: 'ball', d: [0.1], at: [-0.3, 0.08, -0.12], scale: [1, 0.8, 1], c: 'chalk', seg: 6 },              // lump, west
    ],
  },
  {
    id: 'sugar-cube', name: 'Sugar Cube', category: 'material', uses: ['place'],
    tags: ['sugar', 'cube', 'white', 'sweet', 'ants', 'rent', 'anthill', 'gta', 'rootwell'], emoji: [],
    about: 'Gnome Theft Auto: a single sugar cube. 0.25 m a side, slightly tilted on the ground, off-white with a lighter top face. Stands on y 0. Life-size metres.',
    examine: [
      'A single sugar cube, as big as a footstool to an ant, sitting a little crooked where someone put it down.',
      'Saying: one cube is a gift, two are a deposit and three are a rent. Nobody has been given the fourth.',
      'Tip: leave it. The ants count their cubes the way gnomes count their regrets: constantly, and out loud.',
      'Joke: the cube has been dropped by every ant in Rootwell, and every one of them swears it was a different cube.',
    ],
    parts: [
      { s: 'box', d: [0.25, 0.25, 0.25], at: [0, 0.14, 0], rot: [3, 25, 2], c: 'wool' },                       // the cube
      { s: 'box', d: [0.24, 0.02, 0.24], at: [-0.0042, 0.2726, 0.0089], rot: [3, 25, 2], c: 'white' },         // lighter top
    ],
  },
  {
    id: 'sugar-sack', name: 'Sugar Sack', category: 'prop', uses: ['place'],
    tags: ['sack', 'sugar', 'hessian', 'burlap', 'ants', 'rent', 'anthill', 'gta', 'rootwell'], emoji: [],
    about: 'Gnome Theft Auto: the Sugar Sack. A fat hessian sack about 0.9 m tall, tied at the neck with string, with white sugar cubes spilled at its foot. Life-size metres.',
    examine: [
      'A fat hessian sack tied at the neck with string, with white sugar cubes spilled across the ground at its foot.',
      'Saying: whoever has the sugar has the mound\'s attention, and the ants pay that attention in rent.',
      'Tip: do not untie the string. The ants notice, close their doors, and the rent goes up by a cube.',
      'Joke: the sack says SUGAR on it in faded letters, which is the only word in the whole university nobody argues about.',
      'The ants have never once spoken of the sack. They simply take a cube from the pile each morning and leave the rest.',
    ],
    parts: [
      { s: 'ball', d: [0.42], at: [0, 0.4, 0], scale: [1, 0.95, 1], c: 'burlap', seg: 8 },  // sack body
      { s: 'cyl', d: [0.1, 0.12, 0.2], at: [0, 0.85, 0], c: 'burlap', seg: 8 },            // tied neck
      { s: 'ring', d: [0.12, 0.02], at: [0, 0.85, 0], rot: [90, 0, 0], c: 'straw', seg: 8 }, // string tie
      { s: 'box', d: [0.07, 0.07, 0.07], at: [0.55, 0.035, 0.25], c: 'white' },           // spilled cube
      { s: 'box', d: [0.07, 0.07, 0.07], at: [0.62, 0.035, -0.12], c: 'white' },          // spilled cube
      { s: 'box', d: [0.07, 0.07, 0.07], at: [0.5, 0.035, -0.35], c: 'white' },           // spilled cube
    ],
  },
  {
    id: 'sugar-cube-crate', name: 'Sugar Cube Crate', category: 'container', uses: ['place'],
    tags: ['crate', 'box', 'sugar', 'cubes', 'wood', 'ants', 'rent', 'anthill', 'gta', 'rootwell'], emoji: [],
    about: 'Gnome Theft Auto: the Sugar Cube Crate. An open wooden crate about 0.8 m wide, packed to the rim with white sugar cubes in three layers. Life-size metres.',
    examine: [
      'An open wooden crate packed to the rim with white sugar cubes, stacked in neat layers that nobody has dared to disturb.',
      'Saying: a cube of sugar is a small promise, and a crate of them is a very large promise to the ants.',
      'Tip: take one cube from the top layer. The bottom layer is for the rent, and it is counted every morning.',
      'Joke: the Trencher keeps the university sugar under the refectory, but this is the crate the landlords come to check.',
      'Each cube is stamped with a tiny mound. Nobody has seen the stamp used, and nobody has been allowed to ask why.',
    ],
    parts: [
      { s: 'box', d: [0.7, 0.04, 0.56], at: [0, 0.02, 0], c: 'wood' },        // crate floor
      { s: 'box', d: [0.7, 0.5, 0.04], at: [0, 0.25, 0.28], c: 'wood' },      // front wall
      { s: 'box', d: [0.7, 0.5, 0.04], at: [0, 0.25, -0.28], c: 'wood' },     // back wall
      { s: 'box', d: [0.04, 0.5, 0.6], at: [0.38, 0.25, 0], c: 'wood-dark' }, // side wall, east
      { s: 'box', d: [0.04, 0.5, 0.6], at: [-0.38, 0.25, 0], c: 'wood-dark' }, // side wall, west
      ...sugarCubes,
    ],
  },
  {
    id: 'rootwell-ant', name: 'Rootwell Ant', category: 'prop', uses: ['place'],
    tags: ['ant', 'ants', 'insect', 'sugar', 'cube', 'rent', 'anthill', 'gta', 'rootwell'], emoji: [],
    about: 'Gnome Theft Auto: a Rootwell ant. A small garden ant, about 0.3 m long, dark red-brown, with three body segments, six legs, two bent antennae and a white sugar cube on its back. No footprint.',
    examine: [
      'A garden ant about the size of a thumb, dark red-brown, with a white sugar cube balanced on its back like a very small tax.',
      'Saying: an ant that carries a cube is only ever going home, and an ant that is not carrying one is already home.',
      'Tip: do not stand between an ant and its sugar. It will go around you, and it will remember where you were standing.',
      'Joke: the ants are the landlords here. This one is the rent collector, and it is in no hurry to collect from you.',
      'Not termites. Do not call them termites. They know.',
    ],
    parts: [
      { s: 'ball', d: [0.035], at: [0, 0.035, 0.1], c: 0x5a1f12, seg: 6 },          // head
      { s: 'ball', d: [0.04], at: [0, 0.04, 0.03], c: 0x5a1f12, seg: 6 },           // thorax
      { s: 'ball', d: [0.06], at: [0, 0.06, -0.07], c: 0x5a1f12, seg: 6 },         // abdomen
      { s: 'cyl', d: [0.008, 0.008, 0.16], at: [0.07, 0.047, 0.05], rot: [0, 0, 60], c: 0x5a1f12, seg: 4, mirror: true }, // legs, front pair
      { s: 'cyl', d: [0.008, 0.008, 0.16], at: [0.07, 0.047, 0], rot: [0, 0, 60], c: 0x5a1f12, seg: 4, mirror: true },    // legs, middle pair
      { s: 'cyl', d: [0.008, 0.008, 0.16], at: [0.07, 0.047, -0.06], rot: [0, 0, 60], c: 0x5a1f12, seg: 4, mirror: true }, // legs, back pair
      { s: 'cyl', d: [0.005, 0.005, 0.08], at: [0.02, 0.085, 0.12], rot: [40, 0, 0], c: 0x5a1f12, seg: 4, mirror: true },  // antennae
      { s: 'box', d: [0.04, 0.02, 0.04], at: [0, 0.125, -0.07], c: 'white' },      // sugar cube on its back
    ],
  },
  {
    id: 'rootwell-control-tower', name: 'Rootwell Control Tower', category: 'prop', uses: ['place'],
    tags: ['tower', 'control', 'airfield', 'runway', 'brick', 'beacon', 'radio', 'cab', 'aeronautics', 'gta', 'rootwell'], emoji: [],
    footprint: { r: 2.5, h: 10.5 },
    about: 'Gnome Theft Auto: the Rootwell Control Tower. A very small tower: a square brick stalk 7 m tall, a glazed cab on top with dark panes and a white frame, a flat roof, a little radio mast and a red beacon. Door on +z. Life-size metres.',
    examine: [
      'A very small tower of red brick with a glazed cab on top, a little radio mast and a red beacon that is never quite switched off.',
      'Saying: the tower can see every plane on the field and says nothing about any of them, which is the proper manner for a tower.',
      'Tip: the door is at the bottom and the stairs are very long. Nobody has yet climbed to the cab without stopping for tea.',
      'Joke: the field has one working plane and four students. The tower keeps track of all five, and has been asked to stop counting the students.',
      'Someone has written CLEARED on the inside of the cab glass in grease pencil, and nobody has cleared it since.',
    ],
    parts: [
      { s: 'box', d: [3.0, 7.0, 3.0], at: [0, 3.5, 0], c: 'terracotta' },                // brick stalk
      { s: 'box', d: [0.7, 1.6, 0.04], at: [0, 0.8, 1.53], c: 'wood-dark' },              // door
      { s: 'box', d: [4.0, 2.4, 4.0], at: [0, 8.15, 0], c: 'white' },                    // glazed cab
      { s: 'box', d: [3.2, 1.6, 0.03], at: [0, 8.15, 2.02], c: 'ink', name: 'window' },  // cab pane, +z
      { s: 'box', d: [3.2, 1.6, 0.03], at: [0, 8.15, -2.02], c: 'ink', name: 'window' }, // cab pane, -z
      { s: 'box', d: [0.03, 1.6, 3.2], at: [2.02, 8.15, 0], c: 'ink', name: 'window' },  // cab pane, +x
      { s: 'box', d: [0.03, 1.6, 3.2], at: [-2.02, 8.15, 0], c: 'ink', name: 'window' }, // cab pane, -x
      { s: 'box', d: [0.2, 2.4, 0.2], at: [2.0, 8.15, 2.0], c: 'white', mirror: true },  // cab corner posts, front
      { s: 'box', d: [0.2, 2.4, 0.2], at: [2.0, 8.15, -2.0], c: 'white', mirror: true }, // cab corner posts, back
      { s: 'box', d: [4.2, 0.2, 4.2], at: [0, 9.43, 0], c: 'white' },                    // flat roof
      { s: 'cyl', d: [0.03, 0.03, 1.0], at: [0.8, 10.0, 0.8], c: 'steel', seg: 6 },      // radio mast
      { s: 'ball', d: [0.08], at: [0.8, 10.6, 0.8], c: 'red', glow: true, seg: 6 },      // beacon
    ],
  },
  {
    id: 'windsock-mast', name: 'Windsock Mast', category: 'prop', uses: ['place'],
    tags: ['windsock', 'sock', 'mast', 'pole', 'wind', 'airfield', 'runway', 'stripes', 'flag', 'gta', 'rootwell'], emoji: [],
    footprint: { r: 0.5, h: 6.3 },
    about: 'Gnome Theft Auto: the Windsock Mast. A 6 m white pole on a stone base, a swivel and arm at the top and an orange and white striped windsock streaming toward +x. Life-size metres.',
    examine: [
      'A tall white pole on a stone base, topped by a swivel and a striped orange and white windsock streaming out on the breeze.',
      'Saying: a sock that points the way the wind blows has never once been wrong about the weather, only about where anyone is going.',
      'Tip: the closer the sock lies to the pole, the stronger the wind. A limp sock means it is time to go indoors and wait.',
      'Joke: the windsock is the only thing on Rootwell Field that has never once been late for take-off.',
      'A small brass plate on the base says the mast was a gift from the department, and that it was not a gift the department had asked for.',
    ],
    parts: [
      { s: 'cyl', d: [0.5, 0.5, 0.3], at: [0, 0.15, 0], c: 'stone', seg: 10 },           // concrete base
      { s: 'cyl', d: [0.06, 0.06, 6.0], at: [0, 3.2, 0], c: 'white', seg: 6 },           // pole
      { s: 'ball', d: [0.07], at: [0, 6.2, 0], c: 'steel', seg: 6 },                    // swivel
      { s: 'cyl', d: [0.025, 0.025, 0.9], at: [0.45, 6.2, 0], rot: [0, 0, 90], c: 'steel', seg: 4 }, // arm
      { s: 'ring', d: [0.2, 0.02], at: [0.9, 6.2, 0], rot: [0, 90, 0], c: 'white', seg: 8 },        // mouth hoop
      { s: 'cyl', d: [0.2, 0.2, 0.45], at: [1.2, 6.2, 0], rot: [0, 0, -98], c: 'orange', seg: 8 },  // sock, stripe 1
      { s: 'cyl', d: [0.16, 0.16, 0.45], at: [1.67, 6.2, 0], rot: [0, 0, -98], c: 'white', seg: 8 }, // sock, stripe 2
      { s: 'cyl', d: [0.13, 0.13, 0.45], at: [2.14, 6.2, 0], rot: [0, 0, -98], c: 'orange', seg: 8 }, // sock, stripe 3
      { s: 'cyl', d: [0.1, 0.1, 0.45], at: [2.6, 6.2, 0], rot: [0, 0, -98], c: 'white', seg: 8 },   // sock, tail
    ],
  },
  {
    id: 'runway-edge-light', name: 'Runway Edge Light', category: 'prop', uses: ['place'],
    tags: ['light', 'lamp', 'runway', 'edge', 'airfield', 'beacon', 'glow', 'post', 'gta', 'rootwell'], emoji: [],
    about: 'Gnome Theft Auto: a runway edge light. A squat grey frangible post about 0.45 m tall with a clear dome that glows pale yellow. Tint takes the dome colour (spark by default). Life-size metres.',
    examine: [
      'A squat grey post with a clear dome on top, glowing pale yellow to show the way down the runway in the dark.',
      'Saying: a light on the edge of the way is a promise that the way has an edge, which is more than the lawn can say.',
      'Tip: stand just inside the lights, not on them. The lights are for the planes, and the planes are not known for looking down.',
      'Joke: there are four lights on each side of the runway and only one plane. The plane has been very understanding about the arithmetic.',
      'The dome is cracked along one side, and someone has glued a small pale patch over the crack that is not, technically, a patch.',
    ],
    tint: 'spark',
    parts: [
      { s: 'cyl', d: [0.03, 0.03, 0.3], at: [0, 0.15, 0], c: 'stone', seg: 6 },             // frangible post
      { s: 'ball', d: [0.09], at: [0, 0.36, 0], c: 'tint', glow: true, seg: 8 },            // dome light
    ],
  },
  {
    id: 'runway-number-board', name: 'Runway Number Board', category: 'prop', uses: ['place'],
    tags: ['board', 'sign', 'runway', 'number', 'threshold', 'airfield', 'white', 'painted', 'gta', 'rootwell'], emoji: [],
    footprint: { r: 1.3, h: 2.2 },
    about: 'Gnome Theft Auto: the Runway Number Board. A painted board about 2.4 m wide and 1.2 m tall on two legs, white with a dark border, for a text plate of the runway number. Life-size metres.',
    examine: [
      'A white board on two legs, dark-bordered and plain-faced, waiting beside the threshold for someone to write a number on it.',
      'Saying: a number on the runway is a promise about which way to face, and gnomes have always been a little confused about promises.',
      'Tip: read the board from the end of the runway. From the side it says nothing useful at all.',
      'Joke: the number is written on by whichever student is holding the brush today, and the brush is always the same brush.',
      'The face is blank now. It was last painted with the number of the runway that was there before the runway was moved.',
    ],
    parts: [
      { s: 'box', d: [0.12, 1.02, 0.12], at: [0.9, 0.51, -0.06], c: 'wood' },                // leg, east
      { s: 'box', d: [0.12, 1.02, 0.12], at: [-0.9, 0.51, -0.06], c: 'wood' },               // leg, west
      { s: 'box', d: [2.4, 1.2, 0.06], at: [0, 1.6, 0], c: 'ink' },                           // dark border
      { s: 'box', d: [2.2, 1.0, 0.02], at: [0, 1.6, 0.035], c: 'white' },                    // plain white face
    ],
  },
  {
    id: 'fuel-cart', name: 'Fuel Cart', category: 'prop', uses: ['place'],
    tags: ['fuel', 'cart', 'trailer', 'tank', 'hose', 'airfield', 'runway', 'aviation', 'wheel', 'gta', 'rootwell'], emoji: [],
    footprint: { r: 1.4, h: 1.0 },
    about: 'Gnome Theft Auto: the Fuel Cart. A little aviation fuel trailer about 2.6 m long: a red tank lying along it, two wheels, a tow bar, a coiled hose reel at the back and a no smoking disc. Life-size metres.',
    examine: [
      'A low trailer with a fat red tank lying along it, two wheels, a tow bar at the front and a hose reel coiled up at the back.',
      'Saying: the red tank is for flying things, and the flying things are for going up, and the cart is for going nowhere in particular.',
      'Tip: wind the hose back onto the reel before you go. It is much easier to find the next time than it is to find the end.',
      'Joke: the NO SMOKING disc is painted on, and the cart has been told it is not allowed to take that personally.',
      'A gnome once tried to pull the cart up the hill with a rope. The cart has not been up the hill since, and neither has the gnome.',
    ],
    parts: [
      { s: 'box', d: [0.8, 0.12, 2.2], at: [0, 0.3, 0], c: 'iron-dark' },                       // chassis
      { s: 'cyl', d: [0.32, 0.32, 1.8], at: [0, 0.62, 0], rot: [90, 0, 0], c: 'red', seg: 10 }, // fuel tank
      { s: 'cyl', d: [0.28, 0.28, 0.12], at: [0.42, 0.28, 0], rot: [0, 0, 90], c: 'black', seg: 10, mirror: true }, // wheels
      { s: 'box', d: [0.08, 0.08, 0.7], at: [0, 0.3, 1.46], c: 'steel' },                     // tow bar
      { s: 'cyl', d: [0.16, 0.16, 0.14], at: [0, 0.5, -1.05], rot: [90, 0, 0], c: 'black', seg: 8 }, // hose reel
      { s: 'ring', d: [0.14, 0.04], at: [0, 0.5, -1.2], c: 'black', seg: 8 },                 // coiled hose
      { s: 'cyl', d: [0.12, 0.12, 0.03], at: [0.335, 0.62, 0], rot: [0, 0, 90], c: 'white', seg: 10 }, // no smoking disc
      { s: 'ring', d: [0.12, 0.015], at: [0.345, 0.62, 0], rot: [0, 90, 0], c: 'red', seg: 8 },  // no smoking ring
    ],
  },
];
