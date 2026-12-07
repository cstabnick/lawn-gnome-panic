// The phone and the money (epic 4 wave D, app/install/*): the phone and its taxi app, the city hub, the lock-up estates,
// the city dressing, the lock-up and its Sling-Lift probe, ownership, inventory, dealerships, insurance, the Ledger, the
// bag and snack pickups. Moved verbatim out of app.ts; the late-bound `cityHub` is assigned to the context where the
// `let` was assigned.
import { play } from '../../engine/audio';
import { createPhone } from '../../phone/phone';
import { installCityHub } from '../../city/install';
import { buildLockupEstates } from '../../lockup/estates';
import { installCityDressing } from '../../cityScenery/install';
import { boxesBlocked } from '../../lockup/safeSpot';
import { circleClearOfStreets } from '../../vehicle/parking';
import * as terrain from '../../terrain/terrain';
import { waterDepthAt } from '../../water/water';
import { createLockup } from '../../lockup/runtime';
import { createOwnership, installOwnership } from '../../save/ownership';
import { createInventory, installInventory } from '../../save/inventory';
import { createDealers } from '../../dealers/runtime';
import { dealerPrice, UNLISTED_VALUE } from '../../dealers/config';
import { createInsurance } from '../../lockup/insurance';
import { createLedger } from '../../save/ledger';
import { createBag } from '../../bag/runtime';
import { createPickups, pickupSpots } from '../../bag/pickups';
import { setRepairHook } from '../../glaze/glazePanelRepair';
import { ECON_ACH } from '../../save/econAchievements';
import { mendVehicle } from '../../vehicle/vehicles';
import { provide, type GameCtx } from '../ctx';

export function installEconomy(ctx: GameCtx) {
  const {
    st, scene, ui, world, hud, economy, player, fx, input, weapons, radio, watch, vehicles, achievements, quests, cutscene,
    introTour, garages, gunStore, modKit, hunting, birding, fishing, outskirts, weaponWheel, sky, showroom,
  } = ctx;
  // The phone (📱, P, pad Back) and the Side-Valve Lock-Up (lockup/): 5 owned vehicles, stored by driving into the
  // Side-Valve bay, and the Sling-Lift that lowers one beside the player. The taxi is a phone app too.
  const phone = createPhone(ui, {
    blocked: () => (cutscene.active || introTour.active || garages.isOpen() || gunStore.isOpen() || modKit.isOpen() || hunting.isOpen() || birding.isOpen() || fishing.isOpen() || outskirts.isOpen()
      ? 'Not now.' : st.deathT > 0 ? 'You are in no state to make a call.' : null),
    toast: (t) => hud.toast(t),
  });
  phone.addApp({ id: 'taxi', label: 'Kerbstone Cabs', icon: '🚕', detail: () => 'Back to the Central Bus Stop', run: () => window.dispatchEvent(new Event('gta:taxi')) });
  // The city hub (city/install.ts): the Kerbside Exchange phone app, the Newcomers' Card probes and its achievement.
  ctx.cityHub = installCityHub({
    ui, phone, quests, hud, economy, player, unlock: (id) => void achievements.unlock(id),
    live: {
      wheelOpen: () => weaponWheel.isOpen(),
      kitOpen: () => modKit.isOpen(),
      lockupStored: () => lockup.list().length,
      bannerDist: () => sky.netList().reduce((d, r) => (r.banner === 1 ? Math.min(d, Math.hypot(r.v.x - player.x, r.v.z - player.z)) : d), Infinity),
      partyOn: () => ctx.party.blips().length > 0,
    },
  });
  // Hangar Two (Desert Airfield) and the Mossbank Boathouse (Loch Moss): buyable garages for aircraft and boats (lockup/estates.ts).
  world.boxes.push(...buildLockupEstates(scene).boxes);
  // Parks, street scenery and the fringe (cityScenery/install.ts): after every collider above, so it keeps clear of them.
  // ?dressing=0 leaves it out (perf before/after on the same build).
  const cityDressing = new URLSearchParams(location.search).get('dressing') === '0' ? { update() {} } : installCityDressing(scene, world);
  // Sling-Lift drop spots: clear of buildings, and never on a sidewalk or in a driving lane (parking.ts).
  const lockupBoxesHit = boxesBlocked(world.boxes, world.half);
  const lockupBoxesBlocked = (x: number, z: number, r: number): boolean => lockupBoxesHit(x, z, r) || !circleClearOfStreets(x, z, r);
  const lockupProbe = {
    ground: (x: number, z: number) => terrain.groundAt(x, z),
    water: waterDepthAt,
    slope: (x: number, z: number) => terrain.slopeAt(x, z),
    blocked: lockupBoxesBlocked,
  };
  const lockup = createLockup({
    scene, ui, hud, economy, play, vehicles, phone,
    player: () => ({ x: player.x, y: player.y, z: player.z, vehicle: player.vehicle }),
    stepOut(v) {
      // Stored on the spot: no climb-out, the gnome just stands beside the bay.
      player.exit();
      v.driver = 'none';
      v.speed = 0;
      v.sim = undefined;
      if (st.speakerVehicle === v) st.speakerVehicle = null;
      radio.stop({ keepPlaying: false });
      input.refresh();
      weapons.setVisible(true);
    },
    blocked: () => {
      if (cutscene.active || introTour.active || showroom.home) return 'Not now.';
      if (st.deathT > 0) return 'You are in no state to make a call.';
      if (Math.floor(watch.heat) >= 2) return 'Tansy will not fly the Sling-Lift into a Hat Watch chase. Lose them first.';
      return null;
    },
    probe: lockupProbe,
    achievements,
  });

  // ---- E08: ownership (properties on a loan, Kiln-Shield cover), the bag, the dealerships, the Ledger ----
  // Economy and bag are per player: nothing here goes on the wire; a bought vehicle is shared by the Sling-Lift as before.
  const ownership = createOwnership({ economy });
  installOwnership(ownership);
  const inventory = createInventory();
  installInventory(inventory);
  const econBlocked = (): string | null => {
    if (cutscene.active || introTour.active || showroom.home) return 'Not now.';
    if (st.deathT > 0) return 'You are in no state for that.';
    return null;
  };
  const dealers = createDealers({
    scene, ui, hud, economy, ownership, lockup, play, achievements,
    player: () => ({ x: player.x, z: player.z, vehicle: player.vehicle }),
    probe: {
      ground: (x, z) => terrain.groundAt(x, z),
      water: waterDepthAt,
      slope: (x, z) => terrain.slopeAt(x, z),
      blocked: lockupBoxesBlocked,
    },
  });
  const insurance = createInsurance({
    ui, hud, phone, economy, ownership, lockup, play, achievements, blocked: econBlocked,
    valueOf: (rec) => ownership.boughtFor(rec.uid) ?? dealerPrice(rec.kind, rec.variant) ?? UNLISTED_VALUE,
  });
  const ledger = createLedger({ ui, hud, phone, economy, ownership, play, achievements, blocked: econBlocked });
  const bag = createBag({
    ui, hud, phone, economy, inventory, play, achievements,
    health: () => player.health,
    heal: (a) => { player.health = Math.min(1, player.health + Math.max(0, a)); },
    vehicle: () => player.vehicle,
    patchVehicle: (v, a) => mendVehicle(v, a),
    confetti: () => fx.confetti(player.x, player.y + 1.2, player.z),
    blocked: econBlocked,
  });
  const snackPickups = createPickups({
    scene, spots: pickupSpots(), groundAt: (x, z) => terrain.groundAt(x, z),
    onPick: (id) => inventory.add(id) > 0,
  });
  setRepairHook(() => void achievements.unlock(ECON_ACH.repair));
  // E24 workplaces (chef, mechanic, comedy) count as an open shop: controls held while their UI or stage is up.
  const econOpen = (): boolean => dealers.isOpen() || insurance.isOpen() || ledger.isOpen() || bag.isOpen() || !!ctx.workplaces?.isOpen() || !!ctx.societies?.isOpen();
  return provide(ctx, {
    phone, cityDressing, lockupProbe, lockup, ownership, inventory, dealers, insurance, ledger, bag, snackPickups, econOpen,
  });
}
