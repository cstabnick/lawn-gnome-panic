// Baked crowds (FX10): gnomes that stand still in a queue, posed once and merged into ONE vertex-coloured mesh, so a
// queue of fifteen costs one draw call (and one shadow call) instead of about a hundred. Each member is a real
// @lawn/gnome model in an idle pose (anim/), with the pose's hand prop (a newspaper, a cup, a phone) baked in.
// They do not move or talk: give a queue one or two live residents (AmbientGnomeDef) for the bubbles.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createGnomeModel, type GnomeLook } from '@lawn/gnome';
import { createAnimator } from '../anim/animator';
import { gnomeState } from '../npc/gnomes';
import { heightAt } from '../terrain/terrain';

export interface CrowdMember {
  x: number;
  z: number;
  /** Facing (three.js rotation.y: 0 = +z). */
  yaw: number;
  look?: Partial<GnomeLook>;
  /** An anim row id (anim/*.ts: 'read', 'check-watch', 'tap-foot', 'wait-bus', 'sip-drink', 'phone-call', 'yawn',
   *  'cross-arms', 'sit-ground', 'eat-snack', 'gossip', ...). Default: stands still. */
  idle?: string;
  /** Seconds into the idle loop (vary it so two gnomes in the same pose are not in step). Default 0.6. */
  t?: number;
  /** Absolute feet y. Default: the ground. */
  y?: number;
  /** Sitting (the legs fold forward): for a picnic in the line, pair with idle 'sit-ground'. */
  sit?: boolean;
}

export const CROWD_BASE_LOOK: GnomeLook = {
  hat: 0x1f2a44,
  shirt: 0xf5efe4,
  pants: 0x2c3e50,
  skin: 0xf1c27d,
  boots: 0x222222,
  beard: null,
  hair: null,
  freckles: false,
  dress: false,
  glasses: false,
  bowlCut: null,
};

/** Continental looks (navy, claret, bottle green, cream, blue): pick by index. */
export const CONTINENTAL_CROWD_LOOKS: readonly Partial<GnomeLook>[] = [
  { hat: 0x1f2a44, shirt: 0xf5efe4, skin: 0xf1c27d, beard: 0xdddddd },
  { hat: 0x7a1f2b, shirt: 0x1f4f8f, skin: 0xe0ac69 },
  { hat: 0x2e4a2e, shirt: 0xf5efe4, skin: 0x8d5524, glasses: true },
  { hat: 0x1f2a44, shirt: 0x1f4f8f, skin: 0xc68642, beard: 0x5a4632 },
  { hat: 0x7a1f2b, shirt: 0xf5efe4, skin: 0xffdbac, dress: true, hair: { color: 0x6b3a1e, style: 'bun' } },
  { hat: 0x2e4a2e, shirt: 0x1f4f8f, skin: 0x5c3a21, beard: 0x222222 },
  { hat: 0xb8860b, shirt: 0x7a1f2b, skin: 0xf1c27d, glasses: true },
  { hat: 0x1f2a44, shirt: 0xc9b99b, skin: 0xe0ac69, dress: true, hair: { color: 0x2b1d12, style: 'long' } },
  { hat: 0x5a3e6e, shirt: 0xf5efe4, skin: 0xc68642, beard: 0xbbbbbb },
];

const _col = new THREE.Color();

/** One mesh's geometry in world space with only position, normal and a colour attribute (from the material). */
function flatten(mesh: THREE.Mesh): THREE.BufferGeometry | null {
  const mat = mesh.material;
  if (Array.isArray(mat)) return null;
  const m = mat as THREE.MeshStandardMaterial;
  if (m.transparent && m.opacity < 0.5) return null; // glasses lenses, alpha rails
  let g = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
  const hadColor = !!g.getAttribute('color') && m.vertexColors;
  for (const name of Object.keys(g.attributes)) {
    if (name !== 'position' && name !== 'normal' && !(name === 'color' && hadColor)) g.deleteAttribute(name);
  }
  if (!g.getAttribute('normal')) g.computeVertexNormals();
  const n = g.getAttribute('position').count;
  const tint = m.color ?? _col.set(0xffffff);
  if (!hadColor) {
    const c = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { c[i * 3] = tint.r; c[i * 3 + 1] = tint.g; c[i * 3 + 2] = tint.b; }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  } else {
    // Vertex colours times the material colour (white for the gnome's own material), as itemSize 3.
    const src = g.getAttribute('color');
    const c = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { c[i * 3] = src.getX(i) * tint.r; c[i * 3 + 1] = src.getY(i) * tint.g; c[i * 3 + 2] = src.getZ(i) * tint.b; }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  }
  g = g.applyMatrix4(mesh.matrixWorld);
  return g;
}

/**
 * Pose every member and merge them into one mesh (vertex colours, casts and receives shadows). Returns null for an
 * empty list. Add it to the scene yourself; toggle `visible` to show or hide the whole crowd. No DOM needed.
 */
export function bakeGnomeCrowd(members: readonly CrowdMember[], name = 'pl-crowd'): THREE.Mesh | null {
  const parts: THREE.BufferGeometry[] = [];
  for (const m of members) {
    const look: GnomeLook = { ...CROWD_BASE_LOOK, ...(m.look ?? {}) };
    const model = createGnomeModel(look);
    const y = m.y ?? heightAt(m.x, m.z);
    model.update(gnomeState(m.x, y, m.z, m.yaw, 0, m.sit === true), 1);
    if (m.idle) {
      const anim = createAnimator();
      if (anim.play(m.idle, { loop: true, offset: m.t ?? 0.6 })) anim.apply(model, 1);
    }
    model.object.updateMatrixWorld(true);
    model.object.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh || !o.visible) return;
      const g = flatten(mesh);
      if (g) parts.push(g);
    });
  }
  if (!parts.length) return null;
  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  if (!merged) return null;
  merged.computeBoundingSphere();
  merged.computeBoundingBox();
  const mesh = new THREE.Mesh(merged, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }));
  mesh.name = name;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}
