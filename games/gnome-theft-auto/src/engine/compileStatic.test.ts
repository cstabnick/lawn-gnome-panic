import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { compileStatic } from './compileStatic';

function mat(color = 0x44aa44): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color });
}

function box(x: number, y: number, z: number, material = mat(), size = 1): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(size, size, size), material);
  m.position.set(x, y, z);
  return m;
}

function sphere(x: number, y: number, z: number, material = mat()): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 8), material);
  m.position.set(x, y, z);
  return m;
}

function subtree(...children: THREE.Object3D[]): THREE.Group {
  const g = new THREE.Group();
  g.add(...children);
  return g;
}

function allMeshes(o: THREE.Object3D): THREE.Mesh[] {
  const out: THREE.Mesh[] = [];
  o.traverse((x) => {
    if ((x as THREE.Mesh).isMesh) out.push(x as THREE.Mesh);
  });
  return out;
}

function containsBox(outer: THREE.Box3, inner: THREE.Box3): boolean {
  const eps = 1e-4;
  return (
    outer.min.x <= inner.min.x + eps && outer.min.y <= inner.min.y + eps && outer.min.z <= inner.min.z + eps &&
    outer.max.x >= inner.max.x - eps && outer.max.y >= inner.max.y - eps && outer.max.z >= inner.max.z - eps
  );
}

describe('compileStatic', () => {
  it('keeps the triangle count', () => {
    const root = subtree(box(0, 0, 0), box(3, 0, 0), sphere(0, 0, 5), box(0, 0, 40, mat(0xaa4444)));
    const out = compileStatic(root, { name: 'tri' });
    expect(out.stats.trianglesIn).toBeGreaterThan(0);
    expect(out.stats.trianglesOut).toBe(out.stats.trianglesIn);
  });

  it('has bounds that contain every compiled source mesh', () => {
    const inner = new THREE.Group();
    inner.position.set(10, 0, 4);
    inner.rotation.y = 0.5;
    inner.add(box(2, 1, 0, mat(), 2), sphere(-3, 0, 1));
    const root = subtree(inner, box(-30, 0, -20, mat(0xaa4444)));
    root.updateWorldMatrix(true, true);
    const out = compileStatic(root, { name: 'bounds' });
    // Precise boxes use the transformed vertices; the non-precise default over-estimates rotated meshes.
    const outBox = new THREE.Box3().setFromObject(out.object, true);
    const meshes = allMeshes(root);
    expect(meshes.length).toBeGreaterThan(0);
    for (const m of meshes) {
      const b = new THREE.Box3().setFromObject(m, true);
      expect(containsBox(outBox, b)).toBe(true);
    }
  });

  it('leaves dynamic, transparent and keep()-matched objects untouched', () => {
    const dyn = new THREE.Group();
    dyn.userData.dynamic = true;
    dyn.position.set(5, 0, 5);
    const dynChild = box(0, 0, 0);
    dyn.add(dynChild);
    const trGeom = new THREE.BoxGeometry(1, 1, 1);
    const tr = new THREE.Mesh(trGeom, new THREE.MeshStandardMaterial({ transparent: true, opacity: 0.5 }));
    tr.position.set(20, 0, 0);
    const kp = box(-20, 0, 0);
    kp.name = 'keepme';
    const kpGeom = kp.geometry;
    const dynGeom = dynChild.geometry;
    const root = subtree(dyn, tr, kp, box(40, 0, 0));

    const out = compileStatic(root, { name: 'kept', keep: (o) => o.name === 'keepme' });

    expect(dyn.parent).toBe(root);
    expect(dyn.position.equals(new THREE.Vector3(5, 0, 5))).toBe(true);
    expect(dynChild.geometry).toBe(dynGeom);
    expect(tr.parent).toBe(root);
    expect(tr.position.equals(new THREE.Vector3(20, 0, 0))).toBe(true);
    expect(tr.geometry).toBe(trGeom);
    expect(kp.parent).toBe(root);
    expect(kp.position.equals(new THREE.Vector3(-20, 0, 0))).toBe(true);
    expect(kp.geometry).toBe(kpGeom);

    expect(out.kept.find((k) => k.object === dyn)?.why).toBe('dynamic');
    expect(out.kept.find((k) => k.object === tr)?.why).toBe('transparent');
    expect(out.kept.find((k) => k.object === kp)?.why).toBe('tagged');
    expect(out.stats.meshesIn).toBe(1);
  });

  it('merges equal materials into one batch and separates different colours', () => {
    const a = mat(0x44aa44);
    const b = mat(0x44aa44);
    const same = compileStatic(subtree(box(0, 0, 0, a), box(2, 0, 0, b)), { name: 'same' });
    expect(same.batches.length).toBe(1);
    expect(same.stats.materialsIn).toBe(2);
    expect(same.stats.materialsOut).toBe(1);

    const diff = compileStatic(subtree(box(0, 0, 0, mat(0x44aa44)), box(2, 0, 0, mat(0xaa4444))), { name: 'diff' });
    expect(diff.batches.length).toBe(2);
    expect(diff.stats.materialsOut).toBe(2);
  });

  it('does not change the source subtree', () => {
    const root = subtree(box(0, 0, 0), box(300, 2, 0), sphere(4, 1, 4));
    const inner = new THREE.Group();
    inner.position.set(-7, 0, 9);
    inner.rotation.y = 1;
    inner.add(box(1, 0, 1));
    root.add(inner);
    root.updateWorldMatrix(true, true);

    const objects: THREE.Object3D[] = [];
    root.traverse((o) => objects.push(o));
    const before = objects.map((o) => o.matrixWorld.clone());
    const parents = objects.map((o) => o.parent);

    compileStatic(root, { name: 'source' });

    objects.forEach((o, i) => {
      expect(o.matrixWorld.equals(before[i])).toBe(true);
      expect(o.parent).toBe(parents[i]);
    });
  });

  it('puts meshes 300 m apart in different cells', () => {
    const out = compileStatic(subtree(box(0, 0, 0), box(300, 0, 0)), { name: 'cells', cell: 128 });
    expect(out.batches.length).toBe(2);
    expect(out.batches[0].cx).not.toBe(out.batches[1].cx);
  });

  it('gives the same batches and stats when run twice on one subtree', () => {
    const root = subtree(box(0, 0, 0), box(300, 0, 0), sphere(5, 0, 5), box(0, 0, 40, mat(0xaa4444)));
    const first = compileStatic(root, { name: 'twice' });
    const second = compileStatic(root, { name: 'twice' });
    expect(second.batches.length).toBe(first.batches.length);
    expect(second.batches.map((b) => b.object.name)).toEqual(first.batches.map((b) => b.object.name));
    expect(second.stats).toEqual(first.stats);
  });
});
