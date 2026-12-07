// Start (epic 4 wave D, app/install/*): the options menu, the demo start flags that place the player (?gunfit, ?mount,
// ?pileup, ?mountdemo, ?eurokit, ?herd), the saved position, the dev starts (app/devStarts.ts), the intro tour, and the
// late cull registration. Moved verbatim out of app.ts; runs after the frame loop is set up and before the shader warm-up.
import { createGnomeModel } from '@lawn/gnome';
import { mountSteamConnect } from '@lawn/gamepad';
import { defaultLoadout, normalizeLoadout, type Loadout } from '@lawn/glaze';
import { DEFAULT_LOOK, MOWER_TINTS, WORLD_HALF } from '../../config';
import { clearHandsUp } from '../../npc/gnomes';
import { currentInterior } from '../../interiors';
import { createOptions } from '../../engine/options';
import { setTune } from '../../vehicle/simdrive';
import { mountKindOf } from '../../vehicle/mount';
import { createVehicle, setVehicleLook, syncVehicleMesh } from '../../vehicle/vehicles';
import { decodeGunWire, loadoutIds } from '../../weapons/gunMods';
import { buyMods, fitLoadout } from '../../weapons/gunModStore';
import { buildEuroShowcase } from '../../eurokit/showcase';
import * as terrain from '../../terrain/terrain';
import { heightAt } from '../../terrain/terrain';
import { gapHoursSince } from '../../setup/prelude';
import { readPosition, validatePosition, writePosition, type SavedPosition } from '../../save/positionSave';
import { interiorById } from '../../interiors/registry';
import { registerLate } from '../../engine/cull';
import type { Vehicle, VehicleKind } from '../../types';
import { runDevStarts } from '../devStarts';
import type { GameCtx } from '../ctx';

export function installStart(ctx: GameCtx): void {
  const {
    st, scene, camera, ui, world, hud, player, chase, interiors, winter, golf, court, skate, decor, gunStore, tessieWorld,
    cutscene, briefing, setupPlaceAt, weapons, vehicles, npcs, economy, garages, atmosphere, introTour, refreshDriving, lateFrom,
  } = ctx;
  // The Steam Controller button lives in the settings menu, under Controls (it only shows when a Steam Controller is in use).
  const optionsSlot = createOptions(
    ui,
    (t) => {
      setTune(t.id);
      refreshDriving();
      hud.toast(`Driving realism: ${t.name}`);
    },
    (mode) => {
      atmosphere?.setMode(mode);
      hud.toast(`Time of day: ${mode}`);
    },
  );
  mountSteamConnect(optionsSlot, { inline: true });

  // ?mount (or ?mount=push-bike|zero-turn|combine): start already driving that parked vehicle, a ride-on by default, at the south end of the x = 0 road (for demos and scripted checks).
  // ?mountat=x,z[,yaw] (with ?mount): the same, at that spot instead (a boat on the river, say), creating the vehicle there if none is parked.
  // ?herd: stand a crowd of townsgnomes ahead of the player (on the road ahead of the mower with ?mount), for the ragdoll demo.
  // ?glaze=<json> (with ?mount): a URL-encoded Loadout patch applied to the mounted vehicle once at start, e.g. ?glaze=%7B%22spoiler%22%3A%22picket%22%7D (Pay 'n' Glaze demos). Bad JSON is ignored.
  // ?shop (with ?mount): open the Pay 'n' Glaze shop on the mounted vehicle right after start (for the demo recording).
  const startParams = new URLSearchParams(location.search);
  // Demos (Ammu-Gnation): ?gunfit=<encodeGunWire code> owns, fits and holds that modded gun; ?gunshop stands the gnome at the
  // counter and opens the shop (?aimhold: app/frame/loop.ts).
  {
    const fit = decodeGunWire(startParams.get('gunfit') ?? '');
    if (fit) {
      buyMods(fit.gun, loadoutIds(fit.loadout));
      fitLoadout(fit.gun, fit.loadout);
      weapons.selectGun(fit.gun);
    }
  }
  if (startParams.has('mount')) {
    const asked = startParams.get('mount') || 'ride-on';
    const kind = mountKindOf(asked);
    if (kind !== asked) console.warn(`[gta] ?mount=${asked} is not a vehicle kind; using ride-on`);
    const at = startParams.get('mountat')?.split(',').map(Number).filter(Number.isFinite);
    const spot = at && at.length >= 2 ? { x: at[0], z: at[1], yaw: at[2] ?? 0 } : null;
    let m: Vehicle | undefined = spot
      ? vehicles.find((x) => x.kind === kind && x.driver === 'none')
      : vehicles.find((x) => x.kind === kind) ?? vehicles.find((x) => x.kind === 'ride-on');
    if (spot && !m) {
      m = createVehicle(scene, kind, spot.x, spot.z, spot.yaw);
      vehicles.push(m);
    }
    if (spot && m) {
      m.x = spot.x; m.z = spot.z; m.yaw = spot.yaw;
      syncVehicleMesh(m, 0);
    } else if (m) {
      m.x = 0; m.z = startParams.has('herd') ? -100 : -115; m.yaw = 0;
    }
    if (m) {
      player.respawn(m.x + 2, m.z, m.yaw);
      // Debug start: seated at once, no sequence.
      m.driver = 'player';
      ctx.entry.takeWheel(m);
      chase.yaw = m.yaw;
      const glazeParam = startParams.get('glaze');
      if (glazeParam && m.rig) {
        try {
          const patch = JSON.parse(glazeParam) as Partial<Loadout>;
          setVehicleLook(m, normalizeLoadout({ ...defaultLoadout(m.tint), ...patch }));
          refreshDriving(); // the chassis was built before the look: rebuild it so the ride height reaches the sim
        } catch {
          // Not JSON: the mower keeps its look.
        }
      }
      // ?acorns=<n> (with ?mount): the wallet starts with n more Acorns, so a demo can buy things.
      const gift = Number(startParams.get('acorns'));
      if (Number.isFinite(gift) && gift > 0) economy.earn(gift, 'demo');
      if (startParams.has('shop')) garages.openGlaze(m);
    }
  }
  // ?pileup (with ?mount): park a push-bike, a ride-on and a zero-turn in a loose group on the road ahead, to shove around (bump demo).
  if (startParams.has('pileup')) {
    const spots: [VehicleKind, number, number][] = [['push-bike', 0.6, -78], ['ride-on', 3.2, -66], ['push-bike', -2.2, -62], ['zero-turn', 0.8, -50]];
    const used = new Set<Vehicle>();
    for (const [kind, x, z] of spots) {
      const pv = vehicles.find((q) => q.kind === kind && q.driver === 'none' && !used.has(q));
      if (!pv) continue;
      used.add(pv);
      pv.x = x; pv.z = z; pv.yaw = (x * 7 + z) % 3;
      syncVehicleMesh(pv, 0);
    }
  }
  // ?mountdemo[=ride-on|van|yank] (demo stage, docs/demos.md): the player stands on open ground facing a parked mower
  // (ride-on, the default), a van with doors (van), or a mower whose driver is yanked out (yank).
  const mountDemo = startParams.get('mountdemo');
  if (mountDemo !== null) {
    player.respawn(0, -2.2, 0);
    if (mountDemo === 'yank') {
      const zt = createVehicle(scene, 'zero-turn', 0, 0, 0, MOWER_TINTS[2]);
      vehicles.push(zt);
      // A police driver: the police only drive their cars during a pursuit, so this one waits where it was put.
      zt.driver = 'police';
      zt.rider = createGnomeModel(DEFAULT_LOOK);
      zt.riderLook = DEFAULT_LOOK;
      zt.object.add(zt.rider.object);
    } else {
      vehicles.push(createVehicle(scene, mountDemo === 'van' ? 'hoa-van' : 'ride-on', 0, 0, 0, MOWER_TINTS[1]));
    }
  }
  // ?eurokit (E29 lab, eurokit/showcase.ts): one packed European street, its furniture, a back garden and the five European
  // rides parked, built on clear ground near the start, with the player standing at the end of the street.
  if (startParams.has('eurokit')) {
    const show = buildEuroShowcase({ scene, boxes: world.boxes, heightAt, near: { x: player.x, z: player.z } });
    for (const p of show.parked) vehicles.push(createVehicle(scene, p.kind, p.x, p.z, p.yaw));
    player.respawn(show.stand.x, show.stand.z, show.stand.yaw);
    chase.yaw = show.stand.yaw;
  }
  if (startParams.has('herd')) {
    // A crowd across the road ahead of the player (the camera's heading, or the mower's with ?mount).
    const s = Math.sin(chase.yaw), c = Math.cos(chase.yaw);
    for (let i = 0; i < 15; i++) {
      const fwd = 14 + Math.floor(i / 5) * 5, side = (i % 5) * 1.5 - 3 + (Math.floor(i / 5) % 2) * 0.7;
      const g = npcs.spawnFleeing(player.x + s * fwd + c * side, player.z + c * fwd - s * side, player.x, player.z, null);
      g.state = 'idle';
      g.fleeTime = 0;
      g.calm = true;
      clearHandsUp(g.model);
    }
  }

  // Where the gnome last stood (positionSave.ts): restored on foot, except on a dev start, a room join, or the first start
  // (the intro tour runs at the spawn). Saved every 5 s and when the page is left.
  {
    const devStart = ['mount', 'mountat', 'at', 'interior', 'gunshop', 'cutscene', 'briefing', 'herd', 'pileup', 'mountdemo', 'room', 'gunfit', 'cutscenecheck']
      .some((k) => startParams.has(k));
    let introSeen = false;
    try { const v = localStorage.getItem('gta-intro-seen-v1'); introSeen = v === '1' || v === '2'; } catch { introSeen = false; }
    // Read once, before the first writePosition below overwrites `t`: the gap since the last play (null: fresh save or dev start).
    const prior = readPosition();
    st.setupGapHours = !devStart && introSeen ? gapHoursSince(prior?.t) : null;
    const saved = !devStart && introSeen ? validatePosition(prior, {
      half: WORLD_HALF,
      isWater: (x, z) => !!terrain.waterAt(x, z),
      interiorExists: (id) => !!interiorById(id),
    }) : null;
    if (saved) {
      player.respawn(saved.x, saved.z, saved.yaw);
      chase.yaw = saved.yaw;
      if (saved.interior) setTimeout(() => interiors.enter(saved.interior!), 800);
    }
    let lastSaved: { x: number; z: number } | null = null;
    const savePosition = (): void => {
      if (cutscene.active || introTour.active || st.deathT > 0) return;
      let spot: Omit<SavedPosition, 'v' | 't'>;
      const inside = currentInterior();
      const pl = inside ? interiorById(inside) : undefined;
      if (inside && pl) spot = { x: pl.def.door.x, z: pl.def.door.z, yaw: pl.def.door.yaw, interior: inside };
      else if (inside) return;
      else if (player.vehicle) spot = { x: player.vehicle.x, z: player.vehicle.z, yaw: player.vehicle.yaw };
      else spot = { x: player.x, z: player.z, yaw: player.yaw };
      if (lastSaved && Math.hypot(spot.x - lastSaved.x, spot.z - lastSaved.z) <= 1) return;
      lastSaved = { x: spot.x, z: spot.z };
      writePosition(spot);
    };
    setInterval(savePosition, 5000);
    window.addEventListener('pagehide', savePosition);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') savePosition(); });
  }
  // Dev and demo start flags (app/devStarts.ts).
  runDevStarts({ startParams, scene, camera, ui, world, hud, player, chase, interiors, winter, golf, court, skate, decor, gunStore, tessieWorld, cutscene, briefing, setupPlaceAt });

  introTour.startIfFirstTime(startParams);
  if (!introTour.active) hud.toast('Welcome to Turfton. Mowers are for borrowing.', 4000);
  // Props and characters the modules above added (quest givers, wandering gnomes, interactables, easter eggs...): culled
  // as moving objects, with their small parts dropped at range (cull.ts registerLate). Vehicles and pedestrians are kept
  // current by syncCullSet; the player is never culled.
  if (startParams.get('cull') !== '0') {
    registerLate(scene, lateFrom, new Set([player.model.object, ...vehicles.map((veh) => veh.object), ...npcs.list.map((n) => n.model.object)]));
  }
}
