// Gnome Pop sound effects: WebAudio tones only (no files), generated from the sim's events.
import type { SimEvent } from './sim/types';

let ctx: AudioContext | null = null;
let lastPopMs = -Infinity;
let lastFireMs = -Infinity;

function getContext(): AudioContext | null {
  try {
    if (!ctx) ctx = new AudioContext();
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  } catch {
    return null;
  }
}

/** One oscillator through a gain envelope, sweeping frequency and fading out. Starts `delayS` from now. */
function tone(
  freqStart: number,
  freqEnd: number,
  durationS: number,
  type: OscillatorType,
  volume: number,
  delayS = 0,
): void {
  const c = getContext();
  if (!c) return;
  const start = c.currentTime + delayS;

  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freqStart, start);
  osc.frequency.exponentialRampToValueAtTime(freqEnd, start + durationS);
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.001, start + durationS);

  osc.connect(gain);
  gain.connect(c.destination);
  osc.start(start);
  osc.stop(start + durationS);
}

function nowMs(): number {
  return typeof performance !== 'undefined' ? performance.now() : Date.now();
}

function playOne(e: SimEvent): void {
  switch (e.type) {
    case 'pop': {
      const t = nowMs();
      if (t - lastPopMs < 35) return;
      lastPopMs = t;
      const freq = 600 + e.tier * 120 + (Math.random() * 80 - 40);
      tone(freq, freq * 1.3, 0.05, 'triangle', 0.06);
      break;
    }
    case 'fire': {
      const t = nowMs();
      if (t - lastFireMs < 90) return;
      lastFireMs = t;
      tone(1800, 900, 0.02, 'triangle', 0.02);
      break;
    }
    case 'splash':
      tone(120, 40, 0.2, 'sawtooth', 0.08);
      break;
    case 'soak':
      tone(2400, 600, 0.15, 'sine', 0.04);
      break;
    case 'leak':
      tone(440, 330, 0.18, 'triangle', 0.1);
      tone(330, 220, 0.28, 'triangle', 0.1, 0.18);
      break;
    case 'place':
      tone(500, 900, 0.12, 'square', 0.05);
      break;
    case 'upgrade': {
      // Level 2 chirps higher than level 1.
      const base = e.level === 2 ? 1100 : 800;
      tone(base, base * 1.6, 0.14, 'square', 0.06);
      break;
    }
    case 'sell':
      tone(880, 1320, 0.08, 'square', 0.06);
      tone(1320, 1760, 0.08, 'square', 0.05, 0.07);
      break;
    case 'waveStart':
      tone(262, 262, 0.2, 'square', 0.06);
      tone(330, 330, 0.3, 'square', 0.06, 0.2);
      break;
    case 'waveEnd':
      tone(523, 523, 0.1, 'triangle', 0.07);
      tone(659, 659, 0.1, 'triangle', 0.07, 0.1);
      tone(784, 784, 0.16, 'triangle', 0.07, 0.2);
      break;
    case 'won':
      tone(523, 523, 0.12, 'square', 0.07);
      tone(659, 659, 0.12, 'square', 0.07, 0.12);
      tone(784, 784, 0.12, 'square', 0.07, 0.24);
      tone(1047, 1047, 0.4, 'square', 0.08, 0.36);
      break;
    case 'lost':
      tone(440, 110, 0.9, 'sawtooth', 0.08);
      break;
  }
}

/** Play sounds for a frame's sim events. Rate-limits itself; never throws. */
export function playEvents(events: readonly SimEvent[]): void {
  try {
    for (const e of events) playOne(e);
  } catch {
    // Audio must never break the game.
  }
}

/** A short click for HUD buttons. */
export function playUi(): void {
  try {
    tone(1500, 1500, 0.02, 'square', 0.04);
  } catch {
    // Audio must never break the game.
  }
}
