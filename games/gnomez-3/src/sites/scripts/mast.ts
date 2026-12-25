import type { SiteScript } from '../scriptTypes';

const foot = { dx: 0, dy: 3, r: 4 };

export const mast: SiteScript = {
  id: 'mast',
  beats: [
    {
      id: 'lamp',
      when: [{ kind: 'use', area: foot, label: 'Wake the red lamp', item: 'mats', n: 1, take: true }],
      then: [
        { do: 'lit', on: true },
        { do: 'rumour', quality: 0.8 },
        { do: 'say', text: 'The red lamp comes on, high up. Everything in the Fencelands can see it now.' },
      ],
    },
    {
      id: 'hum',
      when: [{ kind: 'time', fromHour: 18, toHour: 6, area: foot }, { kind: 'hold', area: foot, seconds: 25 }],
      then: [
        {
          do: 'note',
          title: 'The hum',
          body: 'Put your ear to the concrete and it hums. The hum almost has words in it. It almost has a voice, and the voice is almost patient. It sounds like someone saying a name, over and over, to a room where nobody is.',
        },
        { do: 'rumour', quality: 0.5 },
      ],
      once: false,
      cooldownS: 300,
    },
    {
      id: 'owned',
      when: [{ kind: 'owns', who: 'player' }],
      then: [
        { do: 'say', text: 'The Mast is yours. Its map is open to you now, and it hears for you.' },
        { do: 'rumour', quality: 1 },
      ],
    },
  ],
};
