// The top of the frame (moved out of app.ts frameBody, epic 4 wave D): the frame clock, the Gnomecino and intro-tour
// frames, reading input, the cutscene frame, the shooting-passenger seat, the input holds and the death clock. Returns the
// frame's tick, or null when one of the early frames (portal, intro, cutscene) drew it.
// appWiring.test.ts reads this file's `.update(` calls in place of the frame's `// wiring:` line.
//
// The input holds are data (4.1 "input holds become data"): dead, mount, shooter seat and taxi stay explicit first
// branches; the rest is HOLDS, walked first-match in the order of the old ternary chain, each `when` evaluated only until
// one matches, exactly as the chain did.
import { markLoaded } from '../../engine/crashReport';
import { beginFrame, endFrame, section } from '../../engine/perf';
import { createLookGovernor, timingFor } from '../../loop/frameClock';
import { hideLoading } from '../../loading/loader';
import { autopilotInput } from '../../raceTrack/autopilot';
import { questSimInput } from '../../questSim/input';
import { beginVehicleFrame } from '../../vehicle/vehicles';
import { tickWaveClock } from '../../water/waves';
import type { InputState } from '../../types';
import type { GameCtx } from '../ctx';
import { holdDead, holdMenu, holdMount, holdNoGun, holdScope, holdShooterSeat, holdStill, holdTaxi, holdWheel } from '../inputHolds';
import type { LiveWorldFrame } from './liveWorld';

/** Radians per second the move keys / left stick turn the aim while riding as a shooting passenger (S1). */
const SEAT_AIM_RATE = 1.8;

/** One frame's clock and input, shared by the frame's steps. */
export interface Tick {
  now: number;
  dt: number;
  timing: ReturnType<typeof timingFor>;
  /** Raw input before holds (golf, the court and the skateboard read it themselves). */
  rawInp: InputState;
  /** Input after holds (what moves the gnome). */
  inp: InputState;
  /** S1: riding as a shooting passenger in a quest-driven car. */
  shooterSeat: boolean;
  /** The player's health before this frame's damage. */
  hpBefore: number;
}

/** A hold after the explicit first branches: while `when()` is true, `apply` masks the raw input. */
export interface InputHold {
  id: string;
  when(): boolean;
  apply(raw: InputState): InputState;
}

export type InputFrame = ReturnType<typeof createInputFrame>;

export function createInputFrame(ctx: GameCtx, live: LiveWorldFrame, present: (focusX: number, focusZ: number) => void, next: () => void) {
  const {
    st, quality, gnomecinoDoor, introTour, input, camera, player, cutscene, briefing, quests, chase, weapons, taxi, fishing,
    court, skate, golf, birding, garages, gunStore, modKit, hunting, outskirts, lockup, phone, weaponWheel, death,
  } = ctx;
  let loaderGone = false;
  const lookGovernor = createLookGovernor();
  let last = performance.now();
  let wasShooterSeat = false;

  /** Today's priority after the explicit branches (the old ternary chain, top to bottom). */
  const HOLDS: readonly InputHold[] = [
    // The Pay 'n' Glaze shop or the tuning garage is open: the controls are held (the camera still orbits by drag).
    // The birding scope is up: the gnome stands still, holds fire, and the look input steers the scope (birding.update).
    // Fishing: the rod is out, so the gnome (and the boat) hold still; the camera still turns to aim the cast (fishing.update).
    { id: 'fishing', when: () => fishing.active(), apply: holdStill },
    // Golf (golf/): the gnome stands over the ball; golf reads the raw input itself (aim, club, swing).
    // A pickup game at Drainpipe Court: court reads the raw input itself (move, shoot, pass, turbo, fake).
    { id: 'court-game', when: () => court.inputMode() === 'game', apply: holdStill },
    // Shootaround (ball in hand) or riding a skateboard: fire and aim are the shot / flip and grab, never a gun.
    { id: 'court-skate', when: () => court.inputMode() === 'shootaround' || skate.riding(), apply: holdNoGun },
    { id: 'golf', when: () => golf.addressing(), apply: holdStill },
    { id: 'birding-scope', when: () => birding.viewing(), apply: holdScope },
    {
      id: 'menu',
      when: () => garages.isOpen() || gunStore.isOpen() || modKit.isOpen() || hunting.isOpen() || birding.isOpen() || fishing.isOpen() || outskirts.isOpen() || lockup.isOpen() || phone.isOpen() || ctx.econOpen(),
      apply: holdMenu,
    },
    // The weapon wheel is up: the mouse and sticks point at guns, so no firing, looking or entering (walking still works).
    { id: 'weapon-wheel', when: () => weaponWheel.isOpen(), apply: holdWheel },
  ];

  function held(rawInp: InputState, dt: number, shooterSeat: boolean): InputState {
    // Dead: no controls; the camera pans slowly round the body instead.
    if (st.deathT > 0) return holdDead(rawInp, dt * 0.5, (0.75 - chase.pitch) * dt * 0.9);
    // Mid-sequence the gnome is busy getting in or out: no driving, no walking, no second enter.
    if (st.mount) return holdMount(rawInp);
    // S1 passenger seat shot: a quest NPC drives, the gnome rides in seat 1 and only aims (move keys / stick turn the aim) and fires.
    if (shooterSeat) return holdShooterSeat(rawInp, dt, SEAT_AIM_RATE);
    // In the Turfton Taxi: Mabel drives, the gnome sits (the camera still orbits).
    if (taxi.riding()) return holdTaxi(rawInp);
    const hold = HOLDS.find((h) => h.when());
    return hold ? hold.apply(rawInp) : rawInp;
  }

  /** The frame up to the player's turn; null when an early frame (portal, intro tour, cutscene) was drawn instead. */
  function begin(now: number): Tick | null {
    // The loading screen (index.html, loading/) goes once the first frame has been drawn.
    if (!loaderGone) { loaderGone = true; markLoaded(); requestAnimationFrame(() => hideLoading()); }
    beginFrame();
    beginVehicleFrame();
    quality.update(now - last);
    // loop/frameClock.ts: dt is the raw frame time capped at two physics steps (never negative: the first rAF timestamp can be
    // older than the performance.now() `last` was seeded with); a hitch's lost time is dropped, not simulated in one leap.
    const timing = timingFor((now - last) / 1000);
    const dt = timing.dt;
    last = now;
    tickWaveClock();
    // Inside the Gnomecino (portal): the town is frozen and not drawn; only my parked pose and the world sync go out.
    if (gnomecinoDoor.active) {
      gnomecinoDoor.idle(dt);
      ctx.onlineSync?.update(dt, gnomecinoDoor.door.x, gnomecinoDoor.door.z, true);
      endFrame();
      next();
      return null;
    }
    if (introTour.active) {
      section('intro');
      input.read(dt);
      introTour.update(dt, camera, player);
      present(camera.position.x, camera.position.z);
      return null;
    }
    section('input');
    // Sampled once per rendered frame, at the top. Held keys and sticks are levels (a hitch cannot make them late or bursty);
    // look deltas are amounts of turn, so a hitch's worth is released over the next frames (lookGovernor).
    const sampled = input.read(dt);
    const rawInp = { ...sampled, ...lookGovernor.apply(sampled, timing) };
    // A cutscene owns the screen: any key or tap skips it, and the game stands still.
    section('cutscene');
    cutscene.update(dt, camera);
    // The comms panel never talks over a scene.
    if (cutscene.active && briefing.active) briefing.hide();
    briefing.update(dt);
    live.syncLiveZones(cutscene.active ? (cutscene.live ?? null) : null);
    quests.setMarkersHidden?.(cutscene.active);
    if (cutscene.active) {
      if (cutscene.mode === 'contract' && (rawInp.jump || rawInp.enterExit || rawInp.fire)) cutscene.skip();
      if (live.liveZones) live.liveWorldFrame(dt, live.liveZones);
      live.cutsceneSkyFrame(dt, live.liveZones);
      // Online: the scene is mine alone (its actors and vehicles are never relayed). Keep the link serviced (other players'
      // mirrors, host changes) but publish nothing from my frozen world and do not lead (hub.ts `away`).
      ctx.onlineSync?.update(dt, player.vehicle ? player.vehicle.x : player.x, player.vehicle ? player.vehicle.z : player.z, true);
      present(camera.position.x, camera.position.z);
      return null;
    }
    section('player');
    // S1: the player rides as a passenger (seat 1+) of a quest-driven car and shoots from the seat (quests/objectivesPassengerShoot.ts).
    const shooterSeat = !!player.vehicle && player.seat > 0 && player.vehicle.driver === 'npc' && !!player.vehicle.questOwned && !player.airborne;
    if (shooterSeat !== wasShooterSeat) {
      wasShooterSeat = shooterSeat;
      input.setSeatShot(shooterSeat);
      chase.setHoldLook(shooterSeat);
      if (shooterSeat && player.vehicle) {
        // The chasers are behind: start looking back over the tail of the car, gun out.
        chase.yaw = player.vehicle.yaw + Math.PI;
        weapons.setVisible(true);
      }
    }
    const inpBase = held(rawInp, dt, shooterSeat);
    // ?autopilot (demos, scripted checks): a racing driver takes the wheel at the Speedway (raceTrack/autopilot.ts).
    // ?questsim / the trainer's Quest sim tab: the quest bot's controls (questSim/input.ts; a no-op otherwise).
    const inp = st.deathT > 0 || st.mount || garages.isOpen() ? inpBase : questSimInput(autopilotInput(inpBase, player.vehicle));
    if (st.deathT > 0) {
      st.deathT -= dt;
      if (st.deathT <= 0) death.wakeAtHospital();
    }
    const hpBefore = player.health;
    return { now, dt, timing, rawInp, inp, shooterSeat, hpBefore };
  }

  return { begin, holds: HOLDS };
}
