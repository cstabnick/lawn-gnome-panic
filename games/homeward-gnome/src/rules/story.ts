// Story beats: job taken, delivered, rest and new day, story pieces. Stub until R19 (docs/roadmaps/homeward-gnome/E1-areas.md).
import type { JobId, Piece, Sim, Terrain, WorldState } from '../types';
import type { Bus, DeliveryReport } from '../events';

export function onJobTaken(_sim: Sim, _id: JobId, _bus: Bus): void {}
export function onDelivered(_sim: Sim, _r: DeliveryReport, _bus: Bus): void {}
export function restAndNewDay(_sim: Sim, _t: Terrain, _bus: Bus): void {}
export function slicePieces(_world: WorldState): Piece[] { return []; }
