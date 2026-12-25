import type { SiteScript } from '../scriptTypes';

const bench = { dx: -8, dy: 4, r: 4 };
const padlock = { dx: 0, dy: -9, r: 5 };
const toolwall = { dx: 10, dy: 2, r: 4 };
const yard = { dx: 0, dy: 0, r: 20 };

export const shed: SiteScript = {
  id: 'shed',
  beats: [
    {
      id: 'bench',
      when: [{ kind: 'use', area: bench, label: 'Work at the bench', item: 'mats', n: 2, take: true }],
      then: [
        { do: 'say', text: 'A nail, two offcuts and a Tall vice. You make something with an edge.' },
        { do: 'give', item: 'gear', n: 1 },
      ],
    },
    {
      id: 'padlock',
      when: [{ kind: 'hold', area: padlock, seconds: 15 }],
      then: [
        {
          do: 'note',
          title: 'The padlock',
          body: 'It is the size of a cart. It has a slot in it for a key the shape of a small tree. Nobody has opened it, and the gap under the door is easier. Scratched into the brass, at gnome height, are tally marks. Somebody counted days here.',
        },
        { do: 'rumour', quality: 0.4 },
      ],
    },
    {
      id: 'toolwall',
      when: [{ kind: 'use', area: toolwall, label: 'Take a tool from the wall' }],
      then: [
        { do: 'say', text: 'A spade, hung by its neck. Longer than three gnomes. The blade end is a fine spear.' },
        { do: 'give', item: 'gear', n: 2 },
      ],
    },
    {
      id: 'owned',
      when: [{ kind: 'owns', who: 'player' }, { kind: 'time', fromHour: 0, toHour: 24, area: yard }],
      then: [
        { do: 'say', text: 'The Shed is yours. The works can run, and the scrap is yours to sort.' },
        { do: 'give', item: 'mats', n: 4 },
      ],
    },
  ],
};
