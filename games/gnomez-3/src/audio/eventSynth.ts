// Forked from games/dayg/src/audio/eventSynth.ts (E7.1); keep in step by hand.
// Recipes for the event sounds in eventSfx.ts. Pure: rendered to samples like synth.ts.
import type { EventSound } from './eventSfx';
import { blip, mix, noise, normalise, rng } from './synth';

export function renderEvent(sound: EventSound, sr: number): Float32Array {
  const r = rng(11);
  switch (sound) {
    case 'loot': return normalise(noise(sr, 0.14, 2500, 30, r), 0.3);                    // a rustle
    case 'eat': return normalise(blip(sr, 0.06, 500, 350, 40), 0.25);
    case 'drink': return normalise(blip(sr, 0.08, 300, 600, 30), 0.2);
    case 'light': return normalise(mix(noise(sr, 0.4, 1800, 6, r), blip(sr, 0.25, 200, 500, 8)), 0.3);   // a match strike and whoosh
    case 'bite': return normalise(mix(noise(sr, 0.18, 1200, 18, r, 0.6), blip(sr, 0.12, 140, 70, 20)), 0.5);
    case 'hurt': return normalise(mix(blip(sr, 0.15, 180, 90, 14), noise(sr, 0.08, 600, 40, r)), 0.45);
    case 'gunshot': return normalise(mix(noise(sr, 0.3, 5000, 10, r, 1), blip(sr, 0.2, 120, 40, 12)), 0.6);
  }
}
