// Day weather, spells, wind and gusts. Stub until R8 (docs/roadmaps/homeward-gnome/E1-areas.md).
import type { DayPhase, EnvState, Sim, Spell, SpellKind, Terrain, Vec2, WorldState } from '../types';
import { DAY_LEN } from '../config';

export interface EnvChange { phase: DayPhase | null; spell: Spell | null; gustWarn: boolean }
export function spellsForDay(_seed: number, _day: number): Spell[] { return [{ kind: 'clear', start: 0, end: DAY_LEN }]; }
export function windForDay(_seed: number, _day: number): Vec2 { return [0, 0.2]; }
export function spellAt(spells: Spell[], _clock: number): Spell {
  return spells[0] ?? { kind: 'clear', start: 0, end: DAY_LEN };
}
export function rainOf(_kind: SpellKind): number { return 0; }
export function dayPhase(_clock: number): DayPhase { return 'day'; }
export function initEnv(_world: WorldState): EnvState {
  return {
    phase: 'day', spell: { kind: 'clear', start: 0, end: DAY_LEN }, rainNow: 0, rain60: 0, creekLevel: 0,
    wind: [0, 0], gust: 0, nextGust: 0, gustLeft: 0, warned: false,
  };
}
export function stepEnv(_sim: Sim, _t: Terrain, _dt: number): EnvChange { return { phase: null, spell: null, gustWarn: false }; }
export function windAt(env: EnvState, _y: number, _exposed: boolean): Vec2 { return env.wind; }
export function scriptSpell(_world: WorldState, _kind: SpellKind, _from: number, _dur: number): void {}
