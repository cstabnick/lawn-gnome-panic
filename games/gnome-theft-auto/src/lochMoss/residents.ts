// The five residents of Eelwick, the Loch Moss glen village (docs/lore/entries/apocrypha/eelwick.md). Pure data.
import type { GnomeLook } from '@lawn/gnome';

export const GLEN_VILLAGE = 'Eelwick';

export interface GlenResident {
  id: 'r1' | 'r2' | 'r3' | 'r4' | 'r5';
  name: string;
  role: string;
  look: Partial<GnomeLook>;
  lines: readonly string[];
}

export const GLEN_RESIDENTS: readonly GlenResident[] = [
  {
    id: 'r1',
    name: 'Grate Bellowes',
    role: 'Retired stoker of the Watering-Can Steamer',
    look: { hat: 0xa33a2a, shirt: 0x3a3532, pants: 0x2c2a28, beard: 0xb8b8b8 },
    lines: [
      'Forty years I fed that boiler. Now I feed the kettle, and it is less grateful.',
      'Hear that whistle? Ten minutes late. She never was punctual with her coal.',
      'I only shovel in my sleep now. The neighbours say it is very thorough.',
    ],
  },
  {
    id: 'r2',
    name: 'Ottoline Sprat',
    role: 'Keeps the eel smoker, at war with a goose',
    look: { hat: 0x4e7a32, shirt: 0xd9b84a, pants: 0x5a4a38, beard: null, dress: true },
    lines: [
      'Best smoked eel on the loch. Mind the gate. Mind the GATE.',
      'That goose has been here since before the smoker. It thinks I am the lodger.',
      'I have never once opened that smoker door myself. Do not ask who does.',
    ],
  },
  {
    id: 'r3',
    name: 'Nettle Skein',
    role: 'Net-mender; knits for Driftwood\'s dinghies',
    look: { hat: 0xb89a62, shirt: 0x4a6a9a, pants: 0x3a3a4a, beard: 0x8a6a4a },
    lines: [
      'If it holds water out, I did not make it. If it holds fish in, I did.',
      'Driftwood wants seat-covers for the whole fleet. It is one dinghy. He calls it a fleet.',
      'The loch tears these nets worse every year. I do not ask with what.',
    ],
  },
  {
    id: 'r4',
    name: 'Wilmot Dunlin',
    role: 'Bothy-dweller who is certain the stone heron is resting',
    look: { hat: 0x7a7a82, shirt: 0x6a7a5a, pants: 0x4a4a42, beard: 0xdddddd, glasses: true },
    lines: [
      'Shh. He is resting. Been resting a good while now.',
      'I leave him a crust on Sundays. It is always gone by Monday. Mostly.',
      'Do not wake him. He is cross when he is woken. Probably.',
    ],
  },
  {
    id: 'r5',
    name: 'Barb Wrasse',
    role: 'Fisherman whose line is always tangled; has views on Old Mossjaw',
    look: { hat: 0x3a7a8a, shirt: 0x8a5a3a, pants: 0x3a3a2a, beard: 0xa88a5a },
    lines: [
      'Eleven years after that carp. Three boots, a bell and a very surprised duck.',
      'He is not a carp. A carp would have given up by now.',
      'My line tangles itself in the night. I have stopped asking how.',
    ],
  },
];
