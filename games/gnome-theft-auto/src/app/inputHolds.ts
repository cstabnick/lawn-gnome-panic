// Input holds (moved out of app.ts frameBody's ternary chain, epic 4 wave A): while something owns the controls, these
// masks zero the inputs it does not want. The condition that picks a mask (and its priority) stays in app.ts; only the
// object literals that were repeated eleven times live here. Each mask returns a new object, as the literals did.
import type { InputState } from '../types';

/** Stand still, no gun, no entering (a mid-sequence mount, and the base of the taxi hold). */
export const holdMount = (raw: InputState): InputState =>
  ({ ...raw, moveX: 0, moveY: 0, lift: 0, jump: false, fire: false, enterExit: false, switchGun: false, reload: false });

/** Dead: no controls; the camera pans slowly round the body instead. */
export const holdDead = (raw: InputState, camYaw: number, camPitch: number): InputState => ({ ...holdMount(raw), camYaw, camPitch });

/** In the Turfton Taxi: Mabel drives, the gnome sits (the camera still orbits). */
export const holdTaxi = (raw: InputState): InputState =>
  ({ ...holdMount(raw), boost: false, horn: false, radio: false, banger: false });

/** A passenger seat shot: a quest NPC drives, the gnome only aims (move keys / stick turn the aim) and fires. */
export const holdShooterSeat = (raw: InputState, dt: number, aimRate: number): InputState => ({
  ...raw, moveX: 0, moveY: 0, lift: 0, jump: false, enterExit: false, switchGun: false, boost: false, horn: false, radio: false, banger: false,
  camYaw: raw.camYaw - raw.moveX * dt * aimRate, camPitch: raw.camPitch + raw.moveY * dt * aimRate * 0.6,
});

/** Standing over a ball or a rod (fishing, a pickup game, golf addressing): no moving, no gun, no entering, no boost. */
export const holdStill = (raw: InputState): InputState =>
  ({ ...raw, moveX: 0, moveY: 0, lift: 0, jump: false, fire: false, aim: false, reload: false, switchGun: false, enterExit: false, boost: false });

/** Shootaround or a skateboard: fire and aim are the shot / flip and grab, never a gun. */
export const holdNoGun = (raw: InputState): InputState => ({ ...raw, fire: false, aim: false, reload: false, switchGun: false });

/** The birding scope is up: the gnome stands still and the look input steers the scope. */
export const holdScope = (raw: InputState): InputState =>
  ({ ...raw, moveX: 0, moveY: 0, jump: false, fire: false, aim: false, reload: false, switchGun: false, camYaw: 0, camPitch: 0 });

/** A shop, garage or panel is open: the controls are held (the camera still orbits by drag). */
export const holdMenu = (raw: InputState): InputState =>
  ({ ...raw, moveX: 0, moveY: 0, lift: 0, jump: false, fire: false, enterExit: false, boost: false });

/** The weapon wheel is up: the mouse and sticks point at guns, so no firing, looking or entering (walking still works). */
export const holdWheel = (raw: InputState): InputState =>
  ({ ...raw, fire: false, enterExit: false, reload: false, camYaw: 0, camPitch: 0, aim: false });
