// Bullets, cracks and explosions (moved verbatim out of app.ts, epic 4 wave B; GameCtx in app/ctx.ts): what a bullet at a
// point hits (pedestrians, talkers, NPC drivers, officers, vehicles, Black Dew barrels, other players, quarry, critters,
// props, lamps), how a pedestrian or talker cracks, and how a vehicle blows up.
import type { GnomeLook } from '@lawn/gnome';
import { CRACK_LINES, HEAT, RUN_OVER, VEHICLE_SHOT_DAMAGE } from '../../config';
import type { Npc, Vehicle } from '../../types';
import { damageVehicle, explodeVehicle } from '../../vehicle/vehicles';
import { crackAchievements } from '../../weapons/gunAchievements';
import { aimZoom } from '../../weapons/gunMods';
import { runOverHit } from '../../police/runOver';
import { pickLine } from '../pickLine';
import type { GameCtx } from '../ctx';
import type { VehicleEntry } from '../vehicleEntry';

export type Bullets = ReturnType<typeof createBullets>;

export function createBullets(ctx: GameCtx, entry: Pick<VehicleEntry, 'cancelMount'>) {
  const {
    st, stats, world, player, vehicles, npcs, hud, watch, achievements, play, ambulances, quests, weapons, ambientGnomes,
    plResidents, fx, chase, traffic, radio, sky, remotes, net, hunting, critters, destructibles,
  } = ctx;
  const { cancelMount } = entry;

  /** A pedestrian cracks: dispatch, quest hook, recycle, heat, stats, achievements, toast. */
  function crackNpc(n: Npc): void {
    const name = n.name;
    ambulances.dispatch(n.x, n.z, n.look.shirt);
    quests.onCracked(n);
    npcs.crack(n, player.x, player.z);
    crackAchievements({ distance: Math.hypot(n.x - player.x, n.z - player.z), zoom: aimZoom(weapons.spec(), st.aimT) }, achievements);
    stats.cracked++;
    watch.addHeat(HEAT.crackPedestrian);
    void achievements.increment('gta-rainmaker');
    if (Math.random() < 0.5) hud.toast(`${name}: "${pickLine(CRACK_LINES)}"`);
    play('crack');
  }

  /** A talker dies through the one kill path (bullet, vehicle, barrel): silenced and hidden, then cracked like a pedestrian. */
  function killTalker(amb: GameCtx['ambientGnomes'], t: { id: string; x: number; z: number; look: GnomeLook }): void {
    amb.kill(t.id);
    crackNpc(npcs.spawnFleeing(t.x, t.z, player.x, player.z, t.look));
  }

  /** Vehicles and barrel blasts reach the talkers too (they stand outside npcs.list). */
  function talkersRunOver(dt: number): void {
    for (const v of vehicles) {
      if (Math.abs(v.speed) < RUN_OVER.minSpeed) continue;
      for (const amb of [ambientGnomes, plResidents]) {
        for (const t of amb.hitWhere((x, z) => Math.abs(v.x - x) < 15 && Math.abs(v.z - z) < 15 && runOverHit(v, x, z, 0.4, dt))) {
          killTalker(amb, t);
        }
      }
    }
  }

  function talkersBlast(bx: number, bz: number, r: number): void {
    for (const amb of [ambientGnomes, plResidents]) {
      for (const t of amb.hitWhere((x, z) => Math.hypot(x - bx, z - bz) < r)) killTalker(amb, t);
    }
  }

  /** A vehicle shot to pieces: fireball, its driver cracks, and the wreck stays behind charred and burning. */
  function blowUp(v: Vehicle): void {
    if (st.mount?.seq.vehicle === v) cancelMount();
    fx.explode(v.x, v.y + 0.5, v.z);
    // Close by it's the full-screen boom; farther off, world sound (src/sound/watchVehicles.ts) places it in 3D.
    if (v === player.vehicle || Math.hypot(v.x - player.x, v.z - player.z) < 30) play('boom');
    if (Math.hypot(v.x - player.x, v.z - player.z) < 40) chase.shake?.(0.45);
    const out = traffic.ejectDriver(v);
    if (out) {
      fx.crack(out.x, 0.8, out.z, out.look.shirt);
      ambulances.dispatch(out.x, out.z, out.look.shirt, false, v.y);
      stats.cracked++;
    }
    explodeVehicle(v);
    const wasSpeaker = v === st.speakerVehicle;
    if (wasSpeaker) st.speakerVehicle = null;
    if (v === player.vehicle || wasSpeaker) radio.stop({ keepPlaying: false });
    watch.addHeat(0.5);
    hud.toast(`${v.spec.name} goes up in flames!`);
    void achievements.unlock('gta-kaboom');
    if (v.kind === 'hoa-van') void achievements.unlock('gta-turf-violator');
  }

  /** A bullet at (x, y, z): crack whoever it hits. */
  function hitTest(x: number, y: number, z: number): boolean {
    const n = npcs.hitTest(x, y, z);
    if (n) {
      crackNpc(n);
      return true;
    }
    // A talking townsgnome (ambient, killable): it dies through the same crack as a pedestrian, and respawns at its spot later.
    for (const amb of [ambientGnomes, plResidents]) {
      const t = amb.hitTest(x, y, z);
      if (!t) continue;
      killTalker(amb, t);
      return true;
    }
    // A bullet to an NPC driver's head cracks them out of the car, which rolls on without them.
    const dv = traffic.driverAt?.(x, y, z);
    if (dv) {
      const out = traffic.crackDriver?.(dv);
      if (out) {
        const d = npcs.spawnFleeing(out.x, out.z, player.x, player.z, out.look);
        crackNpc(d);
        void achievements.increment('gta-driver-down');
        fx.spark(x, y, z);
        return true;
      }
    }
    const o = watch.hitTest(x, y, z);
    if (o) {
      const name = o.name;
      const ox = o.x;
      const oz = o.z;
      if (watch.crack(o)) {
        // A mission squad unit (convoy escort, the Grand Combine's guards) counts for the quest like a cracked target.
        quests.onCracked(o);
        ambulances.dispatch(ox, oz, o.look.shirt);
        stats.cracked++;
        void achievements.increment('gta-rainmaker');
        hud.toast(`${name}: "Off duty! Permanently!"`);
        play('crack');
      }
      watch.addHeat(HEAT.crackOfficer / 10);
      return true;
    }
    // A towed advert banner (skyTraffic/): the aircraft themselves are hit as vehicles just below.
    if (sky.hitTest(x, y, z)) return true;
    // Something mirrored from another player's world (an event gnome or car, a plane, the banner): the owner is told.
    if (ctx.onlineSync?.hitTest(x, y, z)) return true;
    for (const v of vehicles) {
      if (v.driver === 'player' || v === player.vehicle || Math.abs(x - v.x) > v.spec.radius || Math.abs(z - v.z) > v.spec.radius) continue;
      if (Math.hypot(x - v.x, z - v.z) > v.spec.radius * 0.9 || y < v.y || y > v.y + 1 + v.spec.radius * 0.6) continue;
      fx.spark(x, y, z);
      if (!v.exploded) {
        damageVehicle(v, VEHICLE_SHOT_DAMAGE[weapons.gun] * weapons.spec().damage);
        if (v.hp <= 0) blowUp(v);
      }
      return true;
    }
    for (const b of world.dewBarrels ?? []) {
      if (b.blown || Math.hypot(x - b.x, z - b.z) > 1.1 || y > 1.8) continue;
      b.blown = true;
      if (b.mesh) b.mesh.visible = false;
      fx.explode(b.x, b.y, b.z);
      play('boom');
      watch.addHeat(0.35);
      hud.toast('Black Dew barrel detonated!');
      for (const n of npcs.list) {
        const d = Math.hypot(n.x - b.x, n.z - b.z);
        if (d < 8) npcs.knock(n, (n.x - b.x) * 2, 7, (n.z - b.z) * 2, 8, b.x, b.z);
      }
      talkersBlast(b.x, b.z, 8);
      watch.knockArea?.(b.x, b.z, 8, 12, 7, b.x, b.z);
      for (const v of vehicles) {
        if (!v.exploded && Math.hypot(v.x - b.x, v.z - b.z) < 7) {
          damageVehicle(v, 0.7);
          if (v.hp <= 0) blowUp(v);
        }
      }
      return true;
    }
    const r = remotes.hitTest(x, y, z);
    if (r) {
      net.hit(r.id);
      fx.crack(x, y, z, 0xc9824a);
      play('crack');
      return true;
    }
    if (hunting.hitTest(x, y, z)) return true;
    if (critters.hitTest(x, y, z)) return true;
    if (destructibles.hitTest(x, y, z)) return true;
    if (world.hitLamp?.(x, y, z, fx, play)) return true;
    return false;
  }

  return { crackNpc, killTalker, talkersRunOver, talkersBlast, blowUp, hitTest };
}
