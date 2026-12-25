import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { getGtaKernelRuntime, initGtaWasm } from '../wasm/gtaWasm';
import { boundsOf, classBySize, cullDecision, registerCull, setCullScale, updateCull, type CullClass } from './cull';

// Parity of the Wasm SIMD cull (updateCullWasm, driven by updateCull while the kernel is loaded) with the TypeScript
// decision (cullDecision, the same rule the JS path applies per object). Runs in Node: the kernel instantiates
// synchronously there, so no browser is needed.

const CAMERAS: readonly [number, number][] = [
  [0, 0],
  [100, 80],
  [-250, 300],
  [400, -120],
  [-520, -40],
];

/** A fixed, deterministic scatter of boxes of every size class, 12 x 12 over the map. */
const SIZES = [0.3, 0.9, 1.4, 3, 8, 15, 30];
function buildEntries(): THREE.Mesh[] {
  const out: THREE.Mesh[] = [];
  for (let i = 0; i < 12; i++) {
    for (let j = 0; j < 12; j++) {
      const k = i * 12 + j;
      const w = SIZES[k % SIZES.length];
      const h = k % 5 === 0 ? 30 : w * 1.5;
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, w));
      mesh.castShadow = true;
      mesh.position.set(-600 + i * 100 + ((k * 37) % 13), h / 2, -600 + j * 100 + ((k * 53) % 11));
      mesh.updateMatrixWorld(true);
      out.push(mesh);
    }
  }
  return out;
}

describe('cull Wasm parity', () => {
  beforeAll(async () => {
    await initGtaWasm();
  });

  it('the Wasm cull shows and casts the same objects as the TypeScript decision for each camera', () => {
    expect(getGtaKernelRuntime()).not.toBeNull();
    setCullScale(1, 1);
    const meshes = buildEntries();
    const classes = new Map<THREE.Mesh, CullClass>();
    for (const mesh of meshes) {
      const b = boundsOf(mesh)!;
      const cls = classBySize(b[2], b[3]);
      classes.set(mesh, cls);
      registerCull(mesh, cls);
    }

    let checked = 0;
    for (const [cx, cz] of CAMERAS) {
      updateCull(cx, cz);
      for (const mesh of meshes) {
        const b = boundsOf(mesh)!;
        const cls = classes.get(mesh)!;
        const d = Math.max(0, Math.hypot(b[0] - cx, b[1] - cz) - b[2]);
        const want = cullDecision(cls, d, 1, 1);
        expect(mesh.visible, `visible ${cls} at d=${d.toFixed(2)} camera ${cx},${cz}`).toBe(want.show);
        expect(mesh.castShadow, `cast ${cls} at d=${d.toFixed(2)} camera ${cx},${cz}`).toBe(want.cast);
        checked++;
      }
    }
    expect(checked).toBe(meshes.length * CAMERAS.length);
  });
});
