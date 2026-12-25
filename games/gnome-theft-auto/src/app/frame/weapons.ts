// The weapons step of the frame (moved verbatim out of app.ts frameBody, epic 4 wave D; GameCtx in app/ctx.ts): the gun
// pose, holstering for activities, emotes and the idle fidget (they own the arms), the muzzle, reload, aim down sights,
// firing (bullets go through app/rules/bullets.ts hitTest), shell casings, social reactions and burning wrecks.
// appWiring.test.ts reads this file's `.update(` calls in place of the frame's `// wiring:` line.
import * as THREE from 'three';
import { play } from '../../engine/audio';
import { activityHidesGun, setActivityOn, setInteriorSource } from '../../engine/activityMode';
import { currentInterior } from '../../interiors';
import { setAnimWorld } from '../../anim/persona';
import { playGunShot } from '../../weapons/gunSounds';
import { aimZoom, stepAim } from '../../weapons/gunMods';
import { shotAchievements } from '../../weapons/gunAchievements';
import type { createAimHud } from '../../weapons/aimHud';
import type { createGunModKit } from '../../weapons/gunModKit';
import type { createCasings } from '../../weapons/casings';
import type { createIdleFidget } from '../../anim/playerIdle';
import type { InputState, Vehicle } from '../../types';
import type { GameCtx } from '../ctx';
import type { Bullets } from '../rules/bullets';

/** What the weapons step needs that app.ts keeps (built before GameCtx, or frame-local). */
export interface WeaponsFrameDeps {
  aim: THREE.Vector3;
  muzzle: THREE.Vector3;
  aimHud: ReturnType<typeof createAimHud>;
  modKit: ReturnType<typeof createGunModKit>;
  casings: ReturnType<typeof createCasings>;
  idleFidget: ReturnType<typeof createIdleFidget>;
  onFootFree(): boolean;
  /** ?aimhold (demos): keep aiming down sights. */
  aimHold(): boolean;
  hitTest: Bullets['hitTest'];
  blowUp: Bullets['blowUp'];
}

const CARTRIDGE_GUNS = ['pistol', 'smg', 'shotgun', 'rifle'];

export type WeaponsFrame = ReturnType<typeof createWeaponsFrame>;

export function createWeaponsFrame(ctx: GameCtx, deps: WeaponsFrameDeps) {
  const {
    st, world, player, chase, input, weapons, emote, fishing, atmosphere, garages, gunStore, camera, npcs, vehicles, traffic,
    watch, hud, achievements, social, introTour, emoteMenu, fx,
  } = ctx;
  const { aim, muzzle, aimHud, modKit, casings, idleFidget, onFootFree, hitTest, blowUp } = deps;
  let emoteHidGun = false;

  /** One frame of guns, after the player and the world moved: returns what the network pose needs. */
  function step(dt: number, v: Vehicle | null, inp: InputState, shooterSeat: boolean): { gunOnFoot: boolean; gunRaised: boolean; aimPitch: number } {
    const aimHold = deps.aimHold();
    chase.aimDir(aim);
    // The gun pose (gunHold.ts): lowered at the ready on foot, along the camera's aim while aiming or firing.
    const gunOnFoot = !v && !st.mount && !player.swimming && st.deathT <= 0;
    // A shooting passenger holds the gun up from the seat; the muzzle and pose follow the gnome (S1).
    const gunSeated = shooterSeat && !st.mount && st.deathT <= 0;
    const aimPitch = Math.asin(THREE.MathUtils.clamp(aim.y, -1, 1));
    // D30 (activityMode.ts): golf, a stage, the court, a shift or a peaceful interior put the gun away and hold fire.
    setInteriorSource(currentInterior);
    setActivityOn('workplace', !!ctx.workplaces?.isOpen());
    if (ctx.workplaces?.isOpen()) document.body.dataset.workpanel = '1'; else delete document.body.dataset.workpanel;
    const holstered = activityHidesGun();
    input.setHolstered(holstered);
    const gunRaised = !holstered && (st.aimT > 0.05 || !!inp.fire);
    // An emote (src/anim/) owns the arms while it plays: the gun is put away, and raising it, a jump or a vehicle ends the emote.
    const emoteBlocked = !gunOnFoot || player.airborne || player.ragdolling || !player.grounded || gunRaised;
    const emoting = emote.active && !emoteBlocked;
    // Fishing (fishing/) owns the arms and holds the rod while the rod is out: the gun is put away like for an emote.
    if ((gunOnFoot || gunSeated) && !emoting && !fishing.active() && !holstered) weapons.poseArms(player.model, gunRaised, aimPitch);
    else weapons.relaxArms(player.model);
    emote.update(player.model, dt, { moving: Math.hypot(inp.moveX, inp.moveY) > 0.1 || !!inp.jump, blocked: emoteBlocked });
    if (fishing.active() && emote.active) emote.stop();
    // Standing still with nothing to do: a fidget now and then, by place and time of day (anim/playerIdle.ts).
    const animNight = atmosphere?.nightFactor() ?? 0;
    setAnimWorld({ night: animNight });
    const still = gunOnFoot && !emoteBlocked && !emote.active && !fishing.active() && !inp.jump && Math.hypot(inp.moveX, inp.moveY) < 0.05;
    const fidget = idleFidget.update(dt, still, world.biomeAt(player.x, player.z), animNight);
    if (fidget) emote.playQuiet(fidget);
    fishing.pose(player.model, dt);
    const hideGun = emote.active || fishing.active() || holstered;
    if (hideGun !== emoteHidGun) {
      emoteHidGun = hideGun;
      if (emoteHidGun || gunOnFoot || player.vehicle) weapons.setVisible(!emoteHidGun);
    }
    player.muzzle(muzzle);
    if (gunOnFoot || gunSeated) weapons.muzzleWorld(muzzle);
    const firing = inp.fire;
    const reloadWasOn = weapons.reloading;
    if (inp.reload) weapons.reload();
    const ammoBefore = weapons.ammo;
    // Aim down sights on foot only: the camera pulls in, the spread tightens, scopes zoom further (gunMods.ts AIM).
    const canAim = !v && !player.airborne && !player.ragdolling && !player.swimming && st.deathT <= 0 && !st.mount && !garages.isOpen() && !gunStore.isOpen() && !modKit.isOpen();
    st.aimT = stepAim(st.aimT, (!!inp.aim || aimHold) && canAim && !holstered, dt);
    const gunSpec = weapons.spec();
    weapons.setAim(st.aimT);
    chase.setAim(st.aimT, aimZoom(gunSpec, 1));
    aimHud.update(st.aimT, aimZoom(gunSpec, 1), !!gunSpec.loadout.optic);
    const canFire = firing && !holstered && !player.airborne && !player.ragdolling && !player.swimming && v?.kind !== 'boot-float' && v?.kind !== 'mulch-spreader';
    weapons.update(dt, canFire, muzzle, camera.position, aim, hitTest, world, {
      npcs, vehicles, traffic, watch, onBlowUp: blowUp, onToast: (t) => hud.toast(t), onPlay: play,
    });
    if (weapons.ammo < ammoBefore) {
      const shot = weapons.spec();
      playGunShot(weapons.gun, shot.sound);
      shotAchievements(shot.sound, achievements);
      chase.kick(shot.recoil);
      if (!player.swimming) {
        const sy = v ? v.yaw : player.yaw;
        casings.eject(weapons.gun, muzzle.x, muzzle.y, muzzle.z, sy, v ? Math.sin(sy) * v.speed : 0, v ? Math.cos(sy) * v.speed : 0);
        if (CARTRIDGE_GUNS.includes(weapons.gun)) void achievements.increment('gta-shell-collector');
      }
    }
    {
      const fx0 = aim.x, fz0 = aim.z, fl = Math.hypot(fx0, fz0) || 1;
      social.update({
        dt, canTalk: onFootFree() && !player.swimming && !holstered && !introTour.active && !emoteMenu.isOpen(),
        aimT: st.aimT, aimDirX: fx0 / fl, aimDirZ: fz0 / fl, armed: gunRaised, shot: weapons.ammo < ammoBefore,
        heat: watch.heat, inVehicle: !!player.vehicle,
      });
    }
    casings.update(dt);
    if (weapons.reloading && !reloadWasOn) play('reload');
    for (const w of vehicles) {
      if (!w.exploded || Math.hypot(w.x - player.x, w.z - player.z) > 160) continue;
      fx.fire(w.x, w.y + 0.5, w.z, w.spec.radius);
      fx.fire(w.x, w.y + 0.8, w.z, w.spec.radius * 0.6);
    }
    return { gunOnFoot, gunRaised, aimPitch };
  }

  return { step };
}
