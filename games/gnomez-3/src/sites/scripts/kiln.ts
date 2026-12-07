import type { SiteScript } from '../scriptTypes';

const hearth = { dx: 0, dy: 4, r: 4 };
const shelves = { dx: -12, dy: -6, r: 5 };

export const kiln: SiteScript = {
  id: 'kiln',
  beats: [
    {
      id: 'firing',
      when: [{ kind: 'use', area: hearth, label: 'Light the hearth', item: 'mats', n: 4, take: true }],
      then: [
        { do: 'flag', key: 'kilnFired' },
        { do: 'lit', on: true },
        { do: 'say', text: 'The first firing. The bricks tick, then glow. Nobody says anything.' },
      ],
    },
    {
      id: 'shelves',
      when: [{ kind: 'flag', key: 'kilnFired' }, { kind: 'hold', area: shelves, seconds: 15 }],
      then: [
        {
          do: 'note',
          title: 'The clay figures',
          body: 'Rows of small figures on the shelves, unglazed, each with a pinched face. Some are cracked. They are warm. They look very much like gnomes, and one of them is wearing your hat. You put it back, gently, in case it is not finished.',
        },
        { do: 'give', item: 'meds', n: 1 },
      ],
    },
    {
      id: 'owned',
      when: [{ kind: 'owns', who: 'player' }],
      then: [{ do: 'say', text: 'The Kiln is yours. More gnomes will be born, and your fallen can be fired anew here.' }],
    },
  ],
};
