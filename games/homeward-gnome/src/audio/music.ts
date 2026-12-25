// Background music per time of day, on the music bus. Quiet synth pads per location (docs/roadmaps/homeward-gnome/E1-areas.md).
import type { LocationId, PlaceId, Sim, Terrain, Vec2 } from '../types';
import { audioCtx, bus } from './context';
import { dayPhase } from '../rules/weather';
import { PLACES, SETTLEMENTS, settlementAt, zoneAt } from '../world/locations';

const CHORD_S = 8;               // seconds per chord; the loop has two chords
const MOVE_SPEED = 0.3;          // m/s: faster than this counts as moving
const MOVE_HOLD_S = 3;           // moving for this long fades the pad out
const REST_NEAR_M = 6;           // at night the pad plays only this close to a rest point
const PAD_TC = 1.0;              // setTargetAtTime time constant: about 3 s attack and release
const ZONE_TC = 1.4;             // about 4 s crossfade between zones
const PRESENCE_TC = 1.5;         // fade on the move and back in
const LOW_PASS_HZ = 900;
const LEVEL = 0.03;

// Hz per note. Soaks: Dmaj7 -> Gmaj9. Spillford: A -> F#m7. Cobblestair: Em9 -> Cmaj7.
const CHORDS: Record<LocationId, number[][]> = {
  soaks: [
    [146.83, 185.0, 220.0, 277.18],
    [196.0, 246.94, 293.66, 369.99, 440.0],
  ],
  spillford: [
    [220.0, 277.18, 329.63],
    [185.0, 220.0, 277.18, 329.63],
  ],
  cobblestair: [
    [164.81, 196.0, 246.94, 293.66, 369.99],
    [130.81, 164.81, 196.0, 246.94],
  ],
};

const REST_POINTS: Vec2[] = (Object.keys(SETTLEMENTS) as (keyof typeof SETTLEMENTS)[]).flatMap((id) => {
  const rest: PlaceId | null = SETTLEMENTS[id].rest;
  return rest ? [PLACES[rest]] : [];
});

interface Zone { gain: GainNode; sets: GainNode[] }
interface Pads { presence: GainNode; zones: Record<LocationId, Zone> }

// Each zone has one voice set per chord of its loop. Sets fade in and out with PAD_TC, so each chord
// swells in as the previous one fades out.
function buildPads(ctx: AudioContext, out: GainNode): Pads {
  const presence = ctx.createGain();
  presence.gain.value = 0;
  presence.connect(out);
  const zones = {} as Record<LocationId, Zone>;
  for (const id of Object.keys(CHORDS) as LocationId[]) {
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = LOW_PASS_HZ;
    lp.connect(presence);
    const gain = ctx.createGain();
    gain.gain.value = 0;
    gain.connect(lp);
    const sets = CHORDS[id].map((notes) => {
      const set = ctx.createGain();
      set.gain.value = 0;
      set.connect(gain);
      for (const f of notes) {
        // Two detuned voices per note: a triangle and a quieter saw.
        const voices: [OscillatorType, number, number][] = [['triangle', LEVEL, -6], ['sawtooth', LEVEL * 0.4, 6]];
        for (const [type, amp, detune] of voices) {
          const o = ctx.createOscillator();
          o.type = type;
          o.frequency.value = f;
          o.detune.value = detune;
          const g = ctx.createGain();
          g.gain.value = amp;
          o.connect(g);
          g.connect(set);
          o.start();
        }
      }
      return set;
    });
    zones[id] = { gain, sets };
  }
  return { presence, zones };
}

export function createMusic(sim: Sim, _t: Terrain): { update(dt: number): void } {
  let pads: Pads | null = null;
  let chordT = 0;                  // loop clock, wraps at two chords
  let chordIdx = -1;
  let movingT = 0;                 // seconds moving above MOVE_SPEED
  let zoneNow: LocationId | null = null;
  let presenceNow = -1;

  return {
    update(dt: number) {
      const ctx = audioCtx();
      const out = bus('music');
      if (!ctx || !out) return;
      if (!pads) pads = buildPads(ctx, out);
      const now = ctx.currentTime;
      const c = sim.carrier;
      const x = c.pos[0];
      const z = c.pos[2];

      const speed = Math.hypot(c.vel[0], c.vel[2]);
      movingT = speed > MOVE_SPEED ? movingT + dt : 0;

      // Chord loop: swap the voice sets when the chord changes.
      chordT = (chordT + dt) % (2 * CHORD_S);
      const idx = Math.floor(chordT / CHORD_S);
      if (idx !== chordIdx) {
        chordIdx = idx;
        for (const id of Object.keys(pads.zones) as LocationId[]) {
          pads.zones[id].sets.forEach((set, k) => set.gain.setTargetAtTime(k === idx ? 1 : 0, now, PAD_TC));
        }
      }

      // Zone crossfade.
      const zone = zoneAt(x, z);
      if (zone !== zoneNow) {
        zoneNow = zone;
        for (const id of Object.keys(pads.zones) as LocationId[]) {
          pads.zones[id].gain.gain.setTargetAtTime(id === zone ? 1 : 0, now, ZONE_TC);
        }
      }

      // Presence: silent while moving in the open, at night unless near a rest point, else on.
      const settled = settlementAt(x, z) !== null;
      const nearRest = REST_POINTS.some((p) => Math.hypot(p[0] - x, p[1] - z) <= REST_NEAR_M);
      const night = dayPhase(sim.world.clock) === 'night' && !nearRest;
      const quiet = movingT > MOVE_HOLD_S && !settled;
      const target = night || quiet ? 0 : 1;
      if (target !== presenceNow) {
        presenceNow = target;
        pads.presence.gain.setTargetAtTime(target, now, PRESENCE_TC);
      }
    },
  };
}
