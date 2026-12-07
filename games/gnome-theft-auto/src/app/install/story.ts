// The story and the town's services (epic 4 wave D, app/install/*): cutscenes, comms briefings, the scene-setup prelude,
// quests, street racing, world and street events, perks, the Tessie world, the journal, the taxi, the intro tour and
// the guide walk, and the chute and crash hooks. Moved verbatim out of app.ts; the home runtime, the online sync, the
// city hub and the lock-up (installed later) are read from the context when the closures run.
import { play } from '../../engine/audio';
import { forceWeather, forcedWeather } from '../../weather';
import { TIME_LAPSE } from '../../engine/atmosphere';
import { BIOME_NAMES, TAXI, TESSIE } from '../../config';
import { DISTRICT_NAMES, districtAt } from '../../worldBuild/districts';
import { regionCardText } from '../../hud';
import { createIntroTour } from '../../services/introTour';
import { createCutscene } from '../../quests/cutscene';
import { createQuestJournal } from '../../quests/journal';
import { setRadioVoiceBusy } from '../../radio/radioVoice';
import { createQuests, SAVE_KEY as QUEST_SAVE_KEY } from '../../quests/quests';
import { createTaxi } from '../../services/taxi';
import { setChuteHook } from '../../player';
import { createBriefing } from '../../briefing/briefing';
import { briefingLines, commsFor } from '../../quests/comms';
import { rewardChip } from '../../quests/story/rewards';
import { isBeforeTheEvenCut } from '../../quests/questSave';
import { createStreetRacing } from '../../streetRace';
import { createRacingStore } from '../../streetRace/save';
import { registerRaceClubApp } from '../../streetRace/raceApp';
import { raceActive } from '../../raceTrack/state';
import { RACE_IDS } from '../../quests/races';
import { createVehicle, setDamageHook } from '../../vehicle/vehicles';
import { createWorldEvents } from '../../services/worldEvents';
import { createEventDirector } from '../../events/director';
import { bindWorldEvents } from '../../events/api';
import { createPerkEffects } from '../../save/perkEffects';
import { createTessieWorld } from '../../services/tessie';
import { findSafeSpot } from '../../lockup/safeSpot';
import { LOCKUP } from '../../lockup/config';
import { ensureRideNear } from '../../quests/ensureRide';
import { createSetupGate } from '../../setup/prelude';
import { getSceneSetup } from '../../setup/option';
import { currentInputSource } from '../../ui/inputSource';
import { createGuideWalk } from '../../guide/guideWalk';
import { shouldAutoStart } from '../../guide/flow';
import type { Vehicle } from '../../types';
import { GUIDE_SEEN_KEY } from './boot';
import { provide, type GameCtx } from '../ctx';

export function installStory(ctx: GameCtx) {
  const {
    st, scene, ui, world, hud, input, player, chase, weapons, vehicles, npcs, watch, traffic, fx, economy, atmosphere,
    achievements, radio, reportNews, refreshDriving, myLook, stageSets, garages, showroom, guideDeps,
  } = ctx;
  // Quests: data in quests/defs.ts; the cutscene plays when the player enters a giver's building.
  /** The forced weather before a scene pinned its own (undefined: no scene is pinning). */
  let sceneWeatherSaved: ReturnType<typeof forcedWeather> | undefined;
  const cutscene = createCutscene(scene, ui, {
    setUiVisible(v) { hud.setVisible(v); input.setVisible(v); document.body.classList.toggle('gta-in-scene', !v); },
    setPlayerVisible(v) { player.model.object.visible = v; weapons.setVisible(v); },
    playerVehicle: () => player.vehicle,
    adoptVehicle(v) { vehicles.push(v); },
    playerLook: () => myLook,
    resetVehicle: () => refreshDriving(),
    placePlayer(x, z, yaw) {
      if (!player.vehicle) { player.respawn(x, z, yaw); chase.yaw = yaw; }
    },
    // A scene's `sky` (L11): the drawn sky time-lapses forward to that hour while the scene's first shot holds (the
    // director waits the returned seconds), then holds it; at the end it scrubs back to world time. World time never moves.
    setSky(mode) {
      if (!atmosphere) return 0;
      if (mode) return atmosphere.timeLapseTo(mode, TIME_LAPSE.inSeconds).seconds;
      atmosphere.releaseLapse(TIME_LAPSE.outSeconds);
      return 0;
    },
    // GR6 (FX05): a world scene pins its weather (clear unless it asks for rain); the forced weather from before (a
    // ?weather= override, the trainer) comes back after it, else the schedule fades back in.
    setWeather(kind) {
      if (kind) {
        if (sceneWeatherSaved === undefined) sceneWeatherSaved = forcedWeather();
        forceWeather(kind, 0.8, true);
      } else if (sceneWeatherSaved !== undefined) {
        forceWeather(sceneWeatherSaved?.kind ?? null, sceneWeatherSaved?.intensity ?? 1);
        sceneWeatherSaved = undefined;
      }
    },
    night: () => atmosphere?.nightFactor() ?? 0,
    // GR3 (FX05): a playing scene shows the quest-scoped stage sets it needs (stageSets.ts).
    onScene: (script) => stageSets.scene(script?.id ?? null),
  });
  // ?race=1..4 (demos, scripted checks): that Fizz Cup race is the active quest from the start (written into this browser's quest save).
  {
    const raceId = RACE_IDS[Number(new URLSearchParams(location.search).get('race')) - 1];
    if (raceId) {
      try {
        const saves = JSON.parse(localStorage.getItem(QUEST_SAVE_KEY) ?? '{}') as Record<string, { state: string }>;
        for (const id of Object.keys(saves)) if (saves[id].state === 'active') delete saves[id];
        saves[raceId] = { state: 'active', step: 0, cracked: [] } as never;
        localStorage.setItem(QUEST_SAVE_KEY, JSON.stringify(saves));
      } catch { /* storage blocked: no race */ }
    }
  }
  const briefing = createBriefing(ui, { onActiveChange: (on) => radio.setCallDuck(on) });
  // Radio hosts share the voice engine with dialogue: they keep quiet while a scene or a comms line is talking.
  setRadioVoiceBusy(() => cutscene.active || introTour.active || briefing.active);
  /** E10: the home runtime (installed after the interiors); the move-in quest signs the flat's loan through it. */
  const setupPlaceAt = (x: number, z: number): string => { const d = districtAt(x, z); return regionCardText(BIOME_NAMES[world.biomeAt(x, z)], d ? DISTRICT_NAMES[d] : null); };
  const setupGate = createSetupGate({
    gapHours: () => st.setupGapHours,
    optionOn: getSceneSetup,
    finishedQuestThisSession: () => st.questFinishedThisSession,
    placeAt: setupPlaceAt,
  });
  const quests = createQuests({
    scene, world, npcs, hud, cutscene, setupGate,
    onQuestFinished: () => { st.questFinishedThisSession = true; },
    placePlayer(x, z, yaw) {
      player.respawn(x, z, yaw);
      chase.yaw = yaw;
      weapons.setVisible(true);
    },
    unlock(id) { void achievements.unlock(id); },
    play(sfx) { play(sfx); },
    // A quest objective's disguise (its `wear`) goes on the player's own gnome while the objective is active.
    wear(wear) { player.setDisguise?.(wear); },
    player,
    vehicles,
    watch,
    traffic,
    fx,
    economy,
    onRadioBulletin: (id) => reportNews(id),
    // E03 L09: bring the player's own vehicle (Sling-Lift, free) or park a loaner when a quest starts on foot.
    ensureRideNear: (x, z, q) => {
      ensureRideNear(x, z, q, {
        player, vehicles, lockup: ctx.lockup,
        toast: (t) => hud.toast(t, 4500),
        spawnLoaner(px, pz) {
          const D = LOCKUP.delivery;
          const s = findSafeSpot(px, pz, ctx.lockupProbe, { radius: D.clearRadius, minDist: D.minDist, maxDist: D.maxDist, maxSlope: D.maxSlope, maxWater: D.maxWater });
          if (!s) return null;
          const v = createVehicle(scene, 'ride-on', s.x, s.z, s.yaw);
          vehicles.push(v);
          return v;
        },
      });
    },
    atmosphere: atmosphere ?? undefined,
    tessieNow: new URLSearchParams(location.search).get(TESSIE.devParam) === 'now',
    onSideUnlock(q, g) {
      hud.banner('NEW SIDE QUEST', 3200);
      hud.toast(`New side quest: {{${q.title}}} from ${g?.name ?? q.giver}. Look for the "?" on the map, or open the Quest Journal ({journal}).`, 8000);
      play('whistle');
    },
    // Mission comms (quests/comms.ts): the talking-head briefing at a quest's start and a call as each objective begins.
    onObjectiveStart(q, step) {
      ctx.homeRuntime?.onQuestStep(q.id, step);
      const c = commsFor(q.id, step);
      // GR5 / D7 (FX21): the briefing card shows the reward chip, and the Before the Even Cut frame on a veteran's act IV.
      if (c) briefing.show(briefingLines(c), {
        mode: c.mode, title: q.title, reward: step === 0 ? rewardChip(q).text : undefined,
        kicker: step === 0 && isBeforeTheEvenCut(q.id, quests.getJournal().saves) ? 'Before the Even Cut' : undefined,
      });
    },
    onTessieUnlock() { void achievements.unlock(TESSIE.achievements.rumour); hud.banner('BREAKING NEWS', 3500); hud.toast('Turfton FM: something big in Loch Moss. Driftwood is waiting for you on the loch shore.', 9000); play('whistle'); },
  });
  stageSets.bind(() => { const j = quests.getJournal(); return { activeId: j.activeId, saves: j.saves }; });
  // E26 street racing (streetRace/): the meets, the bookies, race modes (pickup, time trial, online) and the Race Club app.
  const racingStore = createRacingStore();
  const streetRacing = createStreetRacing(scene, world, {
    toast: (t, ms) => hud.toast(t, ms ?? 3500),
    unlock: (id) => void achievements.unlock(id),
    increment: (id, by) => void achievements.increment(id, by),
    ui,
    session: {
      quest: {
        scene, world, npcs, hud, cutscene,
        placePlayer(x, z, yaw) { player.respawn(x, z, yaw); chase.yaw = yaw; weapons.setVisible(true); },
        unlock(id) { void achievements.unlock(id); },
        play(sfx) { play(sfx); },
        player, vehicles, watch, traffic, fx, economy,
        atmosphere: atmosphere ?? undefined,
      },
      seat: (v) => { ctx.entry.takeWheel(v); },
      store: racingStore,
      questBusy: () => quests.getJournal().activeId !== null || cutscene.active || (raceActive() && !streetRacing.session.active()),
      increment: (id, by) => void achievements.increment(id, by),
    },
  });
  registerRaceClubApp({
    session: streetRacing.session,
    store: racingStore,
    net: () => ctx.onlineSync?.race ?? null,
    drivingKind: () => (player.vehicle && player.vehicle.driver === 'player' && !player.vehicle.spec.flies && !player.vehicle.spec.boat ? player.vehicle.kind : null),
    toast: (t) => hud.toast(t, 4000),
  });
  const worldEvents = createWorldEvents({ scene, world, hud, vehicles, economy, play });
  // Street events (events/): small scenes that unfold around the player. Side-quest perks (perks.ts, perkEffects.ts).
  const streetEvents = createEventDirector({
    scene, world, hud, vehicles, npcs, watch, fx, economy, play,
    onEnd(def, status) {
      if (status !== 'done') return;
      void achievements.increment('gta-good-neighbour');
      ctx.cityHub?.noteStreetEvent();
      if (def.category === 'crime' || def.category === 'police') void achievements.increment('gta-have-a-go');
    },
  });
  bindWorldEvents(worldEvents, streetEvents);
  const perkEffects = createPerkEffects({ economy, watch, player, hud, play, unlock: (id) => void achievements.unlock(id) });
  // The Tessie side quest's open world (tessie.ts): Driftwood at the loch once unlocked, Tessie surfacing after the quest.
  const tessieWorld = createTessieWorld({
    scene, world, hud, vehicles, play, report: reportNews,
    unlocked: () => quests.getJournal().saves[TESSIE.unlockKey]?.state === 'done',
    questDone: () => quests.getJournal().saves[TESSIE.questId]?.state === 'done',
    questActive: () => quests.getJournal().activeId === TESSIE.questId,
  });
  const journal = createQuestJournal(ui, quests, hud);
  // The Turfton Taxi (taxi.ts): 🚕 button, Y key or D-pad left; it drives up, the gnome gets in (mount.ts), and it takes
  // them back to the Central Bus Stop. Not while wanted, on a contract, driving, swimming, falling or cracked.
  const taxi = createTaxi({
    scene, ui, world, vehicles, hud, economy, play,
    player: () => ({ x: player.x, y: player.y, z: player.z }),
    blocked() {
      if (cutscene.active || introTour.active || garages.isOpen() || showroom.home) return 'Not now.';
      if (st.deathT > 0) return 'You are in no state to hail a cab.';
      if (Math.floor(watch.heat) >= 1) return `${TAXI.driver} won't pull up for a gnome with the Hat Watch on its tail. Lose them first.`;
      if (quests.getJournal().activeId) return `${TAXI.driver} doesn't take fares mid-job. Finish or abandon your contract ({journal}) first.`;
      if (player.airborne) return 'Land first, then call a taxi.';
      if (player.swimming) return 'Get out of the water first.';
      if (player.vehicle && player.vehicle !== taxi.vehicle()) return 'Step out of your ride to hail a taxi.';
      return null;
    },
    onDropOff() { void achievements.increment(TAXI.achievement); },
  });
  /** The verb for getting into a nearby vehicle: the waiting taxi is boarded, an NPC's mower stolen, anything else driven. */
  const enterVerb = (n: Vehicle): string => (n === taxi.boardable() ? 'Board' : n.driver === 'npc' ? 'Steal' : 'Drive');
  const introTour = createIntroTour(ui, {
    setUiVisible(vis) { hud.setVisible(vis); input.setVisible(vis); },
    onDone() {
      chase.yaw = player.yaw;
      hud.toast('Welcome to Turfton. Mowers are for borrowing.', 4000);
      let raw: string | null = null;
      try { raw = localStorage.getItem(GUIDE_SEEN_KEY); } catch { raw = null; }
      if (shouldAutoStart(raw)) guideWalk.start(currentInputSource());
    },
  });
  const guideWalk = createGuideWalk(ui, guideDeps);
  setChuteHook(() => play('chute'));

  // Crashes dent and wreck mowers (the model swaps through the prefab's damage stages); say so when it is the player's.
  setDamageHook((v, level, name) => {
    if (v === player.vehicle) {
      hud.toast(`${v.spec.name}: ${name}!`);
      play(level > 1 ? 'alarm' : 'bump');
      chase.shake?.(level > 1 ? 0.35 : 0.16);
    }
  });
  return provide(ctx, {
    cutscene, briefing, setupPlaceAt, quests, streetRacing, worldEvents, streetEvents, perkEffects, tessieWorld, journal, taxi,
    enterVerb, introTour, guideWalk,
  });
}
