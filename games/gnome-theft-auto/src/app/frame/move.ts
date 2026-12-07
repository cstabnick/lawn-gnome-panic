// Moving the player (moved verbatim out of app.ts frameBody, epic 4 wave D): on foot, in a vehicle (app/frame/drive.ts),
// falling or under a parachute, ragdolling, or mid-mount; landing; the pilot achievement; and the sim position (the shop
// stage's or an interior door's home while there). Returns what the rest of the frame steps around.
import { setEngine, setSkid } from '../../engine/audio';
import { forEachBulkStep } from '../../loop/frameClock';
import type { GameCtx } from '../ctx';
import type { Tick } from './input';
import type { Prompts } from './interact';

export type MoveFrame = ReturnType<typeof createMoveFrame>;
export type Moved = ReturnType<MoveFrame['step']>;

export function createMoveFrame(ctx: GameCtx) {
  const { st, player, world, garages, showroom, weapons, emote, driving, achievements, interiors, chase } = ctx;
  let piloted = false;

  function step(t: Tick, p: Prompts) {
    const { dt, inp, rawInp, timing, shooterSeat } = t;
    const { buff } = p;
    // Move the player: on foot, in a vehicle, or falling / under a parachute.
    const v = player.airborne ? null : player.vehicle;
    // Shop open: the car it is shown on stays parked.
    if (garages.isOpen()) {
      if (v) v.speed = 0;
      if (showroom.vehicle) showroom.vehicle.speed = 0;
    }
    if (st.mount) {
      // Drawn by stepMountFrame above.
    } else if (player.ragdolling) {
      // Thrown from a moving vehicle or hit by one (bail.ts): tumble, then get up.
      player.updateRagdoll(dt, world);
      if (!player.ragdolling) {
        weapons.setVisible(true);
        // Up again: pick yourself up, then shake it off (anim/; not counted as an emote).
        emote.playQuiet('get-up', Math.random() < 0.5 ? 'dust-off' : 'dizzy');
      }
      setEngine(false, 0, false);
      setSkid(0);
    } else if (player.airborne) {
      player.updateAir(inp, chase.yaw, dt, world);
      if (player.chute > 0.5) st.hadChute = true;
      setEngine(false, 0, false);
    } else if (v) {
      // Boost, horn, stepping, skims, sinking, trails, gimmicks, seating, wave slams, engine (app/frame/drive.ts).
      driving.step(v, inp, rawInp, timing, dt, shooterSeat, !!showroom.home);
    } else {
      forEachBulkStep(timing, (d) => { // the gnome walks in the same 1/60 s slices as the car (a hitch frame is two slices)
        player.updateFoot(inp, chase.yaw, d, world);
        if (buff.speedMult > 1 && Math.hypot(inp.moveX, inp.moveY) > 0.1) {
          player.updateFoot(inp, chase.yaw, d * (buff.speedMult - 1), world);
        }
      });
      setEngine(false, 0, false);
      setSkid(0);
      driving.onFoot();
    }

    if (st.wasAirborne && !player.airborne) {
      // Landed: the gun comes back, and a canopy-borne landing is a soft one.
      weapons.setVisible(true);
      if (st.hadChute) void achievements.unlock('gta-skydiver');
      st.hadChute = false;
    }
    st.wasAirborne = player.airborne;

    if (v && v.kind === 'plane' && v.y > 5 && !piloted) {
      piloted = true;
      void achievements.unlock('gta-pilot');
    }

    // While the Pay 'n' Glaze shop is open the vehicle is parked on the showroom stage, far off the map: the world simulation
    // (traffic, gnomes, quests, weather, the Hat Watch) keeps running around the place the player actually left.
    // Inside an interior (E05) the same: the world runs round the building's door; quests still see the real position.
    const interiorHome = showroom.home ? null : interiors.home();
    const home = showroom.home ?? interiorHome;
    const simX = home ? home.x : player.x;
    const simY = home ? home.y : player.y;
    const simZ = home ? home.z : player.z;
    return { v, interiorHome, simX, simY, simZ };
  }

  return { step };
}
