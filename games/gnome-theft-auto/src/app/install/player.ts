// The player and the core simulation (epic 4 wave D, app/install/*): effects, the chase camera, the player's gnome,
// input, guns, pedestrians, traffic, the Hat Watch, ambulances, achievements and Turfton FM, the economy, the sky and the
// weather. Moved verbatim out of app.ts; `canLock` reads the menus installed later from the context when it runs.
import * as THREE from 'three';
import { createAchievementTracker } from '@lawn/achievements';
import { play } from '../../engine/audio';
import { playAt } from '../../sound';
import { createAtmosphere } from '../../engine/atmosphere';
import { createEconomy } from '../../save/economy';
import { isWeatherEnabled, onWeather, updateWeather } from '../../weather';
import { WEATHER_LINES, WEATHER_LOOK, weatherOvercast } from '../../weather/config';
import { createWeatherView } from '../../weather/render';
import { initWeatherOptions } from '../../weather/options';
import { createWeatherAchievements } from '../../weather/achievements';
import { createChaseCamera } from '../../engine/camera';
import { GUN_ORDER, WORLD_HALF } from '../../config';
import { createFx } from '../../engine/fx';
import { currentInterior } from '../../interiors';
import { createRadio } from '../../radio/player';
import { createInput } from '../../engine/input';
import { createSimDrive, simActive } from '../../vehicle/simdrive';
import { createNpcs } from '../../npc/npcs';
import { createPlayer } from '../../player';
import { createAmbulances } from '../../police/ambulance';
import { createWatch } from '../../police/police';
import { createTraffic } from '../../traffic/traffic';
import type { Vehicle } from '../../types';
import { createWeapons } from '../../weapons/weapons';
import { createAimHud } from '../../weapons/aimHud';
import { fittedLoadout, onGunModsChange } from '../../weapons/gunModStore';
import { setGnomletClock } from '../../gnomlet/gnomlet';
import { provide, type GameCtx } from '../ctx';

export function installPlayer(ctx: GameCtx) {
  const { scene, world, ui, canvas, camera, hud, myLook, quality } = ctx;
  const fx = createFx(scene);
  const chase = createChaseCamera(camera);
  const player = createPlayer(scene, myLook);
  player.respawn(world.spawn.x, world.spawn.z, world.spawn.yaw);
  chase.yaw = world.spawn.yaw;
  // After the player: createInput renders the touch buttons at once, and its hop hook reads player.vehicle.
  const input = createInput(canvas, ui, {
    handbrake: simActive,
    hop: () => player.vehicle?.kind === 'lowrider',
    canLock: () => !ctx.cutscene.active && !ctx.introTour.active && !ctx.journal.isOpen() && !ctx.garages.isOpen() && !ctx.gunStore.isOpen() && !ctx.modKit.isOpen() && !ctx.hunting.isOpen() && !ctx.birding.isOpen() && !ctx.fishing.isOpen() && !ctx.outskirts.isOpen() && !ctx.lockup.isOpen() && !ctx.phone.isOpen() && !ctx.craft.shop.isOpen() && !ctx.econOpen(),
  });
  const weapons = createWeapons(scene, fx);
  weapons.attachTo(player.hand());
  // Ammu-Gnation: every gun is free; the mods the player fitted are saved per gun (gunModStore.ts).
  for (const k of GUN_ORDER) weapons.setLoadout(k, fittedLoadout(k));
  onGunModsChange((k) => weapons.setLoadout(k, fittedLoadout(k)));
  const aimHud = createAimHud(ui);
  // While a cutscene plays (body.gta-in-scene, set by the cutscene's setUiVisible) the crosshair and the corner buttons
  // that live outside the HUD stay off the letterboxed frame.
  {
    const css = document.createElement('style');
    css.textContent = 'body.gta-in-scene #gta-aim,'
      + 'body.gta-in-scene #gta-options,body.gta-in-scene #gta-radio,body.gta-in-scene #gta-radio-banger{display:none!important}';
    document.head.appendChild(css);
  }
  const npcs = createNpcs(scene, world, fx);
  const vehicles: Vehicle[] = [];
  // Ambient driver barks are street noise: not heard inside an interior (FX02, G1#13). Quest comms use their own path.
  const traffic = createTraffic(scene, world, (t) => { if (!currentInterior()) hud.toast(t, 3500); });
  /** The camera on the ground plane, for traffic: new cars only appear where it cannot see them. */
  const trafficView = { x: 0, z: 0, dirX: 0, dirZ: 0 };
  const trafficLook = new THREE.Vector3();
  function viewForTraffic(): typeof trafficView {
    camera.getWorldDirection(trafficLook);
    const l = Math.hypot(trafficLook.x, trafficLook.z);
    trafficView.x = camera.position.x;
    trafficView.z = camera.position.z;
    trafficView.dirX = l > 1e-4 ? trafficLook.x / l : 0;
    trafficView.dirZ = l > 1e-4 ? trafficLook.z / l : 0;
    return trafficView;
  }
  const watch = createWatch(
    scene,
    world,
    fx,
    vehicles,
    (t) => hud.toast(t, 4500),
    (x, z) => playAt('gun-hoa', { x, z }),
  );
  const ambulances = createAmbulances(scene, world, fx);
  const tracker = createAchievementTracker({ ui });
  // Turfton FM: news about what the player does goes out on the air (EVENT_BULLETINS in radio/content.ts). Each one repeats at most every 2 minutes.
  const lastNews = new Map<string, number>();
  const reportNews = (id: string): void => {
    const now = performance.now();
    if (now - (lastNews.get(id) ?? -Infinity) < 120_000) return;
    lastNews.set(id, now);
    radio.news(id);
  };
  const achievements = {
    unlock(id: string) { reportNews(id); return tracker.unlock(id); },
    increment(id: string, by?: number) { reportNews(id); return tracker.increment(id, by); },
  };
  const radio = createRadio(ui, {
    onFullDial: () => void tracker.unlock('gta-drive-time'),
    onEventBulletin: () => void tracker.unlock('gta-on-air'),
  });
  const economy = createEconomy();
  const atmosphere = world.sun && world.hemi ? createAtmosphere(scene, world.sun, world.hemi) : null;
  // The Gnomlet's clock shows game time, not the device's (G9#27).
  setGnomletClock(() => atmosphere?.displayPhase() ?? null);
  // ?time=noon|golden|night: start in that part of the day (demos and scripted checks).
  {
    const t = new URLSearchParams(location.search).get('time');
    if (atmosphere && (t === 'noon' || t === 'golden' || t === 'night')) atmosphere.setMode(t);
  }
  // Weather (src/weather/, E06): scheduled by wall-clock and region (the same for everyone online), drawn round the camera,
  // dims the sky through the atmosphere. Options > Weather (or ?weather=off) hides it; ?weather=rain|snow|... forces a kind.
  initWeatherOptions(location.search);
  const weatherView = createWeatherView(scene);
  const weatherAch = createWeatherAchievements(achievements);
  /** When each kind's toast last showed (performance.now ms): at most one per kind every few minutes. */
  const weatherToldAt = new Map<string, number>();
  onWeather((w) => {
    if (!isWeatherEnabled() || (w.kind === 'clear' && !weatherToldAt.size)) return;
    const now = performance.now();
    if (now - (weatherToldAt.get(w.kind) ?? -Infinity) < 240_000) return;
    weatherToldAt.set(w.kind, now);
    const lines = WEATHER_LINES[w.kind];
    hud.toast(lines[Math.floor(Math.random() * lines.length)], 3500);
  });
  /**
   * One weather frame round (x, z): fade toward the schedule, dim the sky, draw the drops. Hidden while weather is off or
   * the camera is off the map (interiors at x >= 5000, cutscene rooms at 3000).
   */
  function weatherFrame(dt: number, x: number, z: number, exposed: boolean): void {
    const w = updateWeather(dt, x, z);
    const on = isWeatherEnabled();
    const look = WEATHER_LOOK[w.kind];
    const onMap = Math.abs(camera.position.x) < WORLD_HALF + 200 && Math.abs(camera.position.z) < WORLD_HALF + 200;
    atmosphere?.setWeatherLook(on && onMap ? weatherOvercast(w.kind, w.intensity) : 0, on && onMap ? look.mist * w.intensity : 0, on && onMap ? w.kind : 'clear', w.intensity);
    weatherView.update(dt, camera, w, { night: atmosphere?.nightFactor() ?? 0, tier: quality.tier, visible: on && onMap });
    weatherAch.update({ dt, weather: w, enabled: on, exposed: exposed && onMap });
  }
  // Options > Cheats > Driving realism. Picking a mode rebuilds the chassis of the vehicle being driven, keeping its place, heading and speed.
  function refreshDriving(): void {
    const pv = player.vehicle;
    if (pv && !pv.spec.flies && !pv.spec.boat) pv.sim = simActive() ? createSimDrive(pv) : undefined;
    input.refresh();
  }
  return provide(ctx, {
    fx, chase, player, input, weapons, aimHud, npcs, vehicles, traffic, viewForTraffic, watch, ambulances, tracker,
    reportNews, achievements, radio, economy, atmosphere, weatherFrame, refreshDriving,
  });
}
