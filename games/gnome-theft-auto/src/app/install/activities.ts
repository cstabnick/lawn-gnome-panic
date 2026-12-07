// Activities and the play rules (epic 4 wave D, app/install/*): the JobsDeps activities (jobs, tubing, the coast,
// workplaces, winter, golf, the court, skating, Rootwell, the countryside, the glen, societies, Dewdrop, world changes,
// hobby intros), the small frame rules, and then the blocks lifted in wave B (vehicle entry, bullets, death, map blips),
// the GameModule registry and the frame pieces that need all of the above. Moved verbatim out of app.ts; the late-bound
// `workplaces` and `societies` are assigned to the context where the `let`s were assigned.
import { play } from '../../engine/audio';
import { CULVERT_PORTALS, PLAYER } from '../../config';
import { heightAt, aboveGround } from '../../terrain/terrain';
import { hopLowrider, syncVehicleMesh } from '../../vehicle/vehicles';
import { installJobs } from '../../jobs/runtime';
import { installWorkplaces } from '../../workplaces';
import { registerJobsTrainer } from '../../jobs/trainer';
import { installTubing } from '../../tubing/runtime';
import { installCoast } from '../../coast';
import { installWinter } from '../../winter/runtime';
import { installGolf } from '../../golf/runtime';
import { installCourt } from '../../court/runtime';
import { installSkate } from '../../skate/runtime';
import { installRootwell } from '../../campus';
import { installCountryside } from '../../country';
import { installGlenLife } from '../../lochMoss/life';
import { installSocieties } from '../../societies';
import { installDewdrop } from '../../dewdrop/runtime';
import { installWorldChanges } from '../../worldChanges/runtime';
import { installHobbyIntros } from '../../services/hobbyIntros';
import type { JobsDeps } from '../../jobs/types';
import type { Online } from '../../online/install';
import type { VehicleKind } from '../../types';
import { createCulvert } from '../rules/culvert';
import { createSteamVent } from '../rules/steamVent';
import { createFraud } from '../rules/fraud';
import { createNearMiss } from '../rules/nearMiss';
import { createVehicleEntry } from '../vehicleEntry';
import { createBullets } from '../rules/bullets';
import { createDeath } from '../rules/death';
import { createMapBlips } from '../mapBlips';
import { createRegistry } from '../module';
import { registerActivities } from '../modules/activities';
import { registerWorldLife } from '../modules/worldLife';
import { createDriving } from '../frame/drive';
import { createRadioFrame } from '../frame/radio';
import { provide, type GameCtx, type PlayStats } from '../ctx';

export function installActivities(ctx: GameCtx) {
  const {
    st, scene, ui, world, hud, economy, phone, vehicles, player, chase, input, weapons, radio, fx, net, seats, remotes,
    drivenVehicle, cutscene, introTour, camera, atmosphere, achievements, fishing, critters, quests, reportNews, physicsAch,
  } = ctx;
  // Sim jobs and tubing (jobs/, tubing/, docs/roadmaps/gta-sim-jobs-and-tubing.md): taxi, courier, pilot and boat-driver
  // shifts from the phone's Jobs app and the depots, player cabs, NPC passengers seen online, and boat tubing.
  const jobDeps: JobsDeps = {
    scene, ui, world, hud, economy, phone, vehicles, player, play,
    unlock: (id) => void achievements.unlock(id),
    increment: (id, by) => void achievements.increment(id, by),
    blocked: () => (cutscene.active || introTour.active ? 'Not now.' : st.deathT > 0 ? 'You are in no state to work.' : null),
    timeLabel: () => atmosphere?.timeLabel() ?? null,
    net: {
      myId: () => net.myId,
      online: () => !!ctx.onlineSync?.hub.link.online(),
      riders: () => (drivenVehicle() ? seats.entries() : []),
      riding: () => st.riding,
      nameOf: (id) => remotes.nameOf(id),
      vehicleOf: (id) => remotes.vehicleOf(id),
      posOf: (id) => { const b = remotes.blips().find((r) => r.id === id); return b ? { x: b.x, z: b.z } : null; },
    },
    hub: (ctx.onlineSync as Online).hub,
    seatPlayer(v) { v.driver = 'player'; ctx.entry.takeWheel(v); },
    throwPlayer(v, vx, vy, vz) {
      player.throwFrom(v, vx, vy, vz);
      v.driver = 'none';
      v.speed = 0;
      v.sim = undefined;
      radio.stop({ keepPlaying: false });
      input.refresh();
      weapons.setVisible(false);
    },
  };
  const jobs = installJobs(jobDeps);
  const tubing = installTubing(jobDeps);
  // E11 the coast (coast/): the Spokewheel ride, boarding the Bathtub Queen, Saltbucket's residents and sounds.
  const coast = installCoast(jobDeps);
  registerJobsTrainer(jobs, tubing);
  // E24 workplace jobs (workplaces/): chef at the Route South Acorn Diner, mechanic at Pay 'n' Glaze, comedian at Le Petit Groan.
  ctx.workplaces = installWorkplaces({
    scene, world, ui, hud, economy, player, vehicles, play,
    unlock: (id) => void achievements.unlock(id),
    increment: (id, by) => void achievements.increment(id, by),
    blocked: jobDeps.blocked,
    timeLabel: jobDeps.timeLabel,
    // The gun is put away while a workplace holds the camera (a comedian with a pistol is a different act).
    showroom: (t) => { hud.setVisible(!t); input.setVisible(!t); chase.showroom(t); weapons.setVisible(!t && !player.vehicle); },
    teleport: (x, z, yaw) => { player.respawn(x, z, yaw); chase.yaw = yaw; },
    getOut: () => { if (player.vehicle) ctx.entry.getOut(); },
    fx,
    seatPlayer: jobDeps.seatPlayer,
  });
  // Winter sports (E12, winter/): Snowdrop Slope (skis, the tea-tray sled, the Bootlace Tow, timed runs), the Woolly Sock
  // Lodge, Pail Pond ice holes and Bear Hug. Builds its own scenery and pushes its colliders into world.boxes.
  const winter = installWinter({
    ...jobDeps,
    lendRod: () => fishing.lendRod(),
    bears: () => critters.list.filter((c) => c.kind === 'polar-bear'),
    onFoot: () => !player.vehicle && !player.airborne && !player.ragdolling && st.deathT <= 0 && !cutscene.active,
  });
  // Hedgeworth Links (E15, golf/): the neighbour's yard behind the Kicked Board, four holes of real golf (@lawn/golf), the
  // clubhouse interior, Peony, Basil and Thrift. Builds its own scenery and pushes its colliders into world.boxes.
  const golf = installGolf({
    ...jobDeps,
    camera,
    onFoot: () => !player.vehicle && !player.airborne && !player.ragdolling && st.deathT <= 0 && !cutscene.active,
  });
  // Founders' Green sports (E19): Drainpipe Court (court/: pickup basketball on @lawn/jam, the shootaround) and the Gutter
  // Bowls (skate/: the skate park, the skateboard ridden anywhere, tricks and combos on @lawn/trickboard, lines).
  const court = installCourt({
    ...jobDeps,
    camera,
    onFoot: () => !player.vehicle && !player.airborne && !player.ragdolling && st.deathT <= 0 && !cutscene.active,
  });
  const skate = installSkate({
    ...jobDeps,
    onFoot: () => !player.vehicle && !player.airborne && !player.ragdolling && st.deathT <= 0 && !cutscene.active,
  });
  // Rootwell (E13, campus/): campus life, the Anthill Observatory, Rootwell Field, Pinwheel Ridge's turning pinwheels and
  // their achievements. The static scenery is built by world.ts (buildRootwell).
  const rootwell = installRootwell(jobDeps);
  // The countryside (E16, country/ and farm/): the building sites' crews, Trellisdown's residents, Windfall Croft (buy, plant,
  // water, harvest, sell, the oak), the hunter camps and the countryside achievements. Static scenery: world.ts.
  const countryside = installCountryside(jobDeps);
  // W3-3: the Loch Moss glen's residents (lochMoss/life.ts). Static scenery: world.ts buildGlen.
  const glenLife = installGlenLife(jobDeps);
  // E17 (societies/): the Underspan, Wader's Rest and Loamdeep (mole jobs, DJ Moleman). Static scenery: world.ts buildSocieties.
  ctx.societies = installSocieties({ ...jobDeps, teleport: (x, z, yaw) => { player.respawn(x, z, yaw); chase.yaw = yaw; } });
  // E18: the Dewdrop hamster ball (dewdrop/), world changes after quest series (worldChanges/), hobby teachers' intro cards.
  const dewdrop = installDewdrop(jobDeps);
  const worldChanges = installWorldChanges({
    scene,
    saves: () => quests.getJournal().saves,
    news: (key) => reportNews(key),
    night: () => atmosphere?.nightFactor() ?? 0,
    groundY: (x, z) => heightAt(x, z),
  });
  const hobbyIntros = installHobbyIntros({
    player,
    saves: () => quests.getJournal().saves,
    unlock: (id) => void achievements.unlock(id),
    onFoot: () => !player.vehicle && !player.airborne && !player.ragdolling && st.deathT <= 0 && !cutscene.active,
  });

  // Small rules lifted out of frameBody (src/app/rules/): each owns its cooldowns.
  const culvert = createCulvert({ portals: CULVERT_PORTALS, player, syncVehicleMesh, play, toast: (s) => hud.toast(s) });
  const steamVent = createSteamVent({ hopLowrider, airBlast: (x, y, z, dx, dz) => fx.airBlast(x, y, z, dx, dz), play, toast: (s) => hud.toast(s) });
  const fraud = createFraud({
    player, playerRadius: PLAYER.radius, setWeaponsVisible: (on) => weapons.setVisible(on),
    onRagdollImpact: (speed, x, z) => economy.onPlayerRagdollImpact(speed, x, z), play, toast: (s, ms) => hud.toast(s, ms),
  });
  const nearMiss = createNearMiss({ aboveGround, earn: (n, why) => economy.earn(n, why), callout: (a, b) => hud.callout?.(a, b) });
  const stats: PlayStats = { cracked: 0, driven: new Set<VehicleKind>(), whirligigStolen: false, trespassed: false };

  // The JobsDeps core of GameCtx (4.1: GameCtx is JobsDeps widened). The view of `net` JobsDeps takes stays on jobDeps.
  const { unlock, increment, blocked, timeLabel, hub, seatPlayer, throwPlayer } = jobDeps;
  const activities = provide(ctx, {
    jobDeps, unlock, increment, blocked, timeLabel, hub, seatPlayer, throwPlayer, jobs, tubing, coast, winter, golf, court,
    skate, rootwell, countryside, glenLife, dewdrop, worldChanges, hobbyIntros, culvert, steamVent, fraud, nearMiss, stats,
  });
  // Getting in and out (app/vehicleEntry.ts), bullets and explosions (app/rules/bullets.ts), death (app/rules/death.ts).
  const entry = createVehicleEntry(ctx);
  const bullets = createBullets(ctx, entry);
  const death = createDeath(ctx, entry);
  // Map blips and story grants (app/mapBlips.ts).
  const mapBlips = createMapBlips(ctx);
  // Per-frame GameModules (app/module.ts), registered in the order the frame called them by hand (app/modules/*.ts).
  const modules = createRegistry();
  // The player's vehicle each frame (app/frame/drive.ts).
  const driving = createDriving(ctx, physicsAch);
  // What the player hears on foot, and the radio step (app/frame/radio.ts).
  const speakers = createRadioFrame(ctx);
  registerActivities(modules, ctx);
  registerWorldLife(modules, ctx);
  return { ...activities, ...provide(ctx, { entry, bullets, death, mapBlips, modules, driving, speakers }) };
}
