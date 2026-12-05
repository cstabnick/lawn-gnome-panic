// Delivery jobs: giver, taking, delivering and grades. Stub until R14 (docs/roadmaps/homeward-gnome/E1-areas.md).
import type { Grade, JobId, Sim, Terrain, WorldState } from '../types';
import type { DeliveryReport } from '../events';

export function availableJobs(_world: WorldState): JobId[] { return []; }
export function jobAtGiver(_world: WorldState, _x: number, _z: number): JobId | null { return null; }
export function takeJob(_sim: Sim, _t: Terrain, _id: JobId): string | null { return 'Not yet'; }
export function canDeliverHere(_sim: Sim, _x: number, _z: number): JobId | null { return null; }
export function gradeFor(_condition: number, _onTime: boolean, _short: boolean, _anyRuined: boolean): Grade { return 'thanks'; }
export function deliver(_sim: Sim, _id: JobId): DeliveryReport | null { return null; }
export function trustAfter(trust: number, _grade: Grade): number { return trust; }
