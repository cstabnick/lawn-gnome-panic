// Balance: tipping, righting and the stumble/fall state. Stub until R2 (docs/roadmaps/homeward-gnome/E1-areas.md).
import type { BalanceZone, InputState, Sim, Vec2 } from '../types';
import { A0, K0 } from '../config';
import type { MoveResult } from './move';

export interface Disturb { pitch: number; roll: number }
export function tippingA(_r: number, _comHeight: number): number { return A0; }
export function rightingK(_stamina: number, _brace: boolean): number { return K0; }
export function staticOffset(_com: { side: number; height: number; fore: number }): Vec2 { return [0, 0]; }
export function integrateAxis(
  theta: number, vel: number, _a: number, _k: number, _offset: number, _disturb: number, _input: number, _dt: number,
): [number, number] { return [theta, vel]; }
export function zoneOf(_tilt: Vec2): BalanceZone { return 'steady'; }
export interface DisturbIn {             // everything already in the gnome's frame; n1..n4 are noise values in -1..1
  slope: Vec2; accel: number; speed: number; yawRate: number; windSide: number; windAhead: number; stackH: number;
  currentSide: number; depth: number; pushSide: number; pushAhead: number; bump: number; slip: number; slopeDeg: number;
  comFore: number; n1: number; n2: number; n3: number; n4: number;
}
export function disturbValues(_d: DisturbIn): Disturb { return { pitch: 0, roll: 0 }; }
export function disturbances(_sim: Sim, _m: MoveResult, _dt: number): Disturb { return { pitch: 0, roll: 0 }; }
export function stepBalance(
  _sim: Sim, _m: MoveResult, _input: InputState, _dt: number,
): 'none' | 'stumbled' | 'recovered' | 'fell' { return 'none'; }
