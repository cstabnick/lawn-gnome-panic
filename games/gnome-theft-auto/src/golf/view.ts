// Hedgeworth's ball, aim line and golf camera. three.js only; reads the round state.
import * as THREE from 'three';
import { CLUBS, simulateShot } from '@lawn/golf';
import { LAYER, flatLayer } from '@lawn/depth';
import { buildPrefab } from '@lawn/prefabs';
import { courseGroundY, golfEnv, golfStart, golfToWorld } from './course';
import { ballWorld } from './round';
import { HOLES, toGolf, type BallPointer, type RoundState } from './types';

export interface GolfView {
  /** Every frame: draw the ball (at rest or in flight), the aim line and landing preview while aiming. s = null hides all. */
  update(dt: number, s: RoundState | null): void;
  /** Drive the camera for the address view and the ball flight; false (camera untouched) otherwise. */
  applyCamera(s: RoundState | null, dt: number): boolean;
  /** HB2: the ball's place on screen for the HUD marker (viewport CSS px, w x h), measured from `from` (the player or
   *  cart) for the distance; null when there is no round or the ball is holed. */
  pointer(s: RoundState | null, from: { x: number; z: number }, w: number, h: number): BallPointer | null;
  dispose(): void;
}

const BALL_PREFAB_R = 0.016; // radius of the golf-ball prefab at scale 1
// Resting ball: its bottom sits this far above the ground, above the green (0.02 m), fringe and fairway lifts, so no course surface cuts through it.
const RESTING_CLEAR = 0.03;
const BALL_R = 0.06; // drawn radius up close, metres; it grows with camera distance (a real ball would vanish)
const BALL_MAX_R = 0.35;
const TEE_SCALE = 1.5;
const BEACON_H = 6;
const BEACON_NEAR = 20;
const HOLD_SECONDS = 2.5;
const MAX_DOTS = 200;
const MAX_TRAIL = 40;
const TRACER_SECONDS = 2;
const MAX_CAM_STEP = 30;
const CAM_RATE = 6;
const PREVIEW_LIFT = 0.06;

function easeFactor(rate: number, dt: number): number {
  return 1 - Math.exp(-rate * Math.max(0, dt));
}

function makeRing(radius: number, color: number, opacity: number): THREE.Mesh {
  const mat = flatLayer(new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false }), LAYER.marker);
  const m = new THREE.Mesh(new THREE.RingGeometry(radius * 0.8, radius, 40), mat);
  m.rotation.x = -Math.PI / 2;
  m.visible = false;
  return m;
}

export function createGolfView(scene: THREE.Scene, camera: THREE.PerspectiveCamera): GolfView {
  const root = new THREE.Group();
  root.name = 'golf-view';
  scene.add(root);

  // The ball: the prefab's shape drawn unlit white, inside a dark outline shell, so it reads on any grass. The group's
  // origin is the ball's bottom (as the prefab's is); it is scaled with camera distance.
  const ball = new THREE.Group();
  ball.name = 'golf-ball-view';
  const ballMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const outlineMat = new THREE.MeshBasicMaterial({ color: 0x0a0a0a, side: THREE.BackSide });
  const ballBody = buildPrefab('golf-ball', { scale: 1 });
  ballBody.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) { m.material = ballMat; m.frustumCulled = false; }
  });
  ball.add(ballBody);
  const outline = new THREE.Mesh(new THREE.SphereGeometry(BALL_PREFAB_R * 1.15, 16, 12), outlineMat);
  outline.position.y = BALL_PREFAB_R;
  outline.frustumCulled = false;
  ball.add(outline);
  ball.visible = false;
  root.add(ball);
  const tee = buildPrefab('golf-tee', { scale: TEE_SCALE });
  tee.traverse((o) => { o.frustumCulled = false; });
  tee.visible = false;
  root.add(tee);

  // Resting-ball marker: a pulsing ring and a tall thin beacon seen from far away.
  const restRing = makeRing(0.45, 0xffffff, 0.9);
  root.add(restRing);
  const beaconMat = new THREE.MeshBasicMaterial({ color: 0xfff2a0, transparent: true, opacity: 0, depthWrite: false });
  const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, BEACON_H, 8, 1, true), beaconMat);
  beacon.frustumCulled = false;
  beacon.visible = false;
  root.add(beacon);

  // Dots: the predicted flight (yellow) / putting line (white), and the flight trail (white).
  const dotGeo = new THREE.SphereGeometry(1, 8, 6);
  const previewMat = new THREE.MeshBasicMaterial({ color: 0xffe14a });
  const puttMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const previewDots = new THREE.InstancedMesh(dotGeo, previewMat, MAX_DOTS);
  previewDots.frustumCulled = false;
  previewDots.visible = false;
  root.add(previewDots);
  const trailMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const trailDots = new THREE.InstancedMesh(dotGeo, trailMat, MAX_TRAIL);
  trailDots.frustumCulled = false;
  trailDots.visible = false;
  root.add(trailDots);

  const landRing = makeRing(1.2, 0xffd23f, 0.9);
  root.add(landRing);
  const pinRing = makeRing(0.8, 0xffffff, 0.8);
  root.add(pinRing);
  // HB2: the view places its own pieces anywhere on the course, so the scene culler must leave it alone. registerLate
  // (cull.ts) skips any group holding a mesh with frustum culling off; without this the group (origin at 0, 0) was
  // registered as one small far-away prop, pruned, and the ball, aim line and rings never drew.
  pinRing.frustumCulled = false;
  landRing.frustumCulled = false;
  restRing.frustumCulled = false;

  let previewKey = '';
  let previewPts: THREE.Vector3[] = [];
  let previewPutt = false;
  let clock = 0;
  let prevBall: THREE.Vector3 | null = null;
  let speed = 0;
  const camPos = new THREE.Vector3();
  const camLook = new THREE.Vector3();
  const goalPos = new THREE.Vector3();
  const goalLook = new THREE.Vector3();
  let camReady = false;
  // Ball camera hold after a flight ends.
  let wasFlight = false;
  let holdT = 0;
  let lastDirX = 0;
  let lastDirZ = 1;
  const tmpM = new THREE.Matrix4();
  const tmpQ = new THREE.Quaternion();
  const tmpV = new THREE.Vector3();
  const tmpS = new THREE.Vector3();

  function setDot(mesh: THREE.InstancedMesh, i: number, p: THREE.Vector3, r: number): void {
    tmpM.compose(p, tmpQ, tmpS.setScalar(r));
    mesh.setMatrixAt(i, tmpM);
  }

  /** Points along a polyline every `step` metres (the start included). */
  function resample(pts: THREE.Vector3[], step: number, max: number): THREE.Vector3[] {
    const out: THREE.Vector3[] = [];
    if (pts.length === 0) return out;
    out.push(pts[0].clone());
    let carry = 0;
    for (let i = 1; i < pts.length && out.length < max; i++) {
      const a = pts[i - 1];
      const b = pts[i];
      const len = a.distanceTo(b);
      let at = step - carry;
      while (at <= len && out.length < max) {
        out.push(a.clone().lerp(b, len > 0 ? at / len : 0));
        at += step;
      }
      carry = len - (at - step);
    }
    return out;
  }

  function setPreview(s: RoundState): void {
    const key = `${s.club}|${s.aimYaw.toFixed(4)}|${s.ball.x.toFixed(2)}|${s.ball.z.toFixed(2)}|${s.lie}|${s.hole}|${s.wind.yaw.toFixed(3)}|${s.wind.mph}`;
    if (key === previewKey) return;
    previewKey = key;
    const pin = HOLES[s.hole].pin;
    const putt = CLUBS[s.club].launch <= 0;
    const res = simulateShot(golfEnv(), golfStart(s.ball.x, s.ball.z), { club: s.club, power: 1, accuracy: 0, yaw: s.aimYaw },
      s.lie, s.wind, putt ? { x: 1e9, z: 1e9 } : toGolf(pin.x, pin.z), { stopAtLanding: !putt });
    const raw = res.points.map((p) => {
      const w = golfToWorld(p);
      return new THREE.Vector3(w.x, putt ? courseGroundY(w.x, w.z) + PREVIEW_LIFT : w.y, w.z);
    });
    previewPutt = putt;
    // The first dots start clear of the ball (they sat on it and read as a yellow blob under the ball).
    const clear = putt ? 0.4 : 1.5;
    previewPts = resample(raw, putt ? 0.5 : 2, MAX_DOTS).filter((p) => Math.hypot(p.x - s.ball.x, p.z - s.ball.z) >= clear);
    const last = raw[raw.length - 1];
    if (last) {
      landRing.position.set(last.x, courseGroundY(last.x, last.z) + 0.03, last.z);
      landRing.visible = true;
    } else landRing.visible = false;
    previewDots.material = putt ? puttMat : previewMat;
    previewDots.count = previewPts.length;
    previewDots.visible = previewPts.length > 0;
  }

  function drawPreviewDots(): void {
    const n = previewPts.length;
    for (let i = 0; i < n; i++) {
      const p = previewPts[i];
      const d = camera.position.distanceTo(p);
      const base = previewPutt ? 0.05 : 0.12;
      const shrink = 1 - 0.4 * (n > 1 ? i / (n - 1) : 0);
      setDot(previewDots, i, p, Math.max(base, d * 0.004) * shrink);
    }
    previewDots.instanceMatrix.needsUpdate = true;
  }

  function setTracer(s: RoundState): void {
    const f = s.flight;
    if (s.phase !== 'flight' || !f || f.result.points.length < 2) { trailDots.visible = false; return; }
    const { points, sampleDt } = f.result;
    const iNow = Math.min(points.length - 1, Math.floor(f.t / sampleDt));
    const iFrom = Math.max(0, iNow - Math.round(TRACER_SECONDS / sampleDt));
    const raw: THREE.Vector3[] = [];
    for (let i = iFrom; i <= iNow; i++) { const w = golfToWorld(points[i]); raw.push(new THREE.Vector3(w.x, w.y, w.z)); }
    const b = ballWorld(s);
    raw.push(new THREE.Vector3(b.x, b.y, b.z));
    raw.reverse(); // from the ball backwards, so the dots near the ball are the biggest
    const pts = resample(raw, 0.6, MAX_TRAIL);
    const n = pts.length;
    for (let i = 0; i < n; i++) {
      const d = camera.position.distanceTo(pts[i]);
      setDot(trailDots, i, pts[i], Math.max(0.05, d * 0.003) * (1 - 0.85 * (i / Math.max(1, n - 1))));
    }
    trailDots.count = n;
    trailDots.instanceMatrix.needsUpdate = true;
    trailDots.visible = n > 0;
  }

  function moveCamera(pos: THREE.Vector3, look: THREE.Vector3, dt: number): void {
    if (!camReady) { camPos.copy(camera.position); camera.getWorldDirection(camLook).multiplyScalar(10).add(camPos); camReady = true; }
    const k = easeFactor(CAM_RATE, dt);
    const step = goalPos.copy(pos).sub(camPos).multiplyScalar(k);
    if (step.length() > MAX_CAM_STEP) step.setLength(MAX_CAM_STEP);
    camPos.add(step);
    camLook.lerp(look, k);
    camera.position.copy(camPos);
    camera.lookAt(camLook);
  }

  return {
    update(dt, s) {
      if (!s) {
        ball.visible = tee.visible = trailDots.visible = previewDots.visible = landRing.visible = pinRing.visible = false;
        restRing.visible = beacon.visible = false;
        prevBall = null;
        previewKey = '';
        return;
      }
      clock += dt;
      const b = ballWorld(s);
      const gy = courseGroundY(b.x, b.z);
      const onTee = s.lie === 'tee' && s.phase !== 'flight';
      const dist = camera.position.distanceTo(tmpV.set(b.x, b.y, b.z));
      const r = Math.min(BALL_MAX_R, Math.max(BALL_R, dist * 0.004));
      ball.scale.setScalar(r / BALL_PREFAB_R);
      const flying = s.phase === 'flight';
      const teeTop = 0.06 * TEE_SCALE;
      // Bottom of the ball: on the tee top, on the ground at rest, or r under the centre in the air.
      const bottom = onTee ? gy + teeTop : flying ? b.y - r : gy + RESTING_CLEAR;
      ball.position.set(b.x, bottom, b.z);
      ball.visible = true;
      tee.position.set(b.x, gy, b.z);
      tee.visible = onTee;
      const here = new THREE.Vector3(b.x, b.y, b.z);
      speed = prevBall && dt > 0 ? here.distanceTo(prevBall) / dt : 0;
      prevBall = here;
      setTracer(s);

      const resting = s.phase === 'walk' || s.phase === 'aim' || s.phase === 'swing';
      if (resting) {
        const pulse = 1 + 0.15 * Math.sin(clock * 4);
        restRing.position.set(b.x, gy + 0.03, b.z);
        restRing.scale.setScalar(Math.max(1, dist * 0.04) * pulse);
        restRing.visible = true;
        const fade = Math.min(1, Math.max(0, (dist - BEACON_NEAR) / 25));
        beacon.visible = fade > 0.01;
        beaconMat.opacity = 0.45 * fade;
        beacon.position.set(b.x, gy + BEACON_H / 2, b.z);
      } else restRing.visible = beacon.visible = false;

      if (s.phase === 'aim' || s.phase === 'swing') {
        setPreview(s);
        drawPreviewDots();
        const lr = Math.max(1, camera.position.distanceTo(landRing.position) * 0.03);
        landRing.scale.setScalar(lr * (1 + 0.12 * Math.sin(clock * 5)));
      } else { previewDots.visible = false; landRing.visible = false; previewKey = ''; }
      const pin = HOLES[s.hole].pin;
      pinRing.position.set(pin.x, courseGroundY(pin.x, pin.z) + 0.04, pin.z);
      pinRing.scale.setScalar(1 + 0.12 * Math.sin(clock * 3));
      pinRing.visible = s.phase !== 'done';
    },

    applyCamera(s, dt) {
      if (!s || s.phase === 'done') { camReady = false; wasFlight = false; holdT = 0; return false; }
      const b = ballWorld(s);
      if (s.phase === 'flight') {
        wasFlight = true;
        holdT = 0;
      } else if (s.phase === 'walk' || s.phase === 'holed') {
        if (wasFlight) { wasFlight = false; holdT = HOLD_SECONDS; }
        if (holdT <= 0) { camReady = false; return false; }
        holdT -= dt;
        const px = b.x - lastDirX * 5;
        const pz = b.z - lastDirZ * 5;
        goalPos.set(px, Math.max(b.y + 2.2, courseGroundY(px, pz) + 1.5), pz);
        goalLook.set(b.x, b.y + 0.2, b.z);
        moveCamera(goalPos.clone(), goalLook.clone(), dt);
        return true;
      } else { wasFlight = false; holdT = 0; }
      if (s.phase === 'aim' || s.phase === 'swing') {
        const putt = CLUBS[s.club].launch <= 0;
        const fx = Math.sin(s.aimYaw);
        const fz = Math.cos(s.aimYaw);
        // On the tee the camera stands higher and further back (G6#25), so the hole shows over the tee and the HUD,
        // more so on a portrait phone, where the top of the frame is under the HUD rows. HB2: a little higher and
        // further back everywhere, so the gnome beside the ball does not hide the ball or the dots.
        const onTee = s.lie === 'tee';
        const portrait = camera.aspect < 1;
        const back = putt ? 3.6 : onTee ? (portrait ? 7.5 : 6.5) : 5.5;
        const up = putt ? 2.0 : onTee ? (portrait ? 4.8 : 4.0) : 3.0;
        const ahead = putt ? 8 : onTee ? 40 : 25;
        const gy = courseGroundY(b.x, b.z);
        goalPos.set(b.x - fx * back, gy + up, b.z - fz * back);
        const lx = b.x + fx * ahead;
        const lz = b.z + fz * ahead;
        goalLook.set(lx, courseGroundY(lx, lz) + 1, lz);
      } else {
        let dx = 0;
        let dz = 0;
        if (s.flight) { dx = b.x - s.flight.from.x; dz = b.z - s.flight.from.z; }
        const len = Math.hypot(dx, dz);
        if (len < 0.5) { dx = Math.sin(s.aimYaw); dz = Math.cos(s.aimYaw); } else { dx /= len; dz /= len; }
        lastDirX = dx;
        lastDirZ = dz;
        const settling = speed < 3 && s.flight !== null && s.flight.t > 0.5;
        const back = settling ? 6 : 8;
        const up = settling ? 2.5 : 4;
        const px = b.x - dx * back;
        const pz = b.z - dz * back;
        goalPos.set(px, Math.max(b.y + up, courseGroundY(px, pz) + 1.5), pz);
        const ahead = settling ? 0 : 3;
        goalLook.set(b.x + dx * ahead, b.y, b.z + dz * ahead);
      }
      const pos = goalPos.clone();
      const look = goalLook.clone();
      moveCamera(pos, look, dt);
      return true;
    },

    pointer(s, from, w, h) {
      if (!s || s.phase === 'holed' || s.phase === 'done') return null;
      const b = ballWorld(s);
      const metres = Math.hypot(b.x - from.x, b.z - from.z);
      const v = new THREE.Vector3(b.x, b.y + 0.3, b.z);
      const inFront = v.clone().applyMatrix4(camera.matrixWorldInverse).z < 0;
      v.project(camera);
      let nx = v.x;
      let ny = v.y;
      const onScreen = inFront && v.z < 1 && Math.abs(nx) <= 1 && Math.abs(ny) <= 1;
      if (!inFront) {
        // Behind the camera the projection is mirrored; flip it and push it to the edge it points to.
        nx = -nx;
        ny = -ny;
        const m = Math.max(Math.abs(nx), Math.abs(ny), 1e-6);
        nx /= m;
        ny /= m;
      }
      return { x: (nx + 1) / 2 * w, y: (1 - ny) / 2 * h, onScreen, metres };
    },

    dispose() {
      scene.remove(root);
      root.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose?.();
      });
      ballMat.dispose();
      outlineMat.dispose();
      beaconMat.dispose();
      previewMat.dispose();
      puttMat.dispose();
      trailMat.dispose();
    },
  };
}
