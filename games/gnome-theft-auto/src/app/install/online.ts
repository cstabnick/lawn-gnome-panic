// Online free roam (epic 4 wave D, app/install/*): seats, other players' gnomes and mowers, the link (net.ts) and its
// callbacks, the online world sync, parties and the Gnomecino portal. Moved verbatim out of app.ts; the late-bound
// `onlineSync` is assigned to the context where the `let` was assigned, and the online HUD line and hurt timer live in
// PlayState (st.onlineText, st.hurtTimer) because the frame reads and writes them too.
import { play } from '../../engine/audio';
import { createNet, type NetStatus } from '../../net';
import { passengerCount, SeatBook } from '../../vehicle/seats';
import { STATIONS } from '../../radio/content';
import { createRemotes } from '../../remotes';
import { installOnline } from '../../online/install';
import { createParty } from '../../party';
import { createGnomecinoDoor } from '../../portal/gnomecinoDoor';
import { damageVehicle } from '../../vehicle/vehicles';
import type { RaceModeStart } from '../../streetRace/types';
import type { Vehicle } from '../../types';
import { provide, type GameCtx } from '../ctx';

export function installOnlineFreeRoam(ctx: GameCtx) {
  const {
    st, scene, ui, camera, world, hud, economy, fx, player, vehicles, npcs, emote, fishing, birding, hunting, streetEvents, sky,
    lockup, me, radio, weapons, watch, cutscene, streetRacing, achievements, tracker,
  } = ctx;
  const seats = new SeatBook();
  let seatsFor: Vehicle | null = null;
  /** The mower I am driving on the ground or in the air, or null (a passenger is not driving). */
  const drivenVehicle = (): Vehicle | null => (player.vehicle && player.vehicle.driver === 'player' && !player.airborne ? player.vehicle : null);
  /** The seat book belongs to the mower I drive: a new mower starts a new list (and an old one's riders are dropped). */
  function syncSeats(): void {
    const d = drivenVehicle();
    if (d === seatsFor) return;
    seatsFor = d;
    seats.reset(d ? passengerCount(d.spec) : 0);
  }

  const remotes = createRemotes(scene, { myVehicle: drivenVehicle, myId: () => net.myId });
  const net = createNet({
    onStatus(status: NetStatus, players: number) {
      st.onlineText = status === 'online' ? `Online: ${players} in Turfton` : status === 'unavailable' ? null : 'Connecting...';
    },
    onPeerJoin(p) { remotes.join(p); party.peerJoin(p.id, p.name); hud.toast(`${p.name} rolled into Turfton.`); },
    onPeerLeave(id) { remotes.leave(id); seats.free(id); party.peerLeave(id); ctx.onlineSync?.hub.peerLeave(id); },
    onPeerPose(id, pose, t) { remotes.pose(id, pose, t); party.peerPose(id, pose.x, pose.z); ctx.onlineSync?.hub.peerPose(id, pose.x, pose.z); },
    onWire(from, d) { ctx.onlineSync?.hub.onWire(from, d); },
    onParty(from, d) { party.onMsg(from, d); },
    onPeerLook(id, code) { remotes.setLook(id, code); },
    onPeerGun(id, code) { remotes.setGun(id, code); },
    onHit() {
      player.hurt(0.03);
      if (st.hurtTimer <= 0) play('crack');
      st.hurtTimer = 1.5;
    },
    onBoard(from) {
      syncSeats();
      return drivenVehicle() ? seats.take(from) : -1;
    },
    onSeat(host, seat) {
      if (st.askingRide?.host !== host) return;
      const { name } = st.askingRide;
      st.askingRide = null;
      if (seat < 1) hud.toast(`No room in ${name}'s ride.`);
      else ctx.entry.boardRide(host, seat, name);
    },
    onLeave(from) { seats.free(from); },
    onPeerRadio(id, station) {
      remotes.setRadio(id, station);
      if (st.riding?.host === id) radio.tune(station, { save: false, showDial: true });
    },
    onPeerBanger(id, station, songIndex) {
      const who = remotes.nameOf(id) ?? 'A gnome';
      const st = STATIONS.find((s) => s.id === station) ?? STATIONS[0];
      const song = st.songs[songIndex] ?? st.songs[0];
      hud.toast(`🔥 ${who}: "Yeah, this is a banger!" — "${song.title}" on ${st.freq} ${st.label}`, 6000);
      radio.showBangerInvite(who, station, song.title, () => {
        if (player.vehicle) {
          radio.tune(station, { save: true, showDial: true });
          if (player.vehicle.driver === 'player') net.setRadio(station);
        }
      });
    },
    onReset() {
      ctx.onlineSync?.hub.reset();
      remotes.clear();
      party.reset();
      st.askingRide = null;
      seatsFor = null;
      seats.reset(0);
    },
  });
  ctx.onlineSync = installOnline({
    scene, camera, net, hud, economy, fx, play, world, player, vehicles, npcs, remotes, emote, fishing, birding, hunting,
    director: streetEvents, sky, lockup, name: () => me?.name ?? 'Gnome',
    damage(v, amount) { damageVehicle(v, amount); if (v.hp <= 0) ctx.bullets.blowUp(v); },
    // Parked and left-behind vehicles (online/parkSync.ts): everything with no driver right now is the start-up set.
    stableVehicles: vehicles.filter((sv) => sv.driver === 'none'),
    driving: () => (player.vehicle && player.vehicle.driver === 'player' ? player.vehicle : null),
  });
  streetRacing.setNet(ctx.onlineSync?.race ?? null);
  // Debug: ?streetrace=<trackId> starts a one-lap lowrider trial 2 s after load.
  {
    const srTrack = new URLSearchParams(location.search).get('streetrace');
    if (srTrack) setTimeout(() => { const r = streetRacing.session.start({ kind: 'trial', trackId: srTrack as RaceModeStart['trackId'], vehicle: 'lowrider', laps: 1 }); if (r) console.warn('streetrace refused:', r); }, 2000);
  }
  // Parties (party/): group up with other online players by invite or a 4-letter code; members show green on the map.
  const party = createParty({
    ui, net,
    myName: () => me?.name ?? 'Gnome',
    toast: (text, ms) => hud.toast(text, ms),
    myPos: () => (player.vehicle ? { x: player.vehicle.x, z: player.vehicle.z } : { x: player.x, z: player.z }),
    warp(x, z) {
      if (cutscene.active || st.deathT > 0) return 'Not now.';
      if (player.vehicle || st.riding) return 'Get out of your ride first.';
      if (Math.floor(watch.heat) >= 1) return 'Lose the Hat Watch first.';
      const health = player.health;
      player.respawn(x + 1.5, z, player.yaw);
      player.health = health;
      weapons.setVisible(true);
      return null;
    },
    onGrouped() { void achievements.unlock('gta-party-up'); },
  });
  const roomParam = new URLSearchParams(location.search).get('room');
  // Sim-driven mowers go online too: the driver's own pose (v.x, v.z, v.yaw) is what gets broadcast, and remote players only render it.
  // ?offline (demos, scripted checks) stays local.
  if (!new URLSearchParams(location.search).has('offline')) net.start(me?.name ?? 'Gnome', me?.code ?? 'gnorman', roomParam ? roomParam.toUpperCase() : null);
  // Crossover portal (@lawn/portal): Big Lou's velvet rope walks into Club Gnome's Gnomecino, framed over the frozen town.
  const gnomecinoDoor = createGnomecinoDoor({
    ui, hud, player, net, remotes, tracker, room: roomParam ? roomParam.toUpperCase() : null,
    me: me ? { name: me.name, code: me.code } : null,
  });
  return provide(ctx, { seats, drivenVehicle, syncSeats, remotes, net, party, gnomecinoDoor });
}
