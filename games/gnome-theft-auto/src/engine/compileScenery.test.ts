import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { compileSceneryRoots } from './compileScenery';

function boxMesh(size = 1): THREE.Mesh {
  return new THREE.Mesh(new THREE.BoxGeometry(size, size, size), new THREE.MeshStandardMaterial({ color: 0x44aa44 }));
}

function group(x: number, name = ''): THREE.Group {
  const g = new THREE.Group();
  g.name = name;
  g.position.set(x, 0, 0);
  g.add(boxMesh());
  return g;
}

describe('compileSceneryRoots', () => {
  it('counts candidates and skips hidden, named, light and wide children', () => {
    const scene = new THREE.Scene();
    scene.add(group(0), group(300), group(600));
    const hidden = group(900);
    hidden.visible = false;
    const flora = group(-300, 'flora');
    const light = new THREE.AmbientLight();
    const wide = boxMesh(500);
    wide.position.set(0, 0, -900);
    scene.add(hidden, flora, light, wide);
    scene.updateMatrixWorld(true);

    const r = compileSceneryRoots(scene, 0);
    expect(r.candidates).toBe(7);
    expect(r.skipped.hidden).toBe(1);
    expect(r.skipped.named).toBe(1);
    expect(r.skipped.light).toBe(1);
    expect(r.skipped.wide).toBe(1);
    expect(r.compiled).toBe(3);
  });

  it('replaces the compiled groups with batches and keeps the other children in the scene', () => {
    const scene = new THREE.Scene();
    const sources = [group(0), group(300), group(600)];
    scene.add(...sources);
    const hidden = group(900);
    hidden.visible = false;
    const flora = group(-300, 'flora');
    const light = new THREE.AmbientLight();
    scene.add(hidden, flora, light);
    scene.updateMatrixWorld(true);

    compileSceneryRoots(scene, 0);
    const batches = scene.children.filter((c) => c.userData.compiledStatic === true);
    expect(batches.length).toBeGreaterThan(0);
    for (const s of sources) expect(scene.children).not.toContain(s);
    expect(scene.children).toContain(hidden);
    expect(scene.children).toContain(flora);
    expect(scene.children).toContain(light);
  });

  it('reduces scene nodes and keeps triangles for the compiled set', () => {
    const scene = new THREE.Scene();
    scene.add(group(0), group(300), group(600));
    scene.updateMatrixWorld(true);

    const r = compileSceneryRoots(scene, 0);
    expect(r.nodesAfter).toBeLessThan(r.nodesBefore);
    expect(r.trianglesAfter).toBe(r.trianglesBefore);
  });

  it('reattaches a dynamic child with its world position', () => {
    const scene = new THREE.Scene();
    const g = group(0);
    const dyn = boxMesh();
    dyn.position.set(5, 2, 3);
    dyn.userData.dynamic = true;
    g.add(dyn);
    scene.add(g);
    scene.updateMatrixWorld(true);
    const before = new THREE.Vector3();
    dyn.getWorldPosition(before);

    const r = compileSceneryRoots(scene, 0);
    expect(r.kept).toBe(1);
    expect(scene.children).toContain(dyn);
    const after = new THREE.Vector3();
    dyn.getWorldPosition(after);
    expect(after.distanceTo(before)).toBeLessThan(1e-6);
  });

  it('adds batches as meshes that are not frustum culled', () => {
    const scene = new THREE.Scene();
    scene.add(group(0), group(300));
    scene.updateMatrixWorld(true);

    compileSceneryRoots(scene, 0);
    const batches = scene.children.filter((c) => c.userData.compiledStatic === true);
    expect(batches.length).toBeGreaterThan(0);
    for (const b of batches) {
      expect((b as THREE.Mesh).isMesh).toBe(true);
      expect(b.frustumCulled).toBe(false);
    }
  });

  it('skips children before fromIndex', () => {
    const scene = new THREE.Scene();
    const first = group(0);
    scene.add(first, group(300));
    scene.updateMatrixWorld(true);

    const r = compileSceneryRoots(scene, 1);
    expect(r.candidates).toBe(1);
    expect(scene.children).toContain(first);
  });
});
