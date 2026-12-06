// STUB (filled by the sim issue). Signatures are final.
import { ECONOMY, TOWERS, type TowerKind } from '../config';
import type { SimEvent, Tower, World } from './types';

export function createWorld(): World {
  return {
    timeMs: 0, waveTimeMs: 0, acorns: ECONOMY.startAcorns, lives: ECONOMY.startLives, wave: 0, phase: 'build',
    drifters: [], towers: [], projectiles: [], spawnQueue: [], nextId: 1, pops: 0, leaksThisWave: 0,
  };
}

export function canPlace(world: World, kind: TowerKind, x: number, y: number): boolean {
  void x; void y;
  return world.acorns >= TOWERS[kind].cost;
}

export function placeTower(world: World, kind: TowerKind, x: number, y: number): SimEvent[] {
  void world; void kind; void x; void y;
  return [];
}

export function upgradeCost(tower: Tower): number | null {
  return tower.level === 2 ? null : TOWERS[tower.kind].upgradeCosts[tower.level];
}

export function upgradeTower(world: World, towerId: number): SimEvent[] {
  void world; void towerId;
  return [];
}

export function sellValue(tower: Tower): number {
  return Math.floor(tower.spent * ECONOMY.sellRefund);
}

export function sellTower(world: World, towerId: number): SimEvent[] {
  void world; void towerId;
  return [];
}

export function startWave(world: World): SimEvent[] {
  void world;
  return [];
}

export function step(world: World, dtMs: number): SimEvent[] {
  void world; void dtMs;
  return [];
}
