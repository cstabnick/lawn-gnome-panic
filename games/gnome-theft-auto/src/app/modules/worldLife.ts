// The 'world-life' phase (epic 4 wave C): townsgnomes, Pardonlin, the city dressing, the shops and the small rules,
// registered in the order app.ts frameBody called them under section('world-life'). Adapters only: each call is the
// frame's, with simX / simZ / v / dt read from the Frame and every other argument evaluated at call time as before.
// appWiring.test.ts reads the `.update(` calls of this file in place of the frame's `modules.run('world-life', ...)`.
import { currentInterior } from '../../interiors';
import { nowSeconds } from '../../traffic/trafficDirectors';
import type { GameCtx } from '../ctx';
import type { Registry } from '../module';

export function registerWorldLife(reg: Registry, ctx: GameCtx): void {
  const {
    vibeNpcs, easterEggs, worldDetails, directorViews, drivenVehicle, lapWatch, waveWatch, achievements, ambientGnomes,
    plResidents, shopLife, plLife, plSound, living, plActivities, cityDressing, garages, lockup, dealers, insurance, bag,
    snackPickups, gunStore, culvert, steamVent, fraud, vehicles, watch, atmosphere, st,
  } = ctx;
  const phase = 'world-life';
  reg.register({ id: 'vibeNpcs', phase, update: (f) => vibeNpcs.update(f.dt, f.x, f.z, f.vehicle) });
  reg.register({ id: 'easterEggs', phase, update: (f) => easterEggs.update(f.dt, f.player, vehicles) });
  reg.register({ id: 'worldDetails', phase, update: (f) => worldDetails.update(f.dt, f.x, f.z) });
  reg.register({ id: 'directorViews', phase, update: (f) => directorViews.update(f.dt, nowSeconds(), f.x, f.z) });
  reg.register({
    id: 'trafficWatches', phase, update: (f) => {
      const dv = drivenVehicle();
      if (dv) {
        if (lapWatch.step(dv.x, dv.z, f.dt)) void achievements.unlock('gta-roundabout-lap');
        if (waveWatch.step(dv.x, dv.z, dv.yaw, dv.speed, nowSeconds())) void achievements.unlock('gta-hat-wave');
      }
    },
  });
  reg.register({ id: 'ambientGnomes', phase, update: (f) => ambientGnomes.update(f.dt, f.x, f.z) });
  // E30: Pardonlin's life, sound and activities (each does nothing while the player is far from town).
  reg.register({ id: 'plResidents', phase, update: (f) => plResidents.update(f.dt, f.x, f.z) });
  reg.register({ id: 'shopLife', phase, update: (f) => shopLife.update(f.dt, f.x, f.z) });
  reg.register({ id: 'plLife', phase, update: (f) => plLife.update(f.dt, f.x, f.z, atmosphere?.nightFactor() ?? 0) });
  reg.register({ id: 'plSound', phase, update: (f) => plSound.update(f.dt, f.x, f.z, atmosphere?.nightFactor() ?? 0, !!currentInterior()) });
  reg.register({ id: 'living', phase, update: (f) => living.update(f.dt, f.x, f.z, !f.player.vehicle, atmosphere?.nightFactor() ?? 0, !!currentInterior()) });
  reg.register({
    id: 'plActivities', phase, update: (f) => {
      const pv = f.player.vehicle;
      plActivities.update(f.dt, { x: f.x, z: f.z, vehicle: pv ? pv.spec.kind : null });
    },
  });
  reg.register({ id: 'cityDressing', phase, update: (f) => cityDressing.update(f.dt, f.x, f.z) });
  reg.register({ id: 'garages', phase, update: (f) => garages.update(f.dt, f.player, watch) });
  reg.register({ id: 'lockup', phase, update: (f) => lockup.update(f.dt) });
  reg.register({ id: 'dealers', phase, update: (f) => dealers.update(f.dt) });
  reg.register({ id: 'insurance', phase, update: (f) => insurance.update(f.dt) });
  reg.register({ id: 'bag', phase, update: (f) => bag.update(f.dt) });
  reg.register({ id: 'snackPickups', phase, update: (f) => snackPickups.update(f.dt, f.player.x, f.player.z, !f.player.vehicle && st.deathT <= 0) });
  reg.register({ id: 'gunStore', phase, update: (f) => gunStore.update(f.dt) });
  reg.register({ id: 'culvert', phase, update: (f) => culvert.update(f.dt, f.vehicle, st.deathT > 0) });
  reg.register({ id: 'steamVent', phase, update: (f) => steamVent.update(f.dt, f.vehicle) });
  reg.register({ id: 'fraud', phase, update: (f) => fraud.update(f.dt, vehicles, !f.vehicle, st.deathT > 0) });
}
