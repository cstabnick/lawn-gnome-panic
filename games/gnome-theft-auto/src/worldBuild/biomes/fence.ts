// The perimeter fence and the Old Fence panel: moved verbatim from biomes.ts (epic 6).
import * as THREE from 'three';
import { LAYOUT, REGIONS, markersOf } from '../levels';
import { boxAt, boxGeo } from './geom';
import { ScatterCtx } from './ctx';

export function buildFence(ctx: ScatterCtx): void {
  const { addBox, addWorld } = ctx;
  {
    const fenceEdge = LAYOUT.fenceEdge;
    const postGeos: THREE.BufferGeometry[] = [];
    const railGeos: THREE.BufferGeometry[] = [];
    const plankStep = 15;
    const fenceH = 9.5;
    /** One fence bay from t to t + plankStep along x (z fixed at `at`) or along z (x fixed at `at`), with its post at t. */
    const bay = (alongX: boolean, at: number, t: number, knot: boolean): void => {
      const mid = t + plankStep / 2;
      const P = (w: number, h: number, d: number, a: number, y: number, b: number) =>
        alongX ? boxGeo(w, h, d, a, y, b) : boxGeo(d, h, w, b, y, a);
      postGeos.push(P(1.3, fenceH + 1.2, 1.3, t, (fenceH + 1.2) / 2, at));
      if (knot) {
        // A narrow window for the glowing knot-hole panel.
        postGeos.push(
          P((plankStep - 4.0) / 2, fenceH, 0.45, mid - (plankStep + 1.4) / 4, fenceH / 2, at),
          P((plankStep - 4.0) / 2, fenceH, 0.45, mid + (plankStep + 1.4) / 4, fenceH / 2, at),
          P(4.0, 2.8, 0.45, mid, 1.4, at),
          P(4.0, 4.2, 0.45, mid, 7.4, at),
        );
      } else {
        postGeos.push(P(plankStep - 1.3, fenceH, 0.45, mid, fenceH / 2, at));
      }
      railGeos.push(P(plankStep, 0.55, 0.85, mid, 2.6, at), P(plankStep, 0.55, 0.85, mid, 7.6, at));
    };
    for (const side of [-1, 1]) {
      for (let t = -fenceEdge; t < fenceEdge; t += plankStep) {
        bay(true, side * fenceEdge, t, false);
        bay(false, side * fenceEdge, t, false);
      }
      postGeos.push(boxGeo(1.3, fenceH + 1.2, 1.3, fenceEdge, (fenceH + 1.2) / 2, side * fenceEdge));
    }
    const knot = markersOf('setpiece').find((m) => m.data?.builder === 'knot-hole');
    const oldEdge = Number(REGIONS['mossy-wood'].base.params.fence);
    if (knot && Number.isFinite(oldEdge)) {
      // The old fence's bays started at -oldEdge every plankStep; keep the two either side of the knot-hole's bay.
      const knotT = -oldEdge + Math.floor((knot.z + oldEdge) / plankStep) * plankStep;
      for (let k = -2; k <= 2; k++) bay(false, -oldEdge, knotT + k * plankStep, k === 0);
      postGeos.push(boxGeo(1.3, fenceH + 1.2, 1.3, -oldEdge, (fenceH + 1.2) / 2, knotT + 3 * plankStep));
      addBox(boxAt({ minX: -oldEdge - 0.8, maxX: -oldEdge + 0.8, minZ: knotT - 2 * plankStep, maxZ: knotT + 3 * plankStep }, fenceH + 1));
    }
    addWorld(postGeos, new THREE.MeshStandardMaterial({ color: 0x735236, roughness: 0.92 }));
    addWorld(railGeos, new THREE.MeshStandardMaterial({ color: 0x523924, roughness: 0.92 }));
    // CX1: the last bay of each side runs past +fenceEdge (bays are 15 m from -fenceEdge): the colliders go as far as the bays.
    const fenceEnd = -fenceEdge + plankStep * Math.ceil((2 * fenceEdge) / plankStep);
    addBox(boxAt({ minX: -fenceEdge - 0.8, maxX: -fenceEdge + 0.8, minZ: -fenceEdge, maxZ: fenceEnd }, fenceH + 1));
    addBox(boxAt({ minX: fenceEdge - 0.8, maxX: fenceEdge + 0.8, minZ: -fenceEdge, maxZ: fenceEnd }, fenceH + 1));
    addBox(boxAt({ minX: -fenceEdge, maxX: fenceEnd, minZ: -fenceEdge - 0.8, maxZ: -fenceEdge + 0.8 }, fenceH + 1));
    addBox(boxAt({ minX: -fenceEdge, maxX: fenceEnd, minZ: fenceEdge - 0.8, maxZ: fenceEdge + 0.8 }, fenceH + 1));
  }
}
