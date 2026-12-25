// The horror director: pure, deterministic. Turns the kernel's Hatless proximity, the night, the fog and the player's
// state into the AudioState. Dread comes from distance first (a lone Hatless at 60 m is nothing, at 8 m it is all), so
// the low pulse and the music layers rise well before one is in view. No Web Audio, no DOM.
import type { KernelViews } from '../sim/kernelStream';
import type { AudioState, BiomeId, Trait, Weather } from './types';

export interface HordeScan { nearestM: number; within30: number; within60: number }

const KIND_HATLESS = 2;
const TILE_M = 2;

/** Hatless (agKind === 2 and agHp > 0) among the first activeCount agents, distances from (px, pz) scene metres. */
export function scanHorde(views: Pick<KernelViews, 'agKind' | 'agHp' | 'agX' | 'agY'>, activeCount: number, px: number, pz: number): HordeScan {
  let nearestM = Infinity;
  let within30 = 0;
  let within60 = 0;
  const n = Math.min(activeCount, views.agKind.length);
  for (let i = 0; i < n; i++) {
    if (views.agKind[i] !== KIND_HATLESS || views.agHp[i] <= 0) continue;
    const d = Math.hypot(views.agX[i] * TILE_M - px, views.agY[i] * TILE_M - pz);
    if (d < nearestM) nearestM = d;
    if (d <= 30) within30++;
    if (d <= 60) within60++;
  }
  return { nearestM, within30, within60 };
}

export interface DirectorInput {
  horde: HordeScan; hour: number; weather: Weather; fog01: number;
  hp: number; infection: number; hunted: boolean;
  biome: BiomeId; region: string; traits: readonly Trait[]; panelOpen: boolean; menu: boolean; fightRecent: boolean;
}

const RISE_PER_S = 0.35;
const FALL_PER_S = 0.08;
const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));

export const isNight = (hour: number): boolean => hour >= 20 || hour < 5.5;

export function createDirector(): { step(inp: DirectorInput, dt: number): AudioState; reset(): void } {
  let tension = 0;
  return {
    step(inp, dt) {
      const night = isNight(inp.hour);
      let calm = 100;
      if (inp.hp < 50) calm -= 35;
      if (inp.infection >= 1) calm -= 25;
      if (inp.hunted) calm -= 30;
      calm = Math.max(0, Math.min(100, calm));
      const near = inp.horde.nearestM;
      const dread = Number.isFinite(near) ? clamp01(1 - (near - 8) / 52) : 0;
      const fear = clamp01(1 - calm / 100);
      const base = (night ? 0.12 : 0) + 0.08 * clamp01(inp.fog01);
      const target = clamp01(Math.max(0.9 * clamp01(inp.horde.within30 / 3), 0.55 * dread, inp.fightRecent ? 1 : 0, 0.6 * fear) + base);
      const dtc = Math.max(0, dt);
      tension = target > tension ? Math.min(target, tension + RISE_PER_S * dtc) : Math.max(target, tension - FALL_PER_S * dtc);
      return {
        tension, night, fog: clamp01(inp.fog01), weather: inp.weather, hordeNearM: near, hatlessNear: inp.horde.within30, calm,
        biome: inp.biome, region: inp.region, traits: inp.traits, panelOpen: inp.panelOpen, menu: inp.menu,
      };
    },
    reset() { tension = 0; },
  };
}
