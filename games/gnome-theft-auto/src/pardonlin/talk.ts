// Pardonlin's signs do not carry text any more: what they used to say, the townsfolk say (the user prefers it from
// characters). A TalkSpot is one gnome standing where a few signs hung, saying one short line per approach, in turn.
// The spots are data in talk/<district>.ts; this module turns them into the ambient gnomes app.ts makes.
import type { GnomeLook } from '@lawn/gnome';
import type { AmbientGnomeDef } from '../npc/ambientGnomes';
import { TALK_GARDENS } from './talk/gardens';
import { TALK_LEFT_BANK } from './talk/leftBank';
import { TALK_OLD_TOWN } from './talk/oldTown';
import { TALK_TEACUP_QUAYS } from './talk/teacupQuays';

export interface TalkSpot {
  /** `pl-talk-<district>-<nn>`: unique across the town. */
  id: string;
  /** A Continental's name (first name and a surname that is a pun, as the other residents have). */
  name: string;
  x: number;
  z: number;
  yaw: number;
  /** One short line each (at most MAX_LINE characters), in the gnome's own voice: first or second person, no signage. */
  lines: readonly string[];
}

/** No line is longer than this (the bubble shows three wrapped rows). */
export const MAX_LINE = 90;

export const TALK_SPOTS: readonly TalkSpot[] = [...TALK_OLD_TOWN, ...TALK_TEACUP_QUAYS, ...TALK_LEFT_BANK, ...TALK_GARDENS];

const LOOKS: readonly Partial<GnomeLook>[] = [
  { hat: 0x1f2a44, shirt: 0xf5efe4, skin: 0xf1c27d },
  { hat: 0x7a1f2b, shirt: 0x1f4f8f, skin: 0xe0ac69 },
  { hat: 0x2e4a2e, shirt: 0xf5efe4, skin: 0x8d5524 },
  { hat: 0x1f2a44, shirt: 0x1f4f8f, skin: 0xc68642, glasses: true },
  { hat: 0x7a1f2b, shirt: 0xf5efe4, skin: 0xffdbac, beard: null },
  { hat: 0x2e4a2e, shirt: 0x1f4f8f, skin: 0x5c3a21 },
];

/** The talkers as ambient gnomes. The look is picked by position in the list, so it is stable between builds. */
export function talkResidents(): AmbientGnomeDef[] {
  return TALK_SPOTS.filter((s) => s.lines.length > 0).map((s, i) => ({
    id: s.id,
    name: s.name,
    x: s.x,
    z: s.z,
    yaw: s.yaw,
    look: LOOKS[i % LOOKS.length],
    bubble: s.lines[0],
    lines: s.lines,
  }));
}
