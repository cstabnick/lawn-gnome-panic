// Eelwick's two scenes (W3-3): they happen only in the Loch Moss glen. Same shape as life-c.ts.
import type { EventDef } from '../types';
import { inGlen } from '../../lochMoss/glen';
import { make, put } from './life-c';

const TANGLED_LINE = make({
  id: 'glen-tangled-line',
  title: 'Tangled Line',
  hint: 'One fisherman, one heron, one knotted line',
  weight: 1.5,
  cooldown: 200,
  duration: 80,
  when: (c) => inGlen(c.px, c.pz, 40),
  cast: [{ name: 'Barb Wrasse', dx: 0, dz: 0, look: { hat: 0x3a7a8a, shirt: 0x8a5a3a, beard: 0xa88a5a } }],
  props: [{ id: 'grey-heron', dx: 1.6, dz: 0.8 }],
  lines: [
    'Hold still. It is only a bit round the ankle. And the other ankle.',
    'Now it is round the heron. Heron, you are not helping.',
    'That is a stone one, Wilmot says. This one is cross AND alive.',
    'It is eleven years of line and every yard of it is on me.',
  ],
  endAt: 60,
  endLine: 'Cut free. The heron has left without a word. Rude.',
  reward: { acorns: 30, reason: 'Stood by at the tangle', stand: 6, radius: 7, line: 'A tip: never cast on a Tuesday. Here, for the trouble.' },
  motion(s, t) {
    // Barb turns on the spot as the line winds him in; the heron stalks round him, one step behind.
    const a = t * 0.8;
    s.cast[0].face(s.at.x + Math.cos(a) * 5, s.at.z + Math.sin(a) * 5);
    put(s.kit, s.props[0], s.at.x + Math.cos(a) * 1.8, s.at.z + Math.sin(a) * 1.8, -a, Math.abs(Math.sin(t * 2)) * 0.05);
  },
});

const GOOSE_GATE = make({
  id: 'glen-goose-gate',
  title: 'Goose Gate',
  hint: 'Stand still and outwait the goose',
  weight: 1.5,
  cooldown: 200,
  duration: 70,
  when: (c) => inGlen(c.px, c.pz, 40),
  cast: [{ name: 'Ottoline Sprat', dx: -4, dz: 0, look: { hat: 0x4e7a32, shirt: 0xd9b84a } }],
  props: [
    { id: 'field-gate', dx: 0, dz: 0 },
    { id: 'squirrel', dx: 0, dz: 0.9, scale: 1.2 },
  ],
  lines: [
    'HONK yourself. That is my smoker and my gate.',
    'Do not run at it. Never run at it. It likes that.',
    'Stand quiet, friend. It cannot abide a gnome that is not doing anything.',
    'There. It is looking at the pond. Nobody move.',
  ],
  endAt: 55,
  endLine: 'It has gone. It always goes. It just has to be seen to have won.',
  reward: { acorns: 30, reason: 'Outwaited the goose', stand: 6, radius: 8, line: 'You stood like a post. Have an eel, and a few Acorns.' },
  motion(s, t) {
    // The goose squares up to the gate, hissing in place; Ottoline keeps her distance and watches it.
    s.cast[0].face(s.at.x, s.at.z);
    put(s.kit, s.props[1], s.at.x, s.at.z + 0.9, Math.PI + Math.sin(t * 1.5) * 0.3, Math.abs(Math.sin(t * 3)) * 0.04);
  },
});

export const LIFE_GLEN: readonly EventDef[] = [TANGLED_LINE, GOOSE_GATE];
