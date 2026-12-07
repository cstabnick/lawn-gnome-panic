// A probe of the exit (W4-13): runs the exit mount sequence for one vehicle frame by frame and records the hips, the stage
// and the limbs. Pure; used by exit.probe.test.ts (writes the baseline table). Reads only fields the old lerp exit and the
// new climb exit both have; the climb's own (climbSample, limb signals) are read when they exist.
import { VEHICLES } from '../config';
import { exitLocal } from '../vehicle/seats';
import { heightAt } from '../terrain/terrain';
import { beginMount, stepMount, toWorld, type MountPose } from '../vehicle/mount';
import type { VehicleKind } from '../types';
import { DT, isBent, measureLimbs, probeVehicle } from './climbProbe';
import { BODY } from './procedural/climb';

export interface ExitFrame {
  t: number;
  /** Hips height above the ground the gnome ends on (m). */
  hipsY: number;
  /** The climb's stage when the plan has one, else 'lerp' (airborne), 'seated' or 'ground'. */
  stage: string;
  /** Planted lead foot: distance from its step (m); null when no foot is planted. */
  footErr: number | null;
  /** Gripping hand: distance from its handhold (m); null when no hand grips. */
  handErr: number | null;
  /** Worst arm penetration into the torso (m, <= 0 clear); -1 when no limbs. */
  armPen: number;
  /** Worst foot penetration into the torso (m, <= 0 clear); -1 when no limbs. */
  footPen: number;
  /** See ProbeFrame.bent. */
  bent: boolean;
  crawl: boolean;
  seated: boolean;
  x: number;
  z: number;
}

export interface ExitProbeResult {
  kind: VehicleKind;
  frames: ExitFrame[];
  /** From the first frame to the 'stood' event (seconds); -1 when the gnome never stands within 20 s. */
  exitSeconds: number;
  seatHeight: number;
  /** Horizontal distance from the final pose to the exit point (m). */
  endDoorDist: number;
  /** Hips height at the end (m), the same measure as the frames. */
  endHipsY: number;
}

/** Runs an exit from the driver's seat of a parked vehicle at the origin until the gnome stands at the door. */
export function probeExit(kind: VehicleKind): ExitProbeResult {
  const v = probeVehicle(kind);
  const seq = beginMount('exit', v, { x: 0, y: 0, z: 0 });
  const raw: { frame: ExitFrame; hips: number }[] = [];
  let t = 0;
  let stoodAt = -1;
  let last: MountPose | null = null;
  for (let i = 0; i < 20 / DT && !seq.done; i++) {
    const f = stepMount(seq, DT);
    t += DT;
    const p = f.pose;
    last = p;
    const sample = p.climbSample;
    let footErr: number | null = null, handErr: number | null = null, armPen = -1, footPen = -1;
    if (sample && p.signals.limbs) ({ footErr, handErr, armPen, footPen } = measureLimbs(p, sample));
    const stage = sample?.stage ?? (p.airborne ? 'lerp' : p.seated ? 'seated' : 'ground');
    raw.push({
      hips: p.y + BODY.hip,
      frame: { t, hipsY: 0, stage, footErr, handErr, armPen, footPen, bent: isBent(p), crawl: p.posture === 'crawl', seated: p.seated, x: p.x, z: p.z },
    });
    if (f.event === 'stood') { stoodAt = t; break; }
  }
  // The ground the gnome ends on: 0 for the probe's flat vehicle, but read the same way the game does.
  const groundY = last ? heightAt(last.x, last.z) : 0;
  const frames = raw.map((r) => ({ ...r.frame, hipsY: r.hips - groundY }));
  const door = exitLocal(v.spec, 0);
  const d = toWorld(v, door.x, 0, door.z);
  const endDoorDist = last ? Math.hypot(last.x - d.x, last.z - d.z) : Infinity;
  return {
    kind,
    frames,
    exitSeconds: stoodAt >= 0 && frames.length > 0 ? stoodAt - frames[0].t : -1,
    seatHeight: VEHICLES[kind].seat[1],
    endDoorDist,
    endHipsY: frames.length > 0 ? frames[frames.length - 1].hipsY : 0,
  };
}
