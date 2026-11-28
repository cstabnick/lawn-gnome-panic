// The named characters: who speaks in cutscenes and radio calls, how they look and sound. Data only.
import { GNORMAN_LOOK, getMyGnome, type GnomeLook } from '@lawn/gnome';
import type { VoiceSpec } from '@lawn/mutter';

export type CastId = 'player' | 'gaffer' | 'tansy' | 'sodwell' | 'trooper' | 'lookout';

export interface CastMember {
  id: CastId;
  /** Name on the subtitle card / radio panel. */
  name: string;
  /** Short tag under the name on the radio panel. */
  role: string;
  /** The model look. Use castLook(id) to read it (the player's gnome is resolved there). */
  look: GnomeLook;
  voice: VoiceSpec;
  /** Prefab ids worn by default (head, held). */
  gear?: { head?: string; hand?: string };
  /** Radio panel portrait colour. */
  color: string;
}

const look = (o: Partial<GnomeLook>): GnomeLook => ({ ...GNORMAN_LOOK, equipment: {}, ...o });

/** Camo colours shared by every Neatline trooper. */
export const TROOPER_LOOK = look({ hat: 0x4b5a2c, shirt: 0x5d6b3b, pants: 0x3c4627, boots: 0x1d1d16, beard: 0x8a7a5a });

/** Fallback look for the player when they have not made a gnome: a dark infiltration suit and a red hat. */
export const PLAYER_FALLBACK_LOOK = look({ hat: 0xc8322b, shirt: 0x2a3238, pants: 0x1f262b, boots: 0x111111, beard: 0xe8e8e8 });

export const CAST: Record<CastId, CastMember> = {
  player: {
    id: 'player', name: 'Garden Snake', role: 'Infiltrator', look: PLAYER_FALLBACK_LOOK,
    voice: { hz: 96, speed: 1.05, wave: 'saw' }, color: '#c8322b',
  },
  gaffer: {
    id: 'gaffer', name: 'Gaffer Bramblewick', role: 'Mission command', color: '#7a8a4a',
    look: look({ hat: 0x5a6b2a, shirt: 0x6b5a3a, pants: 0x3a3a2a, beard: 0xdddddd, glasses: true }),
    voice: { hz: 76, speed: 0.9, wave: 'square', wobble: 0.3 },
  },
  tansy: {
    id: 'tansy', name: 'Tansy Wirewick', role: 'Gadgets & maps', color: '#e0a040',
    look: look({ hat: 0x2f8fa8, shirt: 0xe0a040, beard: null, hair: { color: 0xb05a2a, style: 'pigtails' }, glasses: true, freckles: true }),
    voice: { hz: 134, speed: 1.3, style: 'syllables' },
  },
  sodwell: {
    id: 'sodwell', name: 'Commandant Sodwell', role: 'The Neatline', color: '#b02a2a',
    look: look({ hat: 0x1a1a1a, shirt: 0x7a1f1f, pants: 0x1a1a1a, boots: 0x0d0d0d, beard: 0x3a3a3a }),
    voice: { hz: 68, speed: 0.85, wave: 'saw' },
    gear: { head: 'hp-turf-helmet' },
  },
  trooper: {
    id: 'trooper', name: 'Trooper', role: 'The Neatline', color: '#5d6b3b', look: TROOPER_LOOK,
    voice: { hz: 104, speed: 1.1 }, gear: { head: 'hp-turf-helmet', hand: 'acorn-rifle' },
  },
  lookout: {
    id: 'lookout', name: 'Lookout', role: 'The Neatline', color: '#5d6b3b', look: TROOPER_LOOK,
    voice: { hz: 118, speed: 1.2 }, gear: { head: 'hp-turf-helmet', hand: 'acorn-rifle' },
  },
};

/** The look to build for a cast member. 'player' wears the player's own gnome when they made one. */
export function castLook(id: CastId): GnomeLook {
  if (id === 'player') return getMyGnome()?.look ?? PLAYER_FALLBACK_LOOK;
  return CAST[id].look;
}

/** The display name. The player is always the codename Garden Snake (their gnome's look is still worn). */
export function castName(id: CastId): string {
  return CAST[id].name;
}
