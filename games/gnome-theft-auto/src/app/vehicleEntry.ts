// Getting in and out of vehicles, and riding in other players' (moved verbatim out of app.ts, epic 4 wave B; GameCtx in
// app/ctx.ts). Every mount is an animated sequence (mount.ts): the gnome walks round to the nearest side or door, climbs in
// or out, and the vehicle answers to the controls only once the gnome is seated. A driver who is already there is yanked
// out first.
import { BAIL_MIN_ALTITUDE, HEAT, PLAYER, STEAL_LINES } from '../config';
import type { Driver, Vehicle } from '../types';
import { beginMount, doorsOf, stepMount } from '../vehicle/mount';
import { setDoorOpen, setVehicleLook, stepVehicle, syncVehicleMesh } from '../vehicle/vehicles';
import { createSimDrive, simActive } from '../vehicle/simdrive';
import { ownedLoadout } from '../glaze/glazeStore';
import { isClientVehicle } from '../glaze/glazeClient';
import { CAPTAIN_CLAY, recordHelm, type HelmStorage } from '../services/wildAchievements';
import { SUNDAY_DRIVER, recordOddRide } from '../vehicle/oddRides';
import { euroRideAchievements, recordEuroRide } from '../vehicle/euroRides';
import { flyerExit, flyerHeight } from '../craft/exitGuard';
import { bailVelocity, shouldBail, startCoast } from '../police/bail';
import { pickLine } from './pickLine';
import type { GameCtx } from './ctx';

/** localStorage for the Captain Clay record, or null when the browser refuses it. */
export function helmStorage(): HelmStorage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

export type VehicleEntry = ReturnType<typeof createVehicleEntry>;

export function createVehicleEntry(ctx: GameCtx) {
  const {
    st, stats, world, player, vehicles, taxi, traffic, npcs, hud, watch, achievements, play, lockup, input, weapons,
    living, fleet, craft, whirligig, radio, net, remotes,
  } = ctx;

  function nearestVehicle(): Vehicle | null {
    let best: Vehicle | null = null;
    let bestD: number = PLAYER.enterRange;
    for (const v of vehicles) {
      if (v.driver === 'player' || v.driver === 'remote' || v.sunk) continue;
      if (v === taxi.vehicle() && taxi.boardable() !== v) continue;
      if (Math.abs(v.y - player.y) > 2) continue;
      const d = Math.hypot(v.x - player.x, v.z - player.z) - (v.spec.radius - 1);
      if (d < bestD) { bestD = d; best = v; }
    }
    return best;
  }

  /** Starts getting in: the gnome walks to the vehicle and climbs in, or yanks the driver out first. The vehicle is reserved meanwhile. */
  function getIn(v: Vehicle): void {
    const yank = v.driver === 'npc' || v.driver === 'police';
    st.mount = { seq: beginMount(yank ? 'yank' : 'enter', v, { x: player.x, y: player.y, z: player.z }), prev: v.driver, pulled: false };
    v.driver = 'player';
    play('door');
  }

  /** A driver pulled out of the seat: an NPC or police driver is removed and runs off, as a theft always did. */
  function onYankedOut(v: Vehicle, prev: Driver): void {
    v.driver = prev;
    if (prev === 'npc') {
      const out = traffic.ejectDriver(v);
      if (out) {
        // Spawn a stride from the gnome, on the side away from the vehicle, and run from the vehicle.
        const dx = player.x - v.x, dz = player.z - v.z;
        const len = Math.hypot(dx, dz) || 1;
        const n = npcs.spawnFleeing(player.x + (dx / len) * 1.2, player.z + (dz / len) * 1.2, v.x, v.z, out.look);
        // Half the time they say where they were headed (the driver's errand), otherwise a stock line.
        const line = out.reason && Math.random() < 0.5 ? `I was on my way ${out.reason}!` : pickLine(STEAL_LINES);
        hud.toast(`${n.name}: "${line}"`);
        watch.addHeat(HEAT.stealOccupied);
        void achievements.unlock('gta-borrowed');
      }
    } else if (prev === 'police') {
      watch.ejectPursuitDriver?.(v);
      watch.addHeat(HEAT.stealOccupied);
    }
    v.driver = 'player';
    play('steal');
  }

  /** The gnome is seated: the vehicle is the player's to drive. */
  function takeWheel(v: Vehicle): void {
    v.driver = 'player';
    st.lastDrivenCar = v;
    // The player's own Pay 'n' Glaze work shows on any vehicle of that model they drive (before the sim reads the ride height).
    // E08: the player's own vehicles (Lock-Up uid) keep their own look; only stock vehicles wear the per-model loadout.
    const own = ownedLoadout(v.kind);
    // E24: a mechanic-job client car keeps the client's look.
    if (own && v.rig && !lockup.ownedUidOf(v) && !isClientVehicle(v)) setVehicleLook(v, own);
    if (simActive() && !v.spec.flies && !v.spec.boat) v.sim = createSimDrive(v);
    player.enter(v);
    input.refresh();
    weapons.setVisible(false);
    if (!stats.driven.has(v.kind)) {
      stats.driven.add(v.kind);
      void achievements.increment('gta-collector');
    }
    if (v.spec.boat && recordHelm(v.kind, helmStorage())) void achievements.increment(CAPTAIN_CLAY);
    if (recordOddRide(v.kind, helmStorage())) void achievements.increment(SUNDAY_DRIVER);
    if (recordEuroRide(v.kind, helmStorage())) {
      const euro = euroRideAchievements(v.kind);
      for (const id of euro.unlock) void achievements.unlock(id);
      for (const id of euro.increment) void achievements.increment(id);
    }
    living.onRideEnter(v.kind);
    fleet.onEnter(v);
    craft.onEnter(v);
    if (v === whirligig && !stats.whirligigStolen) {
      stats.whirligigStolen = true;
      watch.addHeat(HEAT.stealWhirligig);
      hud.banner('WHIRLIGIG STOLEN');
      play('alarm');
      void achievements.unlock('gta-whirligig');
    } else {
      hud.toast(v.spec.name);
    }
    st.speakerVehicle = v;
    radio.start();
    net.setRadio(radio.station);
  }

  /** Seated in the Turfton Taxi: it drives itself (taxi.ts) and the controls are held until the Bus Stop. */
  function boardTaxi(v: Vehicle): void {
    v.driver = 'player';
    v.sim = undefined;
    player.enter(v);
    input.refresh();
    weapons.setVisible(false);
    play('door');
  }

  /** Ask the driver of a remote player's mower for a seat. Their answer comes back through onSeat. */
  function askRide(t: { host: number; name: string; vehicle: Vehicle }): void {
    if (st.askingRide) return;
    st.askingRide = { host: t.host, name: t.name };
    net.requestSeat(t.host);
    hud.toast(`Asking ${t.name} for a seat...`);
  }

  /** Sit in seat `seat` of remote player `host`'s mower (they said yes). */
  function boardRide(host: number, seat: number, name: string): void {
    const v = remotes.vehicleOf(host);
    if (!v || player.vehicle || player.airborne) {
      // The mower went or I got in something else: give the seat back.
      net.leaveSeat(host);
      return;
    }
    st.riding = { host, seat };
    st.speakerVehicle = v;
    player.enter(v, seat);
    input.refresh();
    weapons.setVisible(false);
    const hostStation = remotes.stationOf(host);
    if (hostStation !== null) radio.tune(hostStation, { save: false, showDial: true });
    radio.start();
    play('door');
    hud.toast(`Riding with ${name} in ${v.spec.name}`);
    void achievements.unlock('gta-carpool');
  }

  /** Get off a mower a remote player drives. A flyer only lets you out low down; higher up you ride it down. */
  function getOffRide(v: Vehicle): void {
    const f = v.spec.flies ? flyerExit(v, flyerHeight(v)) : 'out';
    if (f === 'bail' || f === 'tooLow') {
      hud.toast('Too high to jump out. Ask them to land.');
      return;
    }
    leaveRide();
    play('door');
  }

  /** Let go of the seat I hold: tell its driver, and step out where I sit (a flyer that is still up leaves me falling). */
  function leaveRide(): void {
    if (st.riding) net.leaveSeat(st.riding.host);
    st.riding = null;
    const v = player.vehicle;
    if (v && !v.exploded) st.speakerVehicle = v;
    if (v && v.spec.flies && flyerHeight(v) > BAIL_MIN_ALTITUDE) player.bail(v);
    else player.exit();
    input.refresh();
    radio.stop({ keepPlaying: !!v && !v.exploded });
    weapons.setVisible(true);
  }

  /** The gnome has got out and stands on the ground: the vehicle is empty and parked. */
  function onStood(v: Vehicle): void {
    v.driver = 'none';
    v.speed = 0;
    v.sim = undefined;
    input.refresh();
    weapons.setVisible(true);
  }

  /** Getting out of a flyer in the air bails out (instant; the chute opens by itself). On the ground the gnome climbs out, or leaves through a door. */
  function getOut(): void {
    const v = player.vehicle;
    if (!v) return;
    if (v.driver === 'remote') {
      getOffRide(v);
      return;
    }
    // Height over the floor under the flyer (ground, deck, roof or water), never world y (L125).
    const flyer = v.spec.flies ? flyerExit(v, flyerHeight(v)) : 'out';
    if (flyer === 'bail') {
      // Bail out in mid-air: the parachute opens by itself (see player.updateAir).
      v.driver = 'none';
      st.speakerVehicle = v;
      player.bail(v);
      radio.stop({ keepPlaying: true });
      st.hadChute = false;
      weapons.setVisible(false);
      hud.toast('Bailing out!');
      return;
    }
    if (flyer === 'tooLow') {
      hud.toast('Too low to jump. Land first.');
      return;
    }
    if (flyer === 'slowDown') {
      hud.toast('Slow down first.');
      return;
    }
    if (shouldBail(v)) {
      // Moving too fast for the climb-out: the gnome is thrown clear and the vehicle rolls on without a driver (bail.ts).
      const vel = bailVelocity(v);
      st.speakerVehicle = v;
      radio.stop({ keepPlaying: true });
      player.throwFrom(v, vel.vx, vel.vy, vel.vz);
      startCoast(v);
      input.refresh();
      weapons.setVisible(false);
      play('bump');
      hud.toast('Bailed out!');
      void achievements.unlock('gta-bail-out');
      return;
    }
    v.speed = 0;
    v.sim = undefined;
    st.speakerVehicle = v;
    radio.stop({ keepPlaying: true });
    player.vehicle = null;
    st.mount = { seq: beginMount('exit', v, { x: player.x, y: player.y, z: player.z }), prev: 'player', pulled: false };
    play('door');
  }

  /** One frame of the mount sequence: the gnome, its door, a yanked driver, and the vehicle coasting to a stop meanwhile. */
  function stepMountFrame(dt: number): void {
    if (!st.mount) return;
    const { seq, prev } = st.mount;
    const v = seq.vehicle;
    stepVehicle(v, { throttle: 0, steer: 0, lift: 0 }, dt, world);
    const f = stepMount(seq, dt);
    // The mesh first, so a seated gnome's hands find the wheel where it is drawn (see the riding branch of the frame).
    syncVehicleMesh(v, 0);
    player.drawMount(f.pose, dt, v, seq.seat);
    if (f.door) setDoorOpen(v, f.door.pivot, f.door.open);
    if (f.rider && v.rider) {
      v.rider.object.position.set(f.rider.x, f.rider.y, f.rider.z);
      v.rider.object.rotation.z = f.rider.roll;
    }
    if (f.event === 'pulled') {
      st.mount.pulled = true;
      onYankedOut(v, prev);
    }
    if (f.done) {
      st.mount = null;
      if (seq.mode === 'exit') {
        onStood(v);
        taxi.onStood(v);
      } else if (taxi.onSeated(v)) boardTaxi(v);
      else takeWheel(v);
    }
  }

  /** A sequence cut short (the gnome died, or the vehicle blew up): the vehicle goes back to whoever had it. */
  function cancelMount(): void {
    if (!st.mount) return;
    const { seq, prev, pulled } = st.mount;
    st.mount = null;
    player.endMount?.();
    const v = seq.vehicle;
    if (seq.door !== null) {
      const pivot = doorsOf(v)[seq.door]?.pivot;
      if (pivot) setDoorOpen(v, pivot, 0);
    }
    v.driver = (prev === 'npc' || prev === 'police') && !pulled ? prev : 'none';
  }

  return { nearestVehicle, getIn, onYankedOut, takeWheel, boardTaxi, askRide, boardRide, getOffRide, leaveRide, onStood, getOut, stepMountFrame, cancelMount };
}
