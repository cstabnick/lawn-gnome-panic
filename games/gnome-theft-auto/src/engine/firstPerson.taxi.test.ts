// First person in the Turfton Taxi (G7 N5): the yellow body must not fill the lower third of the frame. Rays cast through a grid
// of screen points from the seated eye against the taxi's visible opaque meshes after firstPerson.ts has done its work; glass
// (transparent) does not count. Run: npx vitest run src/firstPerson.taxi.test.ts
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { createGnomeModel, DEFAULT_LOOK, toModelLook } from '@lawn/gnome';

vi.mock('./audio', () => ({ play: () => undefined }));
const { createVehicle, seatWorld, syncVehicleMesh } = await import('../vehicle/vehicles');
const { fpHiddenBody, syncFpBody } = await import('./firstPerson');

const FP_FOV = 75; // camera.ts FP_FOV, vertical degrees
const EYE_SEATED_SHARE = 0.62; // app.ts FP_EYE.seated
const MAX_LOWER_THIRD = 0.1;
const MAX_WHOLE_FRAME = 0.1;

const visibleChain = (o: THREE.Object3D): boolean => { for (let p: THREE.Object3D | null = o; p; p = p.parent) if (!p.visible) return false; return true; };

function occlusion(aspect: number, firstPerson: boolean): { lower: number; whole: number } {
  const v = createVehicle(new THREE.Scene(), 'taxi', 0, 0, 0);
  syncVehicleMesh(v, 0);
  const h = (() => { const b = new THREE.Box3().setFromObject(createGnomeModel(toModelLook(DEFAULT_LOOK)).object); return b.max.y - b.min.y; })();
  const eye = seatWorld(v, new THREE.Vector3(), 0);
  eye.y += EYE_SEATED_SHARE * h;
  syncFpBody(null, fpHiddenBody(firstPerson, v));
  v.object.updateMatrixWorld(true);
  const solids: THREE.Object3D[] = [];
  v.object.traverse((o) => {
    const m = o as THREE.Mesh;
    const mat = m.material as THREE.Material | undefined;
    if (m.isMesh && mat && !mat.transparent && mat.opacity === 1 && visibleChain(m)) solids.push(m);
  });
  const cam = new THREE.PerspectiveCamera(FP_FOV, aspect, 0.05, 100);
  cam.position.copy(eye);
  cam.rotation.y = v.yaw;
  cam.updateMatrixWorld(true);
  const ray = new THREE.Raycaster();
  ray.far = 10;
  const N = 24;
  let lowerHit = 0, lowerAll = 0, hit = 0, all = 0;
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < N; j++) {
      const nx = ((i + 0.5) / N) * 2 - 1;
      const ny = 1 - ((j + 0.5) / N) * 2; // +1 top, -1 bottom
      ray.setFromCamera(new THREE.Vector2(nx, ny), cam);
      const blocked = ray.intersectObjects(solids, false).length > 0;
      all++; if (blocked) hit++;
      if (ny < -1 / 3) { lowerAll++; if (blocked) lowerHit++; }
    }
  }
  return { lower: lowerHit / lowerAll, whole: hit / all };
}

describe('taxi first person', () => {
  it('the probe sees the slab when the body is not hidden', () => {
    expect(occlusion(390 / 844, false).lower).toBeGreaterThan(0.5);
  });
  for (const [name, aspect] of [['portrait 390x844', 390 / 844], ['landscape 960x600', 960 / 600]] as const) {
    it(`${name}: the lower third and the frame are clear`, () => {
      const o = occlusion(aspect, true);
      expect(o.lower).toBeLessThan(MAX_LOWER_THIRD);
      expect(o.whole).toBeLessThan(MAX_WHOLE_FRAME);
    });
  }
  it('leaving first person (or the vehicle) shows the body again', () => {
    const v = createVehicle(new THREE.Scene(), 'taxi', 0, 0, 0);
    let hidden = syncFpBody(null, fpHiddenBody(true, v));
    expect(v.object.visible).toBe(false);
    hidden = syncFpBody(hidden, fpHiddenBody(false, v));
    expect(v.object.visible).toBe(true);
    expect(hidden).toBeNull();
    expect(fpHiddenBody(true, createVehicle(new THREE.Scene(), 'lowrider', 0, 0, 0))).toBeNull();
  });
});
