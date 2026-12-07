import type { SiteScript } from '../scriptTypes';

const tap = { dx: 0, dy: 6, r: 3 };
const lid = { dx: 0, dy: -4, r: 5 };

export const waterButt: SiteScript = {
  id: 'water-butt',
  beats: [
    {
      id: 'tap',
      when: [{ kind: 'use', area: tap, label: 'Open the tap' }],
      then: [
        { do: 'say', text: 'The tap gives a slow, cold, sweet thread. You fill what you carry.' },
        { do: 'give', item: 'water', n: 3 },
      ],
      once: false,
      cooldownS: 120,
    },
    {
      id: 'lid',
      when: [{ kind: 'hold', area: lid, seconds: 10 }],
      then: [
        {
          do: 'note',
          title: 'The lid',
          body: 'The lid is a field of grey boards, and between two of them there is a gap. Gnomes say there is something at the bottom. You look, and it is only the dark. But the dark has little shoes in it, and a few hats, floating.',
        },
        { do: 'rumour', quality: 0.3 },
      ],
    },
    {
      id: 'owned',
      when: [{ kind: 'owns', who: 'player' }],
      then: [{ do: 'say', text: 'The Butt is yours. Whoever drinks nearby now drinks on your say.' }],
    },
  ],
};
