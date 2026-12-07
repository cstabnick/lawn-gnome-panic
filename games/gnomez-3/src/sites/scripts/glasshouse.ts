import type { SiteScript } from '../scriptTypes';

const boiler = { dx: -14, dy: 6, r: 4 };
const beds = { dx: 6, dy: -4, r: 12 };
const vault = { dx: 20, dy: 10, r: 4 };
const hall = { dx: 0, dy: 0, r: 30 };

export const glasshouse: SiteScript = {
  id: 'glasshouse',
  beats: [
    {
      id: 'boiler',
      when: [{ kind: 'use', area: boiler, label: 'Feed the boiler', item: 'mats', n: 3, take: true }],
      then: [
        { do: 'flag', key: 'boilerLit' },
        { do: 'lit', on: true },
        { do: 'say', text: 'The boiler coughs, thinks about it, and lights. Pipes tick all down the glass.' },
      ],
    },
    {
      id: 'beds',
      when: [{ kind: 'flag', key: 'boilerLit' }, { kind: 'hold', area: beds, seconds: 20 }],
      then: [
        { do: 'say', text: 'Warm soil. The Tall Ones left it knowing what to do. You dig up supper.' },
        { do: 'give', item: 'food', n: 3 },
      ],
    },
    {
      id: 'vault',
      when: [{ kind: 'flag', key: 'boilerLit' }, { kind: 'use', area: vault, label: 'Open the seed vault' }],
      then: [
        {
          do: 'note',
          title: 'The seed vault',
          body: 'A tin chest under the potting bench, damp-proof, with the lid sprung by the heat. Inside: paper packets in a Tall script, a tin of pills, and a small bottle with a label nobody can read. The packets are empty. The pills are not.',
        },
        { do: 'give', item: 'meds', n: 2 },
        { do: 'give', item: 'serum', n: 1 },
      ],
    },
    {
      id: 'night-glass',
      when: [{ kind: 'time', fromHour: 0, toHour: 4, area: hall }],
      then: [
        { do: 'say', text: 'Somewhere above, a pane gives with a sound like a bell. Something has its face to the glass.' },
        { do: 'rumour', quality: 0.3 },
      ],
    },
    {
      id: 'owned',
      when: [{ kind: 'owns', who: 'player' }],
      then: [{ do: 'say', text: 'The glass is yours now. Every farm you hold will give a little more.' }],
    },
  ],
};
