// Death (moved verbatim out of app.ts, epic 4 wave B; GameCtx in app/ctx.ts): the gnome cracks apart, the screen goes
// black and white, the camera pans over the body while the ambulance comes, then the player wakes at the hospital.
import { CRACKED_TEXT } from '../../config';
import type { GameCtx } from '../ctx';
import type { VehicleEntry } from '../vehicleEntry';

export const DEATH_SECONDS = 5.5;

export type Death = ReturnType<typeof createDeath>;

export function createDeath(ctx: GameCtx, entry: Pick<VehicleEntry, 'cancelMount'>) {
  const { st, world, player, hud, watch, achievements, play, ambulances, quests, weapons, fx, chase, radio, taxi, economy, canvas, myLook } = ctx;
  const { cancelMount } = entry;

  function crackedUp(): void {
    st.deathT = DEATH_SECONDS;
    st.speakerVehicle = null;
    radio.stop({ keepPlaying: false });
    cancelMount();
    if (player.vehicle) {
      const dv = player.vehicle;
      player.exit();
      // A mower I only ride in belongs to its driver: leave it be (the frame drops my seat).
      if (dv.driver === 'player') {
        dv.driver = 'none';
        dv.speed = 0;
        dv.sim = undefined;
      }
    }
    taxi.cancel();
    st.deathTarget = { x: player.x, y: player.y, z: player.z };
    fx.crack(player.x, player.y + 0.8, player.z);
    ambulances.dispatch(player.x, player.z, myLook.shirt, true, player.y);
    player.model.object.visible = false;
    weapons.setVisible(false);
    watch.clear();
    canvas.style.transition = 'filter 0.8s';
    canvas.style.filter = 'grayscale(1) contrast(1.15) brightness(0.9)';
    hud.banner(CRACKED_TEXT, 4200);
    play('player-crack');
    chase.shake?.(0.5);
    void achievements.unlock('gta-washed-out');
  }

  function wakeAtHospital(): void {
    st.deathT = 0;
    canvas.style.filter = '';
    const { receipt } = economy.chargeHospital();
    hud.toast(receipt, 6000);
    watch.clear();
    // E23 L101: during a quest the step is retried from its checkpoint (the quest places the player there, ride beside).
    if (!quests.onPlayerDown?.()) {
      player.respawn(world.hospital.x, world.hospital.z, world.hospital.yaw);
      chase.yaw = world.hospital.yaw;
    }
    player.model.object.visible = true;
    st.wasAirborne = false;
    st.hadChute = false;
    weapons.setVisible(true);
  }

  return { crackedUp, wakeAtHospital };
}
