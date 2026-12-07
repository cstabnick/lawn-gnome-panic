// One frame of the player's vehicle (moved verbatim out of app.ts frameBody, epic 4 wave D; GameCtx in app/ctx.ts): boost,
// horn, who steps the vehicle (a remote driver, a quest, the taxi, a tube/coast/winter/skate rider, the sim or the arcade
// model), skims, sinking, tyre trails, the lowrider hop, the boot-float and mulch-spreader, seating the gnome, wave slams
// and the engine sound. Owns the handbrake edge, the drift timer and the trail cooldown.
import { playHorn, play, setEngine, setSkid } from '../../engine/audio';
import { forEachStep, type timingFor } from '../../loop/frameClock';
import type { InputState, Vehicle } from '../../types';
import { stepSimDrive, updateRiderLean } from '../../vehicle/simdrive';
import { checkSink } from '../../vehicle/swim';
import { damageVehicle, dropMulchSlick, hopLowrider, stepVehicle, syncVehicleMesh } from '../../vehicle/vehicles';
import * as terrain from '../../terrain/terrain';
import { aboveGround, heightAt } from '../../terrain/terrain';
import { surfaceAt } from '../../terrain/surfaces';
import { seaState } from '../../water/waves';
import { speedFraction } from '../../sound/engineModel';
import type { createPhysicsAchievements } from '../../vehicle/physicsAchievements';
import type { GameCtx } from '../ctx';

type Timing = ReturnType<typeof timingFor>;

export type Driving = ReturnType<typeof createDriving>;

export function createDriving(
  ctx: GameCtx,
  physicsAch: ReturnType<typeof createPhysicsAchievements>,
) {
  const { st, world, scene, player, npcs, hud, fx, chase, radio, input, weapons, taxi, tubing, coast, winter, skate, fleet, achievements } = ctx;
  let handbrakeOn = false;
  let driftT = 0;
  let trailCooldown = 0;

  /** The vehicle branch of the frame's player move: `v` is the vehicle the player sits in and is not falling out of. */
  function step(v: Vehicle, inp: InputState, rawInp: InputState, timing: Timing, dt: number, shooterSeat: boolean, onStage: boolean): void {
    // A passenger does not drive: the mower belongs to its remote driver and moves with their pose.
    // Boost and horn are the driver's; a passenger's presses do nothing to the mower.
    const wantBoost = v.driver === 'player' && !!inp.boost && !v.spec.flies && !v.exploded && (v.boost ?? 100) > 8;
    if (wantBoost) {
      if (!v.boostActive) play('boost');
      v.boostActive = true;
      v.boost = Math.max(0, (v.boost ?? 100) - 38 * dt);
      fx.boostFlame?.(v.x, v.y, v.z, v.yaw);
    } else {
      v.boostActive = false;
      v.boost = Math.min(100, (v.boost ?? 100) + 6 * dt);
    }
    if (v.driver === 'player' && inp.horn && (v.hornCooldown ?? 0) <= 0) {
      v.hornCooldown = 0.55;
      playHorn(v.kind, v.look?.horn);
      const yell = npcs.reactToHorn?.(v.x, v.z);
      if (yell) hud.toast(yell, 3000);
    }
    if (v.driver === 'remote') { /* nothing to step here */ }
    else if (shooterSeat) { /* a shooting passenger: the quest drives the car (quests/objectivesPassengerShoot.ts) */ }
    else if (v === taxi.vehicle() && taxi.riding()) { /* the taxi drives itself (taxi.ts) */ }
    else if (tubing.drives(v)) tubing.stepRider(v, inp, dt);
    else if (coast.drives(v)) coast.stepRider(v, inp, dt);
    else if (winter.drives(v)) winter.stepRider(v, inp, dt);
    else if (skate.drives(v)) skate.stepRider(v, inp, dt, rawInp);
    else if (onStage) { /* parked on the Pay 'n' Glaze stage: no driving, and no world edge to clamp it back */ }
    else if (v.sim) {
      // Keep the chassis: checkSink clears v.sim on the frame it sinks, and the telemetry read below then threw and froze the game.
      const sim = v.sim;
      const simCtl = { ...inp, moveY: fleet.throttle(v, inp.moveY) };
      let flipped = false;
      forEachStep(timing, (d) => { if (stepSimDrive(v, sim, simCtl, d, world)) flipped = true; }); // steer and throttle act per step
      if (flipped) hud.toast(`${v.spec.name}: back on its wheels.`);
      checkSink(v);
      // Handbrake sounds on the edge; the squeal follows rear-tyre slip (angle, or a locked wheel).
      const pulled = inp.lift > 0;
      if (pulled !== handbrakeOn) play(pulled ? 'handbrake' : 'handbrake-release');
      handbrakeOn = pulled;
      const t = sim.ctrl.telemetry;
      const rear = [t.wheels[2], t.wheels[3]];
      const slip = Math.max(...rear.map((w) => Math.max(Math.abs(w.slipAngleRad) / 0.25, Math.abs(w.slipRatio) / 0.5)));
      setSkid(t.speed > 2 ? Math.min(1, Math.max(0, slip - 0.5) * 1.5) : 0);
      // Tail out (rear tyres well past grip) and the body angled to its travel, for a full second at speed: a proper slide.
      // Reachable in Casual with the Zero-Turn and the handbrake; easier in the looser modes.
      driftT = t.speed > 6 && Math.abs(t.sideslip) > 0.2 && slip > 1.2 ? driftT + dt : 0;
      if (driftT > 1) { driftT = -1e9; void achievements.unlock('gta-drifter'); }
    }
    else {
      const ctl = { throttle: fleet.throttle(v, inp.moveY), steer: inp.moveX, lift: inp.lift };
      forEachStep(timing, (d) => stepVehicle(v, ctl, d, world));
    }
    // Skimming over deep water (skim.ts, E27): spray and a splash on touching down and on every hop; the length counts
    // toward Skipping Stone when it ends.
    const skimEv = v.skim?.event;
    if (skimEv === 'start' || skimEv === 'bounce') {
      fx.waterJet?.(v.x, (terrain.waterAt(v.x, v.z)?.surface ?? v.y) + 0.1, v.z);
      play('splash');
      chase.shake?.(skimEv === 'start' ? 0.2 : 0.08);
    } else if (skimEv === 'end' && v.driver === 'player') physicsAch.skimEnded(v.skim!.dist);
    if (v.sunk && v.driver === 'player') {
      // Drove into deep water: the mower conks out and sinks (swim.ts); the gnome bobs up beside it.
      hud.toast(`${v.spec.name} conked out and sank. It will turn up again later.`);
      play('bump');
      v.driver = 'none';
      v.speed = 0;
      v.sim = undefined;
      st.speakerVehicle = v;
      radio.stop({ keepPlaying: false });
      player.exit();
      input.refresh();
      weapons.setVisible(true);
    }
    if (!v.spec.flies && aboveGround(v.x, v.y, v.z) <= 0.15 && Math.abs(v.speed) > 7) {
      trailCooldown -= dt;
      if (trailCooldown <= 0) {
        trailCooldown = 0.09;
        const surf = surfaceAt(v.x, v.z, world, v.kind);
        if (surf.trailKind !== 'none') fx.trail?.(v.x, heightAt(v.x, v.z) + 0.12, v.z, surf.trailKind);
      }
    }
    if (v.driver === 'player' && v.kind === 'lowrider' && inp.jump && hopLowrider(v)) {
      play('bump');
      npcs.cheerAt?.(v.x, v.z);
    }
    if (v.driver === 'player' && v.kind === 'boot-float' && inp.fire && (v.hornCooldown ?? 0) <= 0) {
      v.hornCooldown = 1.2;
      fx.confetti(v.x, v.y + 1.4, v.z);
      play('whistle');
      for (const n of npcs.list) {
        if (Math.hypot(n.x - v.x, n.z - v.z) < 12) npcs.scare(n, v.x, v.z);
      }
    }
    if (v.driver === 'player' && v.kind === 'mulch-spreader' && inp.fire) dropMulchSlick(scene, v);
    // Place the mesh (and turn the wheel) for this frame's position before seating the gnome on it: otherwise the gnome and its
    // hands sit where the vehicle was last frame (speed x dt behind) and the wheel turns a frame after the hands (driverHands.ts).
    syncVehicleMesh(v, 0);
    player.updateRiding(dt, updateRiderLean(v, dt), v.driver === 'player' && !!inp.horn);
    // Waves (waves.ts, craft/hull.ts): landing off a crest splashes and jolts; a fast big hit in blustery seas dents.
    const wb = v.boat;
    if (wb && v.driver === 'player' && (wb.slam ?? 0) > 2.5) {
      const slam = wb.slam ?? 0;
      fx.waterJet?.(v.x, (terrain.waterAt(v.x, v.z)?.surface ?? v.y) + 0.1, v.z);
      play('splash');
      chase.shake?.(Math.min(0.3, slam * 0.05));
      if (seaState() === 'blustery' && slam > 5 && Math.abs(v.speed) > v.spec.maxSpeed * 0.6) damageVehicle(v, 0.03);
    }
    // maxSpeed 0 (the Spokewheel gondola, L121) gave 0 / 0 = NaN revs, and the Web Audio call threw and stopped the frame loop.
    setEngine(true, speedFraction(v.speed, v.spec.maxSpeed), v.spec.flies, v.spec.kind === 'plane', { throttle: v.driver === 'player' ? inp.moveY : 0, spec: v.enginePitch ? { ...v.spec, pitch: v.enginePitch } : v.spec, variant: v.variant, hp: v.hp, waterlog: v.waterlog, stalled: v.waterlogStalled, propOut: wb && (wb.air ?? 0) > 0.05 ? 1 : 0 });
  }

  /** On foot this frame: the handbrake and the drift reset (the tail of the frame's walking branch). */
  function onFoot(): void {
    handbrakeOn = false;
    driftT = 0;
  }

  return { step, onFoot };
}
