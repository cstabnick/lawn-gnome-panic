import type { SiteScript } from '../scriptTypes';

const garden = { dx: 0, dy: 0, r: 25 };
const still = { dx: -8, dy: -6, r: 4 };
const bedEdge = { dx: 12, dy: 4, r: 4 };
const bed = { dx: 0, dy: 0, r: 8 };

export const greyGarden: SiteScript = {
  id: 'grey-garden',
  beats: [
    {
      id: 'arrive',
      when: [{ kind: 'enter', area: garden }],
      then: [{ do: 'say', text: 'A smell like a lemon gone bad in a shed. The grey moss stops at the edge, as if told to.' }],
    },
    {
      id: 'still',
      when: [{ kind: 'use', area: still, label: 'Boil sourgrass', item: 'sourgrass', n: 3, take: true }],
      then: [
        { do: 'say', text: 'It boils down to something vile. You pour off the part that burns, for later.' },
        { do: 'give', item: 'torch', n: 2 },
      ],
    },
    {
      id: 'pick',
      when: [{ kind: 'use', area: bedEdge, label: 'Pick sourgrass' }],
      then: [
        { do: 'say', text: 'You cut a few stalks. Your eyes water. Nothing bites you.' },
        { do: 'give', item: 'sourgrass', n: 2 },
      ],
      once: false,
      cooldownS: 180,
    },
    {
      id: 'night-bed',
      when: [{ kind: 'time', fromHour: 20, toHour: 4, area: bed }, { kind: 'hold', area: bed, seconds: 15 }],
      then: [
        {
          do: 'note',
          title: 'Inside the ring',
          body: 'The Hatless stand at the edge of the moss and do not cross. There are a great many of them. They do not look at you, only at the plants, with an expression you have no word for. It might be longing. It might be hunger. It might be a memory of a chair.',
        },
        { do: 'rumour', quality: 0.5 },
      ],
    },
    {
      id: 'owned',
      when: [{ kind: 'owns', who: 'player' }],
      then: [{ do: 'say', text: 'The Garden is yours. Whoever holds the sourgrass holds a lever on everyone else.' }],
    },
  ],
};
