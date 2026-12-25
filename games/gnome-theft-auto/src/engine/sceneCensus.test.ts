import { describe, expect, it } from 'vitest';
import type * as THREE from 'three';
import { censusText, emptyCensus, takeCensus } from './sceneCensus';

// Plain objects standing in for three.js nodes: only the duck-typed flags and `children` are read.
function node(props: Record<string, unknown> = {}, children: unknown[] = []): THREE.Object3D {
  return { visible: true, children, ...props } as unknown as THREE.Object3D;
}

describe('takeCensus', () => {
  it('counts meshes, instances, casters, transparency, lights, skinned and points', () => {
    const root = node({}, [
      node({ isMesh: true, castShadow: true, material: { transparent: false } }),
      node({ isMesh: true, material: [{ transparent: false }, { transparent: true }] }),
      node({ isInstancedMesh: true, isMesh: true, count: 3000, castShadow: true, material: {} }),
      node({ isLight: true }),
      node({ isMesh: true, isSkinnedMesh: true, material: {} }),
      node({ isPoints: true }),
      node({ isLine: true }),
    ]);
    const c = takeCensus(root);
    expect(c).toEqual({ meshes: 4, instanced: 1, instances: 3000, casters: 2, transparent: 1, lights: 1, skinned: 1, points: 2 });
  });

  it('walks nested children', () => {
    const root = node({}, [node({}, [node({ isMesh: true, material: {} }, [node({ isLight: true })])])]);
    const c = takeCensus(root);
    expect(c.meshes).toBe(1);
    expect(c.lights).toBe(1);
  });

  it('skips invisible subtrees', () => {
    const hidden = node({ visible: false }, [node({ isMesh: true, castShadow: true, material: {} })]);
    const hiddenLeaf = node({ isMesh: true, visible: false, material: {} });
    const root = node({}, [hidden, hiddenLeaf, node({ isMesh: true, material: {} })]);
    const c = takeCensus(root);
    expect(c.meshes).toBe(1);
    expect(c.casters).toBe(0);
  });

  it('reuses the output object when given one', () => {
    const out = emptyCensus();
    out.meshes = 99;
    const c = takeCensus(node({ isMesh: true, material: {} }), out);
    expect(c).toBe(out);
    expect(c.meshes).toBe(1);
  });
});

describe('censusText', () => {
  it('formats a compact line within 60 chars', () => {
    const text = censusText({ meshes: 1200, instanced: 40, instances: 3000, casters: 300, transparent: 80, lights: 4, skinned: 12, points: 0 });
    expect(text).toBe('m1200 i40(x3000) c300 t80 L4 sk12');
    expect(text.length).toBeLessThanOrEqual(60);
  });

  it('caps very long output at 60 chars', () => {
    const text = censusText({ meshes: 1, instanced: 1, instances: 1, casters: 1, transparent: 1, lights: 1, skinned: 1, points: 1 });
    expect(text.length).toBeLessThanOrEqual(60);
  });
});
