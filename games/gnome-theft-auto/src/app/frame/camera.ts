// The camera (moved verbatim out of app.ts frameBody, epic 4 wave D): the camera mode, the touch interact button's label,
// the chase target, the ?showcase orbit, first person, the chase camera, and the scope, golf and court cameras.
// appWiring.test.ts reads this file's `.update(` calls in place of the frame's `// wiring:` line.
import * as THREE from 'three';
import { section } from '../../engine/perf';
import { vehicleFrame } from '../../engine/camera';
import { enterLabelFor } from '../../ui/enterLabel';
import type { CameraMode } from '../../types';
import type { GameCtx } from '../ctx';
import type { createFirstPerson } from '../firstPerson';
import type { Tick } from './input';
import type { Prompts } from './interact';
import type { Moved } from './move';
import type { Simulated } from './simulate';

export type CameraFrame = ReturnType<typeof createCameraFrame>;

export function createCameraFrame(ctx: GameCtx, firstPerson: ReturnType<typeof createFirstPerson>) {
  const { st, player, input, chase, garages, world, birding, golf, court, enterVerb } = ctx;
  const target = new THREE.Vector3();
  let showcaseLeft = Number(new URLSearchParams(location.search).get('showcase')) || 0;
  let showcaseSeen = false;

  function step(t: Tick, m: Moved, p: Prompts, s: Simulated): void {
    const { dt, inp, timing } = t;
    const { v } = m;
    const { near, preferVehicle, rideTarget, giverPrompt, garagePrompt, lockupPrompt, dealerPrompt, gunPrompt, huntPrompt, birdPrompt, fishPrompt, jobPrompt, townPrompt, portalPrompt, interPrompt } = p;
    const { stuntRes } = s;
    // Camera.
    section('camera');
    const mode: CameraMode = player.airborne ? 'chute' : v ? (v.spec.flies ? 'fly' : 'drive') : 'foot';
    input.setMode(mode);
    // Same priority as the interact key above (ui/enterLabel.ts): every prompt gets a touch button.
    const enterLabel = enterLabelFor({
      mounting: !!st.mount, inVehicle: !!v, preferredVehicleVerb: preferVehicle && near ? enterVerb(near) : null,
      giver: giverPrompt, garage: garagePrompt, lockup: lockupPrompt, dealer: dealerPrompt, gun: gunPrompt, hunt: huntPrompt, bird: birdPrompt,
      fish: fishPrompt, job: jobPrompt, town: townPrompt, portal: portalPrompt, interactable: interPrompt,
      vehicleVerb: near ? enterVerb(near) : null, ride: !!rideTarget,
    });
    input.setEnterLabel(enterLabel);
    if (v) target.set(v.x, v.y, v.z);
    else if (st.deathT > 0) target.set(st.deathTarget.x, st.deathTarget.y, st.deathTarget.z);
    else target.set(player.x, player.y, player.z);
    // ?showcase=<seconds> (demos): after the shop closes, keep a close orbit on the driven vehicle for that long while it drives.
    if (garages.isOpen()) showcaseSeen = true;
    if (showcaseLeft > 0 && showcaseSeen && !garages.isOpen() && v && !v.spec.flies) {
      showcaseLeft -= dt;
      chase.showroom(showcaseLeft > 0 ? { x: v.x, y: v.y, z: v.z, radius: v.spec.radius, centered: true, distance: 3.6 } : null);
    }
    const fp = firstPerson.frame(v);
    chase.update(timing.camDt, target, v ? v.yaw : player.yaw, mode, inp, world, { boost: !!v?.boostActive, airborne: stuntRes.airborne, eye: fp ? firstPerson.eyePos : undefined, size: v ? vehicleFrame(v.object, v.spec.radius) : undefined });
    // The birding scope takes the camera to the gnome's eye; the chase camera follows its aim so the view stays when it comes down.
    const scopeAim = birding.applyCamera(dt);
    // Golf: the address view behind the ball and the camera that follows a shot (golf/view.ts).
    golf.applyCamera(dt);
    // Drainpipe Court: the broadcast camera during a pickup game (court/view.ts).
    court.applyCamera(dt);
    st.scopeWasUp = !!scopeAim;
    if (scopeAim) { chase.yaw = scopeAim.yaw; chase.pitch = scopeAim.pitch; }
  }

  return { step };
}
