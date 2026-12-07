// Shops and the player's hands (epic 4 wave D, app/install/*): world sound, the Pay 'n' Glaze showroom stage and garages,
// Ammu-Gnation and the shop fronts, the gun-mod kit, the weapon wheel, emotes and social. Moved verbatim out of app.ts;
// the showroom's three `let`s are the fields of `showroom` (ctx.showroom), which the frame and other installers read.
import * as THREE from 'three';
import { play } from '../../engine/audio';
import { createWorldSound } from '../../sound';
import { createGarages } from '../../services/garages';
import { addInteractSpot } from '../../services/interactables';
import { currentInterior } from '../../interiors';
import { createSimDrive } from '../../vehicle/simdrive';
import { createAmbientGnomes } from '../../npc/ambientGnomes';
import { createVehicle, repaintVehicle, repairVehicle, setVehicleLook, syncVehicleMesh } from '../../vehicle/vehicles';
import { createGunStore } from '../../weapons/gunStore';
import { createGunModKit } from '../../weapons/gunModKit';
import { createWeaponWheel } from '../../weapons/weaponWheel';
import { createEmoteMenu } from '../../anim/emoteMenu';
import { createPlayerEmote, myEmoteTiles } from '../../anim/playerEmote';
import { createSocial } from '../../social/runtime';
import { createIdleFidget } from '../../anim/playerIdle';
import { modFitAchievements } from '../../weapons/gunAchievements';
import { getWeather } from '../../weather';
import { heightAt } from '../../terrain/terrain';
import { SOCIAL_ANIMS } from '../../anim/social';
import { SHOP_DOORS, setGunCounter, setGlazeCounter } from '../../shops/interiors';
import { openGlazeAtCounter } from '../../shops/glazeCounter';
import { buildShopFronts } from '../../shops/fronts';
import { streetLifeDefs, streetLifeVan } from '../../shops/streetLife';
import { PIT_STATION, buildPitStation, pitStationTalk } from '../../shops/pitStation';
import { quipToast } from '../../shops/quips';
import { setShopWorld, staffOf } from '../../shops/staff';
import type { ShopId } from '../../shops/types';
import { activeWorldEvents } from '../../events/api';
import { glazeAchievements } from '../../glaze/glazeAchievements';
import { createGlazeStage, type GlazeStage } from '../../glaze/glazeStage';
import type { Vehicle } from '../../types';
import { addSolids } from '../../worldBuild/solids';
import { provide, type GameCtx, type Showroom } from '../ctx';

export function installShops(ctx: GameCtx) {
  const {
    st, scene, ui, world, camera, hud, economy, chase, player, npcs, vehicles, weapons, watch, radio, atmosphere, achievements,
    refreshDriving,
  } = ctx;
  const worldSound = createWorldSound();
  const showroom: Showroom = { vehicle: null, home: null, lightsPreview: false };
  // Pay 'n' Glaze showroom stage: the shop warps the vehicle (and the player on it) to a set far off the map and back (glazeStage.ts).
  let stage: GlazeStage | null = null;
  function enterStage(v: Vehicle): void {
    if (showroom.home) return;
    stage ??= createGlazeStage(scene);
    showroom.home = { x: v.x, y: v.y, z: v.z, yaw: v.yaw };
    v.x = stage.spot.x; v.y = stage.spot.y; v.z = stage.spot.z; v.yaw = stage.spot.yaw;
    v.speed = 0;
    v.knock = undefined;
    if (v.sim) v.sim = createSimDrive(v);
    stage.setVisible(true);
    syncVehicleMesh(v, 0);
  }
  function leaveStage(v: Vehicle): void {
    if (!showroom.home) return;
    v.x = showroom.home.x; v.y = showroom.home.y; v.z = showroom.home.z; v.yaw = showroom.home.yaw;
    v.speed = 0;
    v.knock = undefined;
    showroom.home = null;
    stage?.setVisible(false);
    if (v.sim) v.sim = createSimDrive(v);
    syncVehicleMesh(v, 0);
  }
  // The shop's Lights tab can switch the beams on in daylight to show them off (window event 'gta-glaze-lights', see glazePanelLights.ts).
  window.addEventListener('gta-glaze-lights', (e) => { showroom.lightsPreview = !!(e as CustomEvent<{ on?: boolean }>).detail?.on; });
  const garages = createGarages(ui, hud, economy, {
    repaintVehicle,
    repairVehicle,
    onTuningChange: refreshDriving,
    play,
    setLook: setVehicleLook,
    showroom: (v) => {
      const prev = showroom.vehicle;
      showroom.vehicle = v;
      if (!v) showroom.lightsPreview = false;
      if (v) enterStage(v);
      else if (prev) leaveStage(prev);
      hud.setVisible(!v); // the shop shows the wallet itself; the game HUD would only clutter the showroom
      radio.setShopOpen(!!v);
      // Frame the vehicle by its real model (a long snail-coach is wider than its collision radius), never tighter than the spec.
      let frame: { x: number; y: number; z: number; radius: number } | null = null;
      if (v) {
        const bb = new THREE.Box3().setFromObject(v.object);
        const side = Math.max(bb.max.x - bb.min.x, bb.max.z - bb.min.z);
        frame = { x: v.x, y: v.y, z: v.z, radius: Math.max(v.spec.radius, side / 2) };
      }
      chase.showroom(frame);
    },
    onPurchase: (info) => {
      refreshDriving();
      glazeAchievements(info, achievements);
    },
    ownLook: (v) => (ctx.lockup.ownedUidOf(v) && v.look ? v.look : null),
    keepOwnLook: (v) => ctx.lockup.ownedUidOf(v) !== null,
  });
  // Ammu-Gnation, the gun-mod store on Turfton's east edge (gunStore.ts): its walls join the world's collision boxes.
  const gunStore = createGunStore({
    scene, ui, hud, economy, play,
    currentGun: () => weapons.gun,
    heat: () => watch.heat,
    // Opens side-on to the display gun (its barrel points +x on the stage).
    showroom: (t) => { hud.setVisible(!t); if (t) { chase.yaw = 0; chase.pitch = 0.15; } chase.showroom(t); },
    onFit: (info) => modFitAchievements(info, achievements),
  });
  addSolids(world, 'gun-store', gunStore.boxes);
  // W4-5 shops: the counter inside the Ammu-Gnation interior opens the mod sheet; the staff and the fronts read the world.
  setGunCounter(() => gunStore.openAtCounter());
  setGlazeCounter(() => openGlazeAtCounter({ vehicle: () => { const v = st.lastDrivenCar; return v && !v.spec.flies && !v.exploded && Math.hypot(v.x - SHOP_DOORS['pay-n-glaze'].door.x, v.z - SHOP_DOORS['pay-n-glaze'].door.z) < 60 ? v : null; }, open: (v) => garages.openGlaze(v, true), say: (line) => window.dispatchEvent(new CustomEvent('gta:interior-say', { detail: { name: staffOf('pay-n-glaze').name, line } })) }));
  setShopWorld(() => {
    const near = (id: ShopId): boolean => {
      const v = st.lastDrivenCar;
      if (!v || ctx.lockup.ownedUidOf(v)) return false;
      return Math.hypot(v.x - SHOP_DOORS[id].door.x, v.z - SHOP_DOORS[id].door.z) < 120;
    };
    const here = currentInterior() as ShopId | null;
    const w = getWeather().kind;
    return {
      night: atmosphere?.nightFactor() ?? 0,
      heat: watch.heat,
      stolenCarNearby: here ? near(here) : near('ammu-gnation') || near('pay-n-glaze'),
      weather: w === 'clear' || w === 'cloud' || w === 'mist' || w === 'rain' || w === 'snow' ? w : 'clear',
      events: activeWorldEvents().map((e) => e.id),
    };
  });
  const shopFronts = buildShopFronts(scene, {
    'ammu-gnation': { x: SHOP_DOORS['ammu-gnation'].exit.x, z: SHOP_DOORS['ammu-gnation'].exit.z, yaw: -Math.PI / 2, y: heightAt(190.4, -30) },
    'pay-n-glaze': { x: SHOP_DOORS['pay-n-glaze'].exit.x, z: SHOP_DOORS['pay-n-glaze'].exit.z, yaw: Math.PI / 2, y: heightAt(104.6, 150) },
  });
  // W4-5 rest: queue + loiterer townsgnomes at each shop front (the ambient spawn), the Pay 'n' Glaze delivery van parked at the kerb,
  // and the Speedway Pit Glaze station (prop booth, counter used from outside).
  const shopFrontSites = {
    'ammu-gnation': { x: SHOP_DOORS['ammu-gnation'].exit.x, z: SHOP_DOORS['ammu-gnation'].exit.z, yaw: -Math.PI / 2 },
    'pay-n-glaze': { x: SHOP_DOORS['pay-n-glaze'].exit.x, z: SHOP_DOORS['pay-n-glaze'].exit.z, yaw: Math.PI / 2 },
  };
  const shopLife = createAmbientGnomes(scene, (['ammu-gnation', 'pay-n-glaze'] as const).flatMap((id) => streetLifeDefs(id, shopFrontSites[id])));
  for (const id of ['ammu-gnation', 'pay-n-glaze'] as const) {
    const van = streetLifeVan(id, shopFrontSites[id]);
    if (!van) continue;
    const sv = createVehicle(scene, van.kind, van.x, van.z, van.yaw);
    sv.questOwned = true;
    vehicles.push(sv);
  }
  buildPitStation(scene, heightAt(PIT_STATION.site.x, PIT_STATION.site.z));
  addInteractSpot({
    x: PIT_STATION.site.x, z: PIT_STATION.site.z, prompt: `Talk to ${PIT_STATION.staff.name} (${PIT_STATION.name})`,
    run: (_p, d) => { d.hud.toast(quipToast(PIT_STATION.staff.name, pitStationTalk())); return true; },
  });
  // Gun mods anywhere (gunModKit.ts, K or the wheel's 🔧) and the weapon wheel (weaponWheel.ts, hold Q / Tab / LB, or the Guns button).
  const onFootFree = (): boolean => !player.vehicle && !player.airborne && !player.ragdolling && st.deathT <= 0 && !st.mount
    && !ctx.cutscene.active && !ctx.journal.isOpen() && !garages.isOpen() && !gunStore.isOpen() && !modKit.isOpen();
  const handPos = new THREE.Vector3();
  const modKit = createGunModKit({
    ui, hud, economy, weapons, play,
    canOpen: () => onFootFree(),
    heat: () => watch.heat,
    focus: () => { player.hand().getWorldPosition(handPos); return { x: handPos.x, y: handPos.y, z: handPos.z }; },
    showroom: (t) => { hud.setVisible(!t); chase.showroom(t); },
    onFit: (info) => modFitAchievements({ ...info, field: true }, achievements),
  });
  const weaponWheel = createWeaponWheel({ ui, weapons, hud, play, canOpen: () => onFootFree(), openModKit: (g) => modKit.open(g) });
  // Gnome animations (src/anim/): the emote menu (the 😀 button, G, gamepad D-pad down) plays any row of the table, or one of
  // the player's own @lawn/emotes ("Mine"), on the player. Different emotes count toward gta-showboat.
  const emoteSeen = new Set<string>();
  const emote = createPlayerEmote((id) => {
    ctx.onlineSync?.noteEmote(id);
    ctx.cityHub?.noteEmote(SOCIAL_ANIMS.some((a) => a.id === id && !!a.pair));
    if (emoteSeen.has(id)) return;
    emoteSeen.add(id);
    void achievements.increment('gta-showboat');
  });
  // Park benches (parks/life.ts) ask for an emote by event: 'gta:emote' with the anim id as detail.
  window.addEventListener('gta:emote', (e) => { emote.play((e as CustomEvent<string>).detail); });
  const emoteMenu = createEmoteMenu({
    ui, mine: myEmoteTiles, play: (id) => { emote.play(id); },
    canOpen: () => onFootFree() && !player.swimming && !weaponWheel.isOpen(),
  });
  // Social (social/): lock onto a townsgnome and compliment (2) or taunt (3) it, GTA-style; townsgnomes answer, remark on the
  // player in passing, and sometimes come at the player with their fists.
  const social = createSocial({
    scene, camera, ui, npcs, player,
    playEmote: (id) => { emote.playQuiet(id); },
    toast: (t, ms) => hud.toast(t, ms),
    unlock: (id) => void achievements.unlock(id),
    increment: (id, by) => void achievements.increment(id, by),
  });
  /** Left standing, the player's gnome fidgets (anim/playerIdle.ts). */
  const idleFidget = createIdleFidget();
  return provide(ctx, {
    worldSound, showroom, garages, gunStore, shopFronts, shopLife, onFootFree, modKit, weaponWheel, emote, emoteMenu, social,
    idleFidget,
  });
}
