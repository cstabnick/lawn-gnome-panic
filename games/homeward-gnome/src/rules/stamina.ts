// Stamina, weariness, chips and food (mechanics §3). Pure.
import type { CarrierState, Sim } from '../types';
import { HOD_SLOT_IDS } from '../types';
import {
  FOOD_STAMINA, HAUL_STAMINA, HAUL_T, HOUR_S, HURRY_DRAIN, S_AMBLE, S_CLIMB, S_LEAN, S_LOAD, S_MOVE, S_REST, S_STAND,
  S_UPHILL, W_CHIP, W_HOUR, W_MAX, WALK_SPEED,
} from '../config';
import type { MoveResult } from './move';
import { loadRatio, takeItem } from './load';

export function staminaMax(c: CarrierState): number { return 100 - c.weariness; }

function clampStamina(c: CarrierState): void {
  c.stamina = Math.min(staminaMax(c), Math.max(0, c.stamina));
}

export function stepStamina(sim: Sim, m: MoveResult | null, dt: number): void {
  const c = sim.carrier;
  const r = c.hodOn ? loadRatio(c.hod, c.oilcloth) : 0;
  let perSec = 0;                        // net stamina change per second (negative = drain)
  switch (c.mode) {
    case 'climb': perSec -= S_CLIMB; break;
    case 'haul': perSec -= HAUL_STAMINA / HAUL_T; break;
    case 'sit':
    case 'rest': perSec += S_REST; break;
    case 'walk':
    case 'stepup':
    case 'stumble':
      if (m && m.speed > 0.05) {
        if (Math.abs(m.grade) < 0.05 && m.speed < WALK_SPEED / 2 && r < 0.5) {
          perSec += S_AMBLE;
        } else {
          perSec -= S_MOVE * (1 + S_LOAD * r) * (1 + S_UPHILL * Math.max(0, m.grade)) * m.surface.drain *
            (c.hurry ? HURRY_DRAIN : 1);
        }
        c.movingS += dt;
        while (c.movingS >= HOUR_S) {
          c.movingS -= HOUR_S;
          c.weariness = Math.min(W_MAX, c.weariness + W_HOUR);
        }
      } else {
        perSec += c.hodOn ? S_STAND : S_REST;
      }
      break;
    default: break;                      // zip, fall, getup: nothing
  }
  if (Math.abs(c.lean) > 0.1) perSec -= S_LEAN;
  c.stamina += perSec * dt;
  clampStamina(c);
}

export function addChip(c: CarrierState): void {
  c.chips++;
  c.weariness = Math.min(W_MAX, c.weariness + W_CHIP);
  clampStamina(c);
}

export function eatFood(c: CarrierState): boolean {
  for (const slot of HOD_SLOT_IDS) {
    const s = c.hod[slot];
    if (!s || s.kind !== 'seedCake') continue;
    if (!takeItem(c.hod, slot, 1)) continue;
    c.stamina += FOOD_STAMINA;
    clampStamina(c);
    return true;
  }
  return false;
}

export function restCarrier(c: CarrierState): void {
  c.weariness = 0;
  c.chips = 0;
  c.stamina = 100;
  c.movingS = 0;
}
