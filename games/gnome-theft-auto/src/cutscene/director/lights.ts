// The scene's practical lights (GR6 key lights on a prop or actor) and the camera-side face fill. Moved verbatim from
// director.ts (epic 9).
import * as THREE from 'three';
import { clamp } from '../../core/math';
import { keyLightLevel, targetPoint, wantsFaceFill } from '../timeline';
import type { SceneFrame } from '../script';
import type { Playing } from './playing';

// Scratch vectors for the face fill (only used inside updateLights, never kept).
const fillTmp = new THREE.Vector3();
const fillRight = new THREE.Vector3();

/** Creates the scene's key lights and, when wanted, its face fill, in the stage group (off until updateLights runs). */
export function addSceneLights(c: Playing, night: () => number): void {
  const { script, stage } = c;
  for (const def of script.keyLights ?? []) {
    const base = def.intensity ?? 7;
    const light = new THREE.PointLight(def.color ?? 0xffb066, 0, def.range ?? 9, 1.4);
    light.castShadow = false;
    stage.add(light);
    c.keys.push({ def, light, base });
  }
  if (wantsFaceFill(script, night())) {
    c.fill = new THREE.PointLight(0xffd2a0, 0, 7, 1.2);
    c.fill.castShadow = false;
    stage.add(c.fill);
  }
}

/**
 * Drives the key lights and the face fill for this frame. `camTmp` is the camera position and `lookAt` its aim (both
 * already offset by the room origin rules of the caller); `origin` is the stage origin.
 */
export function updateLights(c: Playing, frame: SceneFrame, camTmp: THREE.Vector3, lookAt: THREE.Vector3, origin: THREE.Vector3): void {
  // GR6 key lights: on their prop / actor (stage-local), eased in and out on their from / until, fires flicker.
  for (const k of c.keys) {
    const p = targetPoint(frame, k.def.at);
    if (p) k.light.position.set(p[0], p[1] + (k.def.lift ?? (typeof k.def.at === 'string' ? 0.6 : 0)), p[2]);
    const flick = k.def.flicker ? 0.82 + 0.1 * Math.sin(c.clock * 13.1) + 0.08 * Math.sin(c.clock * 7.3 + 1.7) : 1;
    k.light.intensity = k.base * flick * keyLightLevel(k.def.from, k.def.until, c.clock) * (p ? 1 : 0);
  }
  // Face fill: a soft lamp just off the camera's right shoulder, part of the way to what it looks at, strongest in
  // close shots (camera within 4 m of its aim) and gone by 9 m, so a wide shot gets no pool of light on the ground.
  if (c.fill) {
    const toLook = fillTmp.copy(lookAt).sub(camTmp);
    const dist = toLook.length();
    const near = clamp((9 - dist) / 5, 0, 1);
    toLook.normalize();
    const right = fillRight.set(-toLook.z, 0, toLook.x).normalize();
    c.fill.position.copy(camTmp).addScaledVector(toLook, Math.min(dist * 0.35, 1.2)).addScaledVector(right, 0.45).sub(origin);
    c.fill.position.y += 0.3;
    c.fill.distance = dist + 3;
    c.fill.intensity = (typeof c.script.faceFill === 'number' ? c.script.faceFill : 3.2) * near;
  }
}
