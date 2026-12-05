// Delivery jobs: giver, taking, delivering and grades (mechanics §7, world.md D2). Pure.
import {
  DAY_LEN, DELIVER_R, DUSK_START, GRADE_MUL, HAT_OFF_COND, JOBS, LOST_MUL, MANY_THANKS_COND, TRUST, TRUST_GAIN,
} from '../config';
import { JOB_IDS, type Grade, type HodSlots, type ItemStack, type JobId, type Sim, type Terrain, type WorldState } from '../types';
import type { DeliveryReport } from '../events';
import { PLACES } from '../world/locations';
import { allStacks, autoPack, takeItem } from './load';
import { dropLoose } from './fall';

/** How close to a giver the carrier must stand to be offered a job (m). */
const JOB_GIVER_R = 3;

function near(p: readonly [number, number], x: number, z: number, r: number): boolean {
  return Math.hypot(x - p[0], z - p[1]) <= r;
}

export function availableJobs(world: WorldState): JobId[] {
  return JOB_IDS.filter((id) => {
    const job = JOBS[id];
    if (world.jobs.done[id] !== undefined) return false;
    if (world.jobs.active === id) return false;
    return job.requires === null || world.jobs.done[job.requires] !== undefined;
  });
}

export function jobAtGiver(world: WorldState, x: number, z: number): JobId | null {
  if (world.jobs.active !== null) return null;
  for (const id of availableJobs(world)) {
    if (near(PLACES[JOBS[id].giverAt], x, z, JOB_GIVER_R)) return id;
  }
  return null;
}

/** null = taken; else the reason. Cargo is packed with the hod; what does not fit is dropped at the feet. */
export function takeJob(sim: Sim, _t: Terrain, id: JobId): string | null {
  if (sim.world.jobs.active !== null) return 'Finish your delivery first';
  if (!availableJobs(sim.world).includes(id)) return 'Not available';
  const cargo: ItemStack[] = JOBS[id].cargo.map((c) => ({ kind: c.kind, count: c.count, condition: 1, soak: 0, jobId: id }));
  const { hod, left } = autoPack([...allStacks(sim.carrier.hod), ...cargo]);
  sim.carrier.hod = hod;
  const c = sim.carrier.pos;
  for (const s of left) dropLoose(sim, s, c[0], c[2], c[1]);
  sim.world.jobs.active = id;
  sim.world.jobs.takenAt = sim.world.clock;
  sim.world.jobs.takenDay = sim.world.day;
  return null;
}

export function canDeliverHere(sim: Sim, x: number, z: number): JobId | null {
  const active = sim.world.jobs.active;
  if (active !== null && near(PLACES[JOBS[active].receiverAt], x, z, DELIVER_R)) return active;
  for (const id of JOB_IDS) {
    if (sim.world.jobs.done[id] === undefined) continue;
    const inHod = allStacks(sim.carrier.hod).some((s) => s.jobId === id);
    if (inHod && near(PLACES[JOBS[id].receiverAt], x, z, DELIVER_R)) return id;
  }
  return null;
}

export function gradeFor(condition: number, onTime: boolean, short: boolean, anyRuined: boolean): Grade {
  if (anyRuined) return 'thanks';
  let g: Grade;
  if (condition >= HAT_OFF_COND && onTime) g = 'hatOff';
  else if (condition >= MANY_THANKS_COND || condition >= HAT_OFF_COND) g = 'manyThanks';
  else g = 'thanks';
  if (short && g === 'hatOff') g = 'manyThanks';
  return g;
}

function takeCargo(hod: HodSlots, id: JobId): ItemStack[] {
  const out: ItemStack[] = [];
  for (const slot of Object.keys(hod) as (keyof HodSlots)[]) {
    const s = hod[slot];
    if (s && s.jobId === id) {
      const taken = takeItem(hod, slot);
      if (taken) out.push(taken);
    }
  }
  return out;
}

export function deliver(sim: Sim, id: JobId): DeliveryReport | null {
  const world = sim.world;
  const job = JOBS[id];
  const stacks = takeCargo(sim.carrier.hod, id);
  const delivered = stacks.reduce((n, s) => n + s.count, 0);
  if (delivered === 0) return null;

  // Paper with soak over 1 is ruined (counts 0).
  const eff = stacks.map((s) => ({ count: s.count, cond: s.soak > 1 ? 0 : s.condition }));
  const condition = eff.reduce((m, e) => m + e.cond * e.count, 0) / delivered;
  const ruined = eff.some((e) => e.cond <= 0);
  const soakMax = stacks.reduce((m, s) => Math.max(m, s.soak), 0);
  const expected = job.cargo.reduce((n, c) => n + c.count, 0);
  const short = delivered < expected;

  const elapsed = (world.day - world.jobs.takenDay) * DAY_LEN + world.clock - world.jobs.takenAt;
  const onTime = job.par === 'dusk'
    ? world.day === world.jobs.takenDay && world.clock <= DUSK_START
    : elapsed <= job.par;
  const trustNow = world.trust[job.to] ?? 0;

  if (world.jobs.done[id] !== undefined) {
    // A lost parcel returned to its receiver: no trust change.
    const acorns = Math.round(job.base * LOST_MUL * delivered / expected);
    world.stats.acorns += acorns;
    world.stats.delivered++;
    return {
      jobId: id, grade: 'manyThanks', condition, soakMax, ms: elapsed * 1000, acorns, trust: trustNow,
      delivered, expected, late: !onTime, lostReturn: true,
    };
  }

  const grade = gradeFor(condition, onTime, short, ruined);
  const acorns = Math.round(job.base * GRADE_MUL[grade] * delivered / expected);
  const trust = trustAfter(trustNow, grade);
  world.trust[job.to] = trust;
  world.jobs.done[id] = grade;
  world.jobs.active = null;
  world.stats.acorns += acorns;
  world.stats.delivered++;
  return {
    jobId: id, grade, condition, soakMax, ms: elapsed * 1000, acorns, trust, delivered, expected,
    late: !onTime, lostReturn: false,
  };
}

export function trustAfter(trust: number, grade: Grade): number {
  return Math.min(TRUST.max, Math.max(TRUST.lit, trust + TRUST_GAIN[grade]));
}
