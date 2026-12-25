// First person (moved verbatim out of app.ts, epic 4 wave B; GameCtx in app/ctx.ts): the eye heights, when first person is
// allowed, the toggle (action and key), and the per-frame eye placement and own-body hiding.
import * as THREE from 'three';
import type { Vehicle } from '../types';
import { KEYS, isTyping } from '../engine/keys';
import { registerAction } from '../ui/actions';
import { fpHiddenBody, syncFpBody } from '../engine/firstPerson';
import { getFirstPersonPref, setFirstPersonPref } from '../save/viewPrefs';
import { seatWorld } from '../vehicle/vehicles';
import type { GameCtx } from './ctx';

// First person: eye heights as a share of the gnome's measured height, and how far the eyes sit ahead of the body.
const FP_EYE = { foot: 0.9, seated: 0.62, footFallback: 1.0, seatedFallback: 0.7, forward: 0.12 };

export type FirstPerson = ReturnType<typeof createFirstPerson>;

/** Registers the toggle action and its key listener at once (call it where app.ts registered them, to keep listener order). */
export function createFirstPerson(ctx: Pick<GameCtx, 'st' | 'player' | 'chase' | 'cutscene' | 'introTour' | 'hud'>) {
  const { st, player, chase, cutscene, introTour, hud } = ctx;
  const gnomeHeight = ((): number => { const b = new THREE.Box3().setFromObject(player.model.object); return b.isEmpty() ? 0 : b.max.y - b.min.y; })();
  const EYE_FOOT = gnomeHeight > 0 ? FP_EYE.foot * gnomeHeight : FP_EYE.footFallback;
  const EYE_SEATED = gnomeHeight > 0 ? FP_EYE.seated * gnomeHeight : FP_EYE.seatedFallback;
  const eyePos = new THREE.Vector3();
  let fpHid = false;
  let fpBodyHid: Vehicle | null = null;
  function firstPersonAllowed(): boolean {
    return !cutscene.active && !chase.showroomActive && !st.mount && st.deathT <= 0 && !player.airborne && !player.ragdolling
      && !st.scopeWasUp && !introTour.active;
  }
  function toggleFirstPerson(): void {
    const on = !getFirstPersonPref();
    setFirstPersonPref(on);
    hud.toast(on ? 'First person on' : 'Third person');
  }
  registerAction('firstPerson', { run: toggleFirstPerson });
  window.addEventListener('keydown', (e) => {
    if (e.code !== KEYS.firstPerson || e.repeat || isTyping(e)) return;
    e.preventDefault();
    toggleFirstPerson();
  });

  /** One frame, before the chase camera: returns whether first person is on (the camera then looks from `eyePos`). */
  function frame(v: Vehicle | null): boolean {
    const fp = getFirstPersonPref() && firstPersonAllowed();
    chase.setFirstPerson(fp);
    if (v) { seatWorld(v, eyePos, player.seat); eyePos.y += EYE_SEATED; }
    else eyePos.set(player.x + Math.sin(player.yaw) * FP_EYE.forward, player.y + EYE_FOOT, player.z + Math.cos(player.yaw) * FP_EYE.forward);
    // Hide our own gnome while first person is on, and restore only what we hid.
    if (fp && !fpHid && player.model.object.visible) { player.model.object.visible = false; fpHid = true; }
    else if (!fp && fpHid) { if (st.deathT <= 0) player.model.object.visible = true; fpHid = false; }
    fpBodyHid = syncFpBody(fpBodyHid, fpHiddenBody(fp, v));
    return fp;
  }

  return { eyePos, firstPersonAllowed, toggleFirstPerson, frame };
}
