// Gnome Theft Auto (FX08, G1#20): Bodega & Sons stock (shop-shelf-stocked, the cooler, the lottery stand, the paper rack).
import type { Part, PrefabDef } from '../types';

const BOX_COLOURS = ['red', 'yellow', 'blue', 'green', 'orange', 'pink', 'white'] as const;
const CAN_COLOURS = ['red', 'orange', 'green', 'yellow', 'blue', 'pink'] as const;

/** Four stocked shelves: cans in rows, boxes in front, a price strip on every lip. 1.8 x 0.5 x 1.6 m, front on +z. */
function shelfParts(): Part[] {
  const parts: Part[] = [
    { s: 'box', d: [1.8, 1.6, 0.03], at: [0, 0.8, -0.235], c: 'chalk' },                    // back panel (min.y = 0)
    { s: 'box', d: [0.05, 1.6, 0.5], at: [-0.875, 0.8, 0], c: 'steel' },                        // left upright
    { s: 'box', d: [0.05, 1.6, 0.5], at: [0.875, 0.8, 0], c: 'steel' },                         // right upright
    { s: 'box', d: [1.8, 0.04, 0.5], at: [0, 1.58, 0], c: 'red' },                            // top cap
    { s: 'box', d: [1.7, 0.08, 0.44], at: [0, 0.04, 0.01], c: 'iron-dark' },                        // plinth
  ];
  const levels = [0.08, 0.46, 0.84, 1.22];
  levels.forEach((y, li) => {
    if (li > 0) parts.push({ s: 'box', d: [1.7, 0.03, 0.46], at: [0, y - 0.015, 0.01], c: 'white' }); // shelf board
    parts.push({ s: 'box', d: [1.7, 0.035, 0.012], at: [0, y + 0.005, 0.245], c: 'white' });          // price strip on the lip
    for (let k = 0; k < 2; k++) {
      const col = CAN_COLOURS[(k * 2 + li) % CAN_COLOURS.length];
      parts.push({ s: 'cyl', d: [0.065, 0.065, 0.62], at: [-0.5 + k * 0.78, y + 0.06, -0.08], rot: [0, 0, 90], c: col, seg: 8 }); // a rolled row of tins
    }
    for (let k = 0; k < 3; k++) {
      const col = BOX_COLOURS[(k * 2 + li) % BOX_COLOURS.length];
      const h = 0.14 + ((k + li) % 3) * 0.04;
      parts.push({ s: 'box', d: [0.3, h, 0.12], at: [-0.55 + k * 0.55, y + h / 2, 0.1], c: col });
    }
  });
  return parts;
}

/** Glass-door drinks fridge: shell, frame, a pane inside the frame, red cans on boards. 0.9 x 0.7 x 1.9 m, front on +z. */
function coolerParts(): Part[] {
  const parts: Part[] = [
    { s: 'box', d: [0.9, 0.1, 0.7], at: [0, 0.05, 0], c: 'iron-dark' },                         // base (min.y = 0)
    { s: 'box', d: [0.9, 0.25, 0.7], at: [0, 1.775, 0], c: 'red' },                            // header box
    { s: 'box', d: [0.04, 1.55, 0.7], at: [-0.43, 0.875, 0], c: 'white' },                     // left side
    { s: 'box', d: [0.04, 1.55, 0.7], at: [0.43, 0.875, 0], c: 'white' },                      // right side
    { s: 'box', d: [0.82, 1.55, 0.04], at: [0, 0.875, -0.33], c: 'iron-dark' },                // back
    { s: 'box', d: [0.04, 1.55, 0.06], at: [-0.39, 0.875, 0.33], c: 'iron-dark' },             // frame left
    { s: 'box', d: [0.04, 1.55, 0.06], at: [0.39, 0.875, 0.33], c: 'iron-dark' },              // frame right
    { s: 'box', d: [0.74, 0.04, 0.06], at: [0, 0.12, 0.33], c: 'iron-dark' },                  // frame bottom
    { s: 'box', d: [0.74, 0.04, 0.06], at: [0, 1.63, 0.33], c: 'iron-dark' },                  // frame top
    { s: 'box', d: [0.03, 0.18, 0.04], at: [0.33, 0.9, 0.38], c: 'steel' },                    // door handle
    { s: 'box', d: [0.74, 1.47, 0.01], at: [0, 0.875, 0.33], c: 'glass', alpha: 0.25 },        // glass pane, inside the frame depth
    { s: 'box', d: [0.5, 0.1, 0.02], at: [0, 1.78, 0.36], c: 'white' },                        // header plate (text is a game sign)
  ];
  for (const y of [0.52, 0.92, 1.32]) parts.push({ s: 'box', d: [0.74, 0.02, 0.56], at: [0, y, 0], c: 'steel' }); // boards
  for (const y of [0.1, 0.53, 0.93, 1.33]) {
    parts.push({ s: 'box', d: [0.7, 0.13, 0.2], at: [-0.0, y + 0.065, -0.15], c: 'ruby' }); // back row, a block of cans
    for (let k = 0; k < 5; k++) {
      parts.push({ s: 'cyl', d: [0.06, 0.06, 0.13], at: [-0.3 + k * 0.15, y + 0.065, 0.1], c: k === 2 ? 'white' : 'red', seg: 6 });
    }
  }
  return parts;
}

/** Counter-top scratch-card rack. 0.34 x 0.2 x 0.5 m, front on +z. */
function lotteryParts(): Part[] {
  const parts: Part[] = [
    { s: 'box', d: [0.34, 0.03, 0.2], at: [0, 0.015, 0], c: 'iron-dark' },                     // foot (min.y = 0)
    { s: 'box', d: [0.3, 0.4, 0.02], at: [0, 0.23, -0.06], rot: [-12, 0, 0], c: 'iron' },      // leaning back board
    { s: 'box', d: [0.34, 0.1, 0.03], at: [0, 0.46, -0.03], c: 'gold' },                       // header plate
  ];
  const cols = ['yellow', 'green', 'pink', 'blue', 'orange'] as const;
  for (let r = 0; r < 3; r++) {
    parts.push({ s: 'box', d: [0.3, 0.012, 0.03], at: [0, 0.07 + r * 0.115, 0.0], c: 'iron-dark' }); // ledge
    for (let k = 0; k < 3; k++) {
      parts.push({ s: 'box', d: [0.085, 0.1, 0.006], at: [-0.1 + k * 0.1, 0.13 + r * 0.115, -0.025 + r * 0.004], rot: [-12, 0, 0], c: cols[(r * 2 + k) % cols.length] });
    }
  }
  return parts;
}

/** Wire newspaper rack with folded papers and a masthead header. 0.6 x 0.3 x 1.3 m, front on +z. */
function paperRackParts(): Part[] {
  const parts: Part[] = [
    { s: 'box', d: [0.03, 1.3, 0.03], at: [-0.28, 0.65, -0.12], c: 'iron-dark' },              // posts (min.y = 0)
    { s: 'box', d: [0.03, 1.3, 0.03], at: [0.28, 0.65, -0.12], c: 'iron-dark' },
    { s: 'box', d: [0.03, 0.9, 0.03], at: [-0.28, 0.45, 0.12], c: 'iron-dark' },
    { s: 'box', d: [0.03, 0.9, 0.03], at: [0.28, 0.45, 0.12], c: 'iron-dark' },
    { s: 'box', d: [0.58, 0.2, 0.03], at: [0, 1.15, -0.1], c: 'yellow' },                       // header board
    { s: 'box', d: [0.5, 0.08, 0.01], at: [0, 1.15, -0.082], c: 'black' },                      // masthead strip
  ];
  for (let r = 0; r < 3; r++) {
    const y = 0.15 + r * 0.28;
    parts.push({ s: 'box', d: [0.58, 0.02, 0.3], at: [0, y, 0], rot: [-10, 0, 0], c: 'iron' });   // sloped wire tray
    parts.push({ s: 'box', d: [0.58, 0.05, 0.015], at: [0, y + 0.02, 0.15], c: 'iron-dark' });    // front lip
    for (let k = 0; k < 3; k++) {
      parts.push({ s: 'box', d: [0.16, 0.012, 0.22], at: [-0.19 + k * 0.19, y + 0.03, 0.0], rot: [-10, 0, 0], c: k === 1 ? 'white' : 'chalk' });
      parts.push({ s: 'box', d: [0.12, 0.006, 0.03], at: [-0.19 + k * 0.19, y + 0.038, 0.06], rot: [-10, 0, 0], c: 'black' }); // headline
    }
  }
  return parts;
}

/** A 2 m spirit level lying on the floor along z: yellow body, two vials, black end caps. 0.13 x 2.08 x 0.06 m. */
function longLevelParts(): Part[] {
  return [
    { s: 'box', d: [0.12, 0.05, 2.0], at: [0, 0.025, 0], c: 'yellow' },                         // body (min.y = 0)
    { s: 'box', d: [0.05, 0.008, 0.2], at: [0, 0.054, 0.5], c: 'green' },                       // vials
    { s: 'box', d: [0.05, 0.008, 0.2], at: [0, 0.054, -0.5], c: 'green' },
    { s: 'ball', d: [0.014], at: [0, 0.062, 0.5], c: 'white', seg: 6 },                         // bubbles
    { s: 'ball', d: [0.014], at: [0, 0.062, -0.5], c: 'white', seg: 6 },
    { s: 'box', d: [0.13, 0.055, 0.04], at: [0, 0.0275, 1.02], c: 'black' },                    // end caps
    { s: 'box', d: [0.13, 0.055, 0.04], at: [0, 0.0275, -1.02], c: 'black' },
  ];
}

export const GTA_BODEGA_SHOP: readonly PrefabDef[] = [
  {
    id: 'shop-shelf-stocked', name: 'Stocked Shop Shelf', category: 'furniture', uses: ['place'],
    tags: ['gta', 'shop', 'shelf', 'gondola', 'cans', 'boxes', 'stock', 'price', 'bodega'], emoji: [],
    footprint: { r: 0.9, h: 1.6 },
    about: 'Gnome Theft Auto: a gondola shop shelf, 4 boards stocked with rows of cans and boxes in mixed colours and a price strip on every lip. 1.8 x 0.5 x 1.6 m, front on +z. No tint.',
    examine: [
      'A wooden shop shelf with four boards, every one of them loaded with tins in rows and boxes in leaning stacks, each with a little price strip.',
      'Saying: a full shelf is a promise, and a shelf with one gap in it is a promise that someone is trying to keep.',
      'Tip: the tins at the back are older than the tins at the front, and John does not turn them round on principle.',
      'Joke: the price strips are all handwritten, and not one price has changed since the strip was written, which is the real reason for the strips.',
      'Behind the pickled clover there is a spark plug, and nobody can say who put it there or what it is stocked next to.',
    ],
    parts: shelfParts(),
  },
  {
    id: 'acorn-cola-cooler', name: 'Acorn-Cola Cooler', category: 'furniture', uses: ['place'],
    tags: ['gta', 'shop', 'cooler', 'fridge', 'cola', 'acorn', 'glass', 'lukewarm', 'bodega'], emoji: [],
    footprint: { r: 0.5, h: 1.9 },
    about: 'Gnome Theft Auto: a glass-door drinks cooler with rows of red Acorn-Cola cans behind the pane and a red header. 0.9 x 0.7 x 1.9 m, front on +z. No tint.',
    examine: [
      'A tall white drinks fridge with a glass door, rows of red cans stacked behind the pane and a red box on top where the name goes.',
      'Saying: the cooler is a cooler in the way that a hat is a roof, in that it is a thing that sits over something and means well.',
      'Tip: the cans in the back are the coldest. That is a relative term, and the relative is a warm afternoon.',
      'Joke: the compressor has not hummed since the first week, and John says it is resting its voice for the sale.',
      'A sticker on the glass says what the cola is, and it has never once been wrong about it.',
    ],
    parts: coolerParts(),
  },
  {
    id: 'lottery-card-stand', name: 'Lottery Card Stand', category: 'prop', uses: ['place'],
    tags: ['gta', 'shop', 'lottery', 'scratch', 'cards', 'counter', 'rack', 'bodega'], emoji: [],
    footprint: { r: 0.18, h: 0.5 },
    about: 'Gnome Theft Auto: a counter-top scratch-card rack, three ledges of bright cards under a gold header. 0.34 x 0.2 x 0.5 m, front on +z. No tint.',
    examine: [
      'A small metal rack that leans back on the counter, with three ledges of brightly coloured scratch cards under a gold header.',
      'Saying: every card is a winner for somebody, and the somebody is always the gnome who is in the next street.',
      'Tip: scratch with a coin, not a thumbnail. A thumbnail wants to believe too much.',
      'Joke: the top prize is a second card, and nobody has ever dared to find out what the second card is the prize for.',
      'One card at the back has been scratched in full and never once claimed, and it still hangs there as a warning.',
    ],
    parts: lotteryParts(),
  },
  {
    id: 'newspaper-rack', name: 'Newspaper Rack', category: 'prop', uses: ['place'],
    tags: ['gta', 'shop', 'newspaper', 'rack', 'tattler', 'wire', 'papers', 'bodega'], emoji: [],
    footprint: { r: 0.35, h: 1.3 },
    about: 'Gnome Theft Auto: a wire newspaper rack with three sloped trays of folded papers and a yellow header board. 0.6 x 0.3 x 1.3 m, front on +z. No tint.',
    examine: [
      'A wire rack with three sloped trays, each one holding folded papers with a black headline strip, and a yellow board across the top.',
      'Saying: the Turfton Tattler is the only paper in Fescue, and for this reason it is always right about being the only paper.',
      'Tip: take the paper from the bottom tray. The top tray is read by everyone, and it shows.',
      'Joke: all three trays hold the same edition, and the edition is the same as yesterday, with a new date written on it by hand.',
      'The yellow header board has room for a masthead, and the masthead has room for a headline, and the headline has no room for the truth.',
    ],
    parts: paperRackParts(),
  },
  {
    id: 'levelright-long-level', name: 'Levelright Long Level', category: 'prop', uses: ['place'],
    tags: ['gta', 'level', 'spirit', 'levelright', 'bubble', 'vial', 'yellow', 'thorne', 'long'], emoji: [],
    footprint: { r: 1.0, h: 0.06 },
    about: 'Gnome Theft Auto: a 2 m yellow Levelright spirit level lying on the floor along z, two green vials with bubbles and black end caps. 0.13 x 2.08 x 0.06 m. No tint.',
    examine: [
      'A yellow spirit level two metres long, lying on the floor with a green vial at each end and one small bubble in each vial.',
      'Levelright saying: the bubble goes to the middle, and everything else must go to the bubble, including the floor.',
      'Tip: lay it on the top edge, not the side. The side is where the lawn goes out of square.',
      'Joke: it is calibrated to Thorne, which means that if Thorne leans, the level leans with him and says he is plumb.',
      'It has been lying on the sales floor since the first viewing, and the bubble has never once left the middle, out of loyalty.',
    ],
    parts: longLevelParts(),
  },
];
