// A probe of the entry: runs the mount sequence for one vehicle frame by frame and records what the climb does (W4-13).
// Pure; used by climb.probe.test.ts (writes the baseline table) and climb.test.ts (asserts the pace and the contact points).
// It only reads fields both the old and the new mount sequence have, plus the climb's own when they exist.
import { VEHICLES } from '../config';
import { beginMount, stepMount, type MountFrame, type MountPose } from '../vehicle/mount';
import type { Vehicle, VehicleKind } from '../types';
import { armPenetration } from './armClear';
import { limbTip, solveEnterSignals } from './procedural/enter';
import { toSignals } from './procedural/layer';
import { BODY, type ClimbSample } from './procedural/climb';

export const DT = 1 / 60;

/** The body solver had the body off the plan this frame (a lift over a sill, a back-off, a duck or a crawl): more than 1 cm or not upright. */
export function isBent(p: MountPose): boolean {
  const o = p.bodyOffset;
  return (p.posture !== undefined && p.posture !== 'upright') || (o !== undefined && Math.hypot(o[0], o[1], o[2]) > 0.01);
}

/** The three vehicle heights the pace is checked at: a golf cart (open top, seat 0.72), a hatchback (seat 0.4) and a van (seat 0.94, two steps). */
export const PROBE_KINDS = ['golf-cart', 'euro-hatch', 'hoa-van'] as const satisfies readonly VehicleKind[];

export function probeVehicle(kind: VehicleKind, speed = 0, yaw = 0): Vehicle {
  return {
    id: 1, kind, spec: VEHICLES[kind], x: 0, y: 0, z: 0, yaw, speed, vy: 0, driver: 'none', tint: 0,
    object: null as never, rider: null, riderLook: null, wheelSpin: 0, steerVis: 0, hp: 1, damage: 0, lastHit: 0,
  } as unknown as Vehicle;
}

export interface ProbeFrame {
  t: number;
  /** Hips height above the ground the gnome started on (m). */
  hipsY: number;
  /** In the climb phase. */
  climbing: boolean;
  stage: string;
  /** Planted lead foot: distance from where the leg's end lands to its step (m); null when the foot is not planted. */
  footErr: number | null;
  /** Gripping hand: distance from the hand to the handhold (m); null while it has not reached. */
  handErr: number | null;
  /** The worst arm penetration into the torso (m, <= 0 is clear) and how far the worse foot end is inside the torso (m, <= 0 is clear). */
  armPen: number;
  footPen: number;
  /** The body solver (mountBody.ts) had the body off the plan this frame: lifted over a sill, backed off, or not upright. The "never sink" check is waived on these frames only. */
  bent: boolean;
  /** In a crawl this frame. */
  crawl: boolean;
}

export interface ProbeResult {
  kind: VehicleKind;
  frames: ProbeFrame[];
  /** From the first frame the arms reach to the hips reaching the seat (seconds): reach, the door, the whole climb. */
  seatSeconds: number;
  /** The climb phase alone (seconds). */
  climbSeconds: number;
  /** The reach phase (the near hand on the handle), seconds. */
  reachSeconds: number;
  /** Mean vertical speed of the hips over the frames that rise (stages 'rise' and 'final' when the plan has them), m/s. */
  riseRate: number;
  /** Net vertical metres the hips gain in the climb and the seat height above the ground. */
  riseMetres: number;
  seatHeight: number;
  /** Seconds each hand takes to reach and grip (the climb's grip stage; the reach phase for the first). */
  gripSeconds: number;
}

type Opt = { speed?: number; moveVehicle?: (v: Vehicle, t: number) => void };

/**
 * Where the limbs are this frame, measured against what the world asks of them: the planted lead foot, the gripping hand,
 * the arms and the feet against the torso. Needs the pose's limb signals (p.signals.limbs) and the plan's sample.
 */
export function measureLimbs(p: MountPose, sample: ClimbSample): { footErr: number | null; handErr: number | null; armPen: number; footPen: number } {
  let footErr: number | null = null, handErr: number | null = null, armPen = -1, footPen = -1;
  const l = p.signals.limbs;
  if (!l) return { footErr, handErr, armPen, footPen };
  const pose = solveEnterSignals(toSignals(p.signals));
  const lean = pose.body?.[0] ?? 0;
  const c = Math.cos(lean), s = Math.sin(lean);
  // A point of the rig's frame in the gnome's frame (the body is pitched forward about the model's origin).
  const out = (q: [number, number, number]): [number, number, number] => [q[0], q[1] * c - q[2] * s, q[1] * s + q[2] * c];
  const left = l.side > 0;
  const tip = (part: 'legL' | 'legR' | 'armL' | 'armR', px: number, py: number, len: number): [number, number, number] => {
    const r = pose[part] ?? [0, 0, 0];
    const e = limbTip(r[0], r[2], len);
    return out([px + e[0], py + e[1], e[2]]);
  };
  const dist = (a: [number, number, number], b: { x: number; y: number; z: number }) => Math.hypot(a[0] - b.x, a[1] - b.y, a[2] - b.z);
  const leadTip = tip(left ? 'legL' : 'legR', left ? BODY.legX : -BODY.legX, BODY.hip, BODY.leg);
  const trailTip = tip(left ? 'legR' : 'legL', left ? -BODY.legX : BODY.legX, BODY.hip, BODY.leg);
  if (sample.leadPlanted) footErr = dist(leadTip, l.lead);
  const handTip = tip(left ? 'armL' : 'armR', left ? BODY.armX : -BODY.armX, BODY.shoulder, BODY.arm);
  if (l.handW >= 0.999) handErr = dist(handTip, l.hand);
  armPen = Math.max(
    armPenetration(true, ...(pose.armL ?? [0, 0, 0]) as [number, number, number]),
    armPenetration(false, ...(pose.armR ?? [0, 0, 0]) as [number, number, number]),
  );
  // A foot must stay out of the torso (a cylinder 0.18 wide at the top, 0.24 at the bottom, y 0.29 to 0.67, packages/gnome model.ts).
  const inTorso = (q: [number, number, number]): number => {
    const rig = [q[0], q[1] * c + q[2] * s, -q[1] * s + q[2] * c]; // back into the rig's frame, where the torso is
    if (rig[1] < 0.29 || rig[1] > 0.67) return -1;
    return 0.24 + ((rig[1] - 0.29) / 0.38) * (0.18 - 0.24) - Math.hypot(rig[0], rig[2]);
  };
  footPen = Math.max(inTorso(leadTip), inTorso(trailTip));
  return { footErr, handErr, armPen, footPen };
}

/** Runs an enter sequence from 4 m out on the vehicle's left to the seated event. */
export function probeEnter(kind: VehicleKind, opt: Opt = {}): ProbeResult {
  const v = probeVehicle(kind, opt.speed ?? 0);
  const seq = beginMount('enter', v, { x: 4, y: 0, z: 0.3 });
  const frames: ProbeFrame[] = [];
  let ground = 0;
  let reachAt = -1, climbAt = -1, seatedAt = -1, climbEnd = -1;
  let gripEnd = -1;
  let t = 0;
  let prevY = 0;
  let riseDy = 0, riseDt = 0;
  for (let i = 0; i < 20 / DT && !seq.done; i++) {
    if (opt.moveVehicle) opt.moveVehicle(v, t);
    const f: MountFrame = stepMount(seq, DT);
    t += DT;
    const p = f.pose;
    if (i === 0) ground = p.y;
    const sample = p.climbSample;
    const climbing = sample !== undefined || (p.airborne && !p.seated);
    if (reachAt < 0 && p.reach > 0) reachAt = t;
    if (climbing && climbAt < 0) climbAt = t - DT;
    if (!climbing && climbAt >= 0 && climbEnd < 0) climbEnd = t - DT;
    if (sample && sample.stage !== 'grip' && gripEnd < 0) gripEnd = t - DT;
    if (p.seated && seatedAt < 0) seatedAt = t;
    const hipsY = p.y + BODY.hip - ground;
    // The frames the hips are rising: in the plan's rise and final stages, or earlier where the ramped lift (W5-5) raises them to a rim ahead.
    if (sample && i > 0 && (p.posture ?? 'upright') === 'upright' && hipsY - prevY > 0.006) { riseDy += hipsY - prevY; riseDt += DT; }
    prevY = hipsY;
    let footErr: number | null = null, handErr: number | null = null, armPen = -1, footPen = -1;
    if (sample && p.signals.limbs) ({ footErr, handErr, armPen, footPen } = measureLimbs(p, sample));
    frames.push({ t, hipsY, climbing, stage: sample?.stage ?? (climbing ? 'lerp' : '-'), footErr, handErr, armPen, footPen, bent: isBent(p), crawl: p.posture === 'crawl' });
    if (f.event === 'seated') break;
  }
  if (climbEnd < 0) climbEnd = seatedAt;
  const climbFrames = frames.filter((f) => f.climbing);
  const first = climbFrames[0], last = climbFrames[climbFrames.length - 1];
  const riseMetres = last && first ? last.hipsY - first.hipsY : 0;
  const climbSeconds = climbEnd - climbAt;
  return {
    kind, frames,
    seatSeconds: (climbEnd > 0 ? climbEnd : seatedAt) - reachAt,
    climbSeconds,
    reachSeconds: climbAt - reachAt,
    riseRate: riseDt > 0 ? riseDy / riseDt : riseMetres / Math.max(climbSeconds, 1e-6),
    riseMetres,
    seatHeight: VEHICLES[kind].seat[1],
    gripSeconds: gripEnd > 0 ? gripEnd - climbAt : 0,
  };
}
