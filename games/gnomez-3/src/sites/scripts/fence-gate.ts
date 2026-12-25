import type { SiteScript } from '../scriptTypes';

const gate = { dx: 0, dy: 0, r: 8 };
const chain = { dx: 3, dy: 0, r: 3 };

export const fenceGate: SiteScript = {
  id: 'fence-gate',
  beats: [
    {
      id: 'arrive',
      when: [{ kind: 'enter', area: gate }],
      then: [
        { do: 'say', text: 'The gate. Grey timber, taller than any hill you know. Beyond it, you are told, is everything else.' },
        { do: 'rumour', quality: 0.3 },
      ],
    },
    {
      id: 'knock',
      when: [{ kind: 'time', fromHour: 20, toHour: 4, area: gate }, { kind: 'hold', area: gate, seconds: 20 }],
      then: [
        {
          do: 'note',
          title: 'The knock',
          body: 'Three knocks from the far side, slow and evenly spaced, like someone who has been told to wait. The wood does not shake. It may be wind. You count to a hundred, and it comes again, and this time it sounds closer to the ground.',
        },
      ],
    },
    {
      id: 'chain',
      when: [{ kind: 'use', area: chain, label: 'Try the chain' }],
      then: [{ do: 'say', text: 'You pull. The chain does not move. It has not moved in a very long time.' }],
      once: false,
    },
    {
      id: 'owned',
      when: [{ kind: 'owns', who: 'player' }],
      then: [{ do: 'say', text: 'The Gate is yours. Traders may come, if they can be believed.' }],
    },
  ],
};
