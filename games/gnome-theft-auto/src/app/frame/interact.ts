// The player's turn before moving (moved verbatim out of app.ts frameBody, epic 4 wave D): the mount sequence, seats and
// rides, every interact prompt, the enter / exit key's priority chain, the radio and banger keys, the weapon wheel and the
// emote menu. Returns the prompts: the camera step turns them into the touch button's label and the HUD into its line.
// appWiring.test.ts reads this file's `.update(` calls in place of the frame's `// wiring:` line.
//
// Not module hooks on purpose: the prompts are evaluated in a fixed order that interleaves other work (interactables.update
// and the bag's buff sit between the garage and interactable prompts), the HUD line ranks them in a third order, the gun
// counter has a prompt but no interact, the garage only interacts for "Tune", and eight activities share one job slot.
// A hook walk would have to reproduce all three orders; the block stays as written.
import { PLAYER } from '../../config';
import type { GameCtx } from '../ctx';
import type { Tick } from './input';

export type Prompts = ReturnType<InteractFrame['step']>;
export type InteractFrame = ReturnType<typeof createInteractFrame>;

export function createInteractFrame(ctx: GameCtx) {
  const {
    st, player, remotes, quests, garages, interactables, bag, gunStore, lockup, dealers, hunting, birding, fishing, jobs,
    tubing, winter, golf, streetRacing, countryside, court, skate, outskirts, gnomecinoDoor, watch, radio, net, hud,
    weaponWheel, emoteMenu, syncSeats,
  } = ctx;
  const { nearestVehicle, getIn, askRide, leaveRide, getOut, stepMountFrame } = ctx.entry;

  function step(t: Tick) {
    const { dt, inp } = t;
    // Mid-sequence: the gnome walks, climbs or is pulled out (mount.ts) and nothing else runs for it.
    stepMountFrame(dt);

    // A ride ends when its mower goes (the driver got out or left): step out where I sit.
    syncSeats();
    if (st.riding && !(player.vehicle && player.vehicle.driver === 'remote' && remotes.isRemoteDriven(player.vehicle))) leaveRide();

    // Enter / exit (no getting in or out while falling). Vehicles take priority when closer than a quest giver.
    const near = st.mount || player.vehicle || (player.airborne || player.ragdolling) ? null : nearestVehicle();
    // A remote player's mower with a free seat, when nothing of mine is closer: E asks to ride.
    const rideTarget = near || st.mount || player.vehicle || (player.airborne || player.ragdolling) || st.deathT > 0 ? null : remotes.nearestRide(player.x, player.z, PLAYER.enterRange);
    const nearDist = near ? Math.hypot(near.x - player.x, near.z - player.z) - (near.spec.radius - 1) : Infinity;
    const giverPrompt = st.mount || player.vehicle || (player.airborne || player.ragdolling) || st.deathT > 0 ? null : quests.prompt(player.x, player.z);
    const giverDist = giverPrompt ? (quests.giverDist?.(player.x, player.z) ?? 0) : Infinity;
    const preferVehicle = !!near && nearDist <= giverDist;
    const garagePrompt = st.mount || player.vehicle || (player.airborne || player.ragdolling) || st.deathT > 0 ? null : garages.prompt(player);
    const cakeBuff = interactables.update(dt, player);
    const bagBuff = bag.buff();
    const buff = {
      speedMult: cakeBuff.speedMult * bagBuff.speedMult,
      jumpMult: cakeBuff.jumpMult * bagBuff.jumpMult,
      buffLabel: cakeBuff.buffLabel ?? bagBuff.label,
    };
    player.jumpMult = buff.jumpMult;
    const interPrompt = st.mount || player.vehicle || (player.airborne || player.ragdolling) || st.deathT > 0 ? null : interactables.prompt(player);
    const gunPrompt = st.mount || player.vehicle || (player.airborne || player.ragdolling) || st.deathT > 0 ? null : gunStore.prompt(player);
    const lockupPrompt = st.mount || player.vehicle || (player.airborne || player.ragdolling) || st.deathT > 0 ? null : lockup.prompt();
    const dealerPrompt = st.mount || player.vehicle || (player.airborne || player.ragdolling) || st.deathT > 0 ? null : dealers.prompt();
    const huntPrompt = st.mount || player.vehicle || (player.airborne || player.ragdolling) || st.deathT > 0 ? null : hunting.prompt(player);
    const birdPrompt = st.mount || player.vehicle || (player.airborne || player.ragdolling) || st.deathT > 0 ? null : birding.prompt(player);
    const fishPrompt = st.mount || player.vehicle || (player.airborne || player.ragdolling) || st.deathT > 0 ? null : fishing.prompt(player);
    const jobPrompt = st.mount || player.vehicle || (player.airborne || player.ragdolling) || st.deathT > 0 ? null : jobs.prompt(player.x, player.z) ?? tubing.prompt(player.x, player.z) ?? winter.prompt(player.x, player.z) ?? golf.prompt(player.x, player.z) ?? streetRacing.prompt(player.x, player.z) ?? countryside.prompt(player.x, player.z) ?? court.prompt(player.x, player.z) ?? skate.prompt(player.x, player.z);
    const townPrompt = st.mount || player.vehicle || (player.airborne || player.ragdolling) || st.deathT > 0 ? null : outskirts.prompt(player);
    const portalPrompt = st.mount || player.vehicle || (player.airborne || player.ragdolling) || st.deathT > 0 ? null : gnomecinoDoor.prompt(Math.floor(watch.heat));
    if (inp.enterExit && !(player.airborne || player.ragdolling)) {
      if (player.vehicle) getOut();
      else if (preferVehicle && near) getIn(near);
      else if (giverPrompt) quests.interact(player.x, player.z);
      else if (garagePrompt?.startsWith('Tune')) garages.openTuningModal();
      else if (lockupPrompt) lockup.interact();
      else if (dealerPrompt) dealers.interact();
      else if (huntPrompt) hunting.interact(player);
      else if (birdPrompt) birding.interact(player);
      else if (fishPrompt) fishing.interact(player);
      else if (jobPrompt) { if (!jobs.interact(player.x, player.z) && !tubing.interact(player.x, player.z) && !winter.interact(player.x, player.z) && !golf.interact(player.x, player.z) && !streetRacing.interact(player.x, player.z) && !countryside.interact(player.x, player.z) && !court.interact(player.x, player.z)) skate.interact(player.x, player.z); }
      else if (townPrompt) outskirts.interact(player);
      else if (portalPrompt) gnomecinoDoor.interact(Math.floor(watch.heat));
      else if (interPrompt) interactables.interact(player);
      else if (near) getIn(near);
      else if (rideTarget) askRide(rideTarget);
    }
    if (inp.radio && player.vehicle) {
      radio.cycle();
      if (player.vehicle.driver === 'player') net.setRadio(radio.station);
    }
    if (inp.banger && player.vehicle) {
      const info = radio.currentSong();
      if (info && net.sendBanger(info.station, info.songIndex)) {
        hud.toast(`🔥 "Yeah, this is a banger!" — "${info.title}"`, 4500);
      }
    }
    // Touch Guns button or gamepad LB: the weapon wheel (a quick LB tap still means next gun). Q / Tab are read by the wheel itself.
    if (inp.switchGun && !player.vehicle && !(player.airborne || player.ragdolling)) weaponWheel.press(!!inp.pad);
    weaponWheel.update(dt);
    emoteMenu.update(dt);
    return {
      near, rideTarget, preferVehicle, buff, giverPrompt, garagePrompt, interPrompt, gunPrompt, lockupPrompt, dealerPrompt,
      huntPrompt, birdPrompt, fishPrompt, jobPrompt, townPrompt, portalPrompt,
    };
  }

  return { step };
}
