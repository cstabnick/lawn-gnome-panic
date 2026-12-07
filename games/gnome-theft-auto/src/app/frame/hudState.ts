// World events, the radio and the HUD (moved verbatim out of app.ts frameBody, epic 4 wave D): street and world events,
// perks, the city hub, the Tessie world, the radio step (app/frame/radio.ts), map blips and the party, and hud.set.
// appWiring.test.ts reads this file's `.update(` calls (and its `// wiring:` line) in place of the frame's `// wiring:` line.
import { section } from '../../engine/perf';
import { BIOME_NAMES, GUNS } from '../../config';
import { DISTRICT_NAMES, districtAt } from '../../worldBuild/districts';
import type { GameCtx } from '../ctx';
import type { FrameShared } from './shared';
import type { Tick } from './input';
import type { Prompts } from './interact';
import type { Moved } from './move';
import type { Simulated } from './simulate';

export type HudStateFrame = ReturnType<typeof createHudStateFrame>;

export function createHudStateFrame(ctx: GameCtx, shared: FrameShared) {
  const {
    st, stats, player, cutscene, introTour, worldEvents, streetEvents, perkEffects, tessieWorld, speakers, mapBlips, party,
    economy, hud, watch, weapons, atmosphere, stunts, quests, showroom, enterVerb,
  } = ctx;

  function step(t: Tick, m: Moved, p: Prompts, s: Simulated): void {
    const { dt, now } = t;
    const { v, simX, simZ } = m;
    const { near, preferVehicle, rideTarget, buff, giverPrompt, garagePrompt, lockupPrompt, dealerPrompt, gunPrompt, huntPrompt, birdPrompt, fishPrompt, jobPrompt, townPrompt, portalPrompt, interPrompt } = p;
    const { level, chuteOpen } = s;
    section('world-events');
    worldEvents.update(dt, player, cutscene.active);
    streetEvents.update(dt, player, { cutscene: cutscene.active, night: atmosphere?.nightFactor() ?? 0, onQuest: !!quests.getJournal().activeId });
    perkEffects.update(dt);
    ctx.cityHub?.update(dt);
    tessieWorld.update(dt, player, cutscene.active);
    section('radio');
    speakers.step(dt); // wiring: app/frame/radio.ts
    // HUD.
    section('hud');
    // Story grants, every subsystem's blips, the first quest hint, other players' dots (app/mapBlips.ts).
    const blips = mapBlips.build(now);
    // My party: members in green (leader starred) and their pings, shown even with other players' dots off.
    party.update(dt, st.onlineText !== null && st.onlineText.startsWith('Online'), cutscene.active || introTour.active);
    blips.push(...party.blips());
    const econ = economy.state();
    const distId = districtAt(simX, simZ);
    hud.set({
      heat: level,
      search: watch.search?.() ?? null,
      health: player.health,
      ammo: weapons.ammo, mag: weapons.mag, reloading: weapons.reloading,
      gun: GUNS[weapons.gun].name,
      altitude: player.airborne ? player.y : v && v.spec.flies ? v.y : null,
      speed: v ? Math.round(Math.abs(v.speed)) : null,
      chute: chuteOpen,
      biome: BIOME_NAMES[shared.biome],
      district: distId ? DISTRICT_NAMES[distId] : null,
      timeLabel: atmosphere?.timeLabel(),
      boost: v && !v.spec.flies ? (v.boost ?? 100) : null,
      buff: buff.buffLabel,
      stunts: { done: stunts.completedCount(), total: stunts.totalCount() },
      vehicle: v ? v.spec.name : null,
      cracked: stats.cracked,
      acorns: econ.acorns,
      debt: econ.debtRemaining,
      prompt: preferVehicle && near ? `${enterVerb(near)} ${near.spec.name}` : giverPrompt ?? garagePrompt ?? lockupPrompt ?? dealerPrompt ?? gunPrompt ?? huntPrompt ?? birdPrompt ?? fishPrompt ?? jobPrompt ?? townPrompt ?? portalPrompt ?? interPrompt ?? (near ? `${enterVerb(near)} ${near.spec.name}` : rideTarget ? `Ride ${rideTarget.name}'s ${rideTarget.vehicle.spec.name}` : null),
      player: { x: simX, z: simZ, yaw: v ? (showroom.home ? showroom.home.yaw : v.yaw) : player.yaw },
      blips,
      route: shared.route,
      online: st.onlineText,
    });
  }

  return { step };
}
