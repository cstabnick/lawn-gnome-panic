// W5-4 probe: runs the mount sequence of one vehicle kind from one approach angle and measures the gnome's body against the
// vehicle's boxes at every frame. Pure; used by mount.clip.probe.test.ts (the baseline table) and mount.clip.test.ts.
import { VEHICLES } from '../config';
import { beginMount, seatWorld, stepMount, toLocal, type MountMode } from './mount';
import { bodyBoxes } from './vehicleBody';
import { bodyContacts, gnomeSpheres, headPasses, POSTURE_BY_NAME, SKIN } from './mountBody';
import { BODY } from '../anim/procedural/climb';
import type { Vehicle, VehicleKind } from '../types';

export const DT = 1 / 60;
export const ANGLES = 8;

export function clipVehicle(kind: VehicleKind, yaw = 0.4, x = 3, z = -2): Vehicle {
  return {
    id: 1, kind, spec: VEHICLES[kind], x, y: 0, z, yaw, speed: 0, vy: 0, driver: 'none', tint: 0,
    object: null as never, rider: null, riderLook: null, wheelSpin: 0, steerVis: 0, hp: 1, damage: 0, lastHit: 0,
  } as unknown as Vehicle;
}

export interface ClipResult {
  kind: VehicleKind;
  angle: number;
  mode: MountMode;
  frames: number;
  /** Frames whose body (past the skin) is inside a box, and frames with any touch at all (raw radii, depth > 0). */
  penFrames: number;
  touchFrames: number;
  worst: number;
  worstTouch: number;
  /** Frames walking (before the reach) inside a box, and frames in a crawl or a crouch. */
  walkPenFrames: number;
  crawlFrames: number;
  crouchFrames: number;
  /** Seconds the whole sequence took, whether it ended seated (enter) or stood (exit), and the largest hips jump between two frames (m). */
  seconds: number;
  ended: boolean;
  maxJump: number;
  /** Mean speed of the hips over the crawl frames (m/s; 0 with no crawl), the posture of the last frame before the seat, and the seated pose at the end (the settle frame). */
  crawlSpeed: number;
  lastPosture: string;
  seatedEnd: { dx: number; dy: number; dz: number; posture: string; offset: boolean } | null;
  /** Hips y (vehicle-local, m) per frame, and the frames that were crawling (for the narrowed "hips never drop" check). */
  hipsY: number[];
  crawling: boolean[];
}

/** Runs `mode` for `kind` approached from `angle` (0..ANGLES-1) at `reach` metres past the vehicle's radius. */
export function clipRun(kind: VehicleKind, angle: number, mode: MountMode = 'enter', vehicle?: Vehicle): ClipResult {
  const v = vehicle ?? clipVehicle(kind);
  const boxes = bodyBoxes(v.spec);
  const a = (angle / ANGLES) * Math.PI * 2;
  const r = Math.max(v.spec.radius, v.spec.halfWidth ?? 0) + 2.5;
  const from = { x: v.x + Math.sin(a) * r, y: 0, z: v.z + Math.cos(a) * r };
  const seq = beginMount(mode, v, from);
  const out: ClipResult = {
    kind, angle, mode, frames: 0, penFrames: 0, touchFrames: 0, worst: 0, worstTouch: 0, walkPenFrames: 0, crawlFrames: 0, crouchFrames: 0,
    seconds: 0, ended: false, maxJump: 0, hipsY: [], crawling: [], crawlSpeed: 0, lastPosture: 'upright', seatedEnd: null,
  };
  let prevHips: number[] | null = null;
  let crawlTravel = 0;
  for (let i = 0; i < 40 / DT && !seq.done; i++) {
    const f = stepMount(seq, DT);
    const p = f.pose;
    out.seconds += DT;
    if (f.event === 'seated' || f.event === 'stood') out.ended = true;
    if (f.event === 'seated') {
      const s = seatWorld(v, seq.seat);
      out.seatedEnd = { dx: p.x - s.x, dy: p.y - s.y, dz: p.z - s.z, posture: p.posture ?? 'upright', offset: p.bodyOffset !== undefined };
    }
    if (p.seated) continue; // sitting (or still sitting on the way out): the hand-over pose, not the climb
    const l = toLocal(v, p.x, p.z);
    const name = p.posture ?? 'upright';
    const def = POSTURE_BY_NAME[name];
    const sp = gnomeSpheres([l.x, p.y - v.y, l.z], p.yaw - v.yaw, def);
    const hips = sp[0].c;
    const skipHead = headPasses(v.spec, hips, seq.seat);
    out.frames++;
    out.hipsY.push(hips[1]);
    out.crawling.push(name === 'crawl');
    if (name === 'crawl') out.crawlFrames++;
    if (name === 'crouch') out.crouchFrames++;
    const c = bodyContacts(sp, boxes, SKIN, skipHead);
    const worst = c.reduce((m, k) => Math.max(m, k.depth), 0);
    if (worst > 0) { out.penFrames++; if (seq.phases[seq.index] === 'walk') out.walkPenFrames++; }
    out.worst = Math.max(out.worst, worst);
    const raw = bodyContacts(sp, boxes, 0, skipHead);
    const rawWorst = raw.reduce((m, k) => Math.max(m, k.depth), 0);
    if (rawWorst > 0) out.touchFrames++;
    out.worstTouch = Math.max(out.worstTouch, rawWorst);
    out.lastPosture = name;
    if (prevHips) {
      const step = Math.hypot(hips[0] - prevHips[0], hips[1] - prevHips[1], hips[2] - prevHips[2]);
      out.maxJump = Math.max(out.maxJump, step);
      if (name === 'crawl') crawlTravel += step;
    }
    prevHips = [hips[0], hips[1], hips[2]];
  }
  out.crawlSpeed = out.crawlFrames > 0 ? crawlTravel / (out.crawlFrames * DT) : 0;
  void BODY;
  return out;
}
