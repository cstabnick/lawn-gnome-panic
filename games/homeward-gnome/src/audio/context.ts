// One AudioContext for the game, started on the first user gesture.
import type { Settings } from '../settings';
let ctx: AudioContext | null = null;
const buses: Partial<Record<'sfx' | 'amb' | 'music', GainNode>> = {};
export function startAudio(): void {
  if (!ctx) {
    try { ctx = new AudioContext(); } catch { return; }
    for (const k of ['sfx', 'amb', 'music'] as const) { const g = ctx.createGain(); g.connect(ctx.destination); buses[k] = g; }
  }
  if (ctx.state === 'suspended') void ctx.resume();
}
export function audioCtx(): AudioContext | null { return ctx; }
export function bus(kind: 'sfx' | 'amb' | 'music'): GainNode | null { return buses[kind] ?? null; }
export function applyVolumes(s: Settings): void {
  if (buses.sfx) buses.sfx.gain.value = s.sfx;
  if (buses.amb) buses.amb.gain.value = s.sfx * 0.8;
  if (buses.music) buses.music.gain.value = s.music;
}
