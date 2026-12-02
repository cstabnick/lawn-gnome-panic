// Shared set dressing for the shots: sky, light, clouds, ground, road, and the hero gnome.
// Small on purpose: each shot module builds its own scene from these plus @lawn/prefabs.
import * as THREE from 'three';
import { createGnomeModel, type GnomeLook, type GnomeModel } from '@lawn/gnome';
import { flatLayer, LAYER } from '@lawn/depth';

/** A huge inside-out sphere with a vertical gradient from `bottom` (horizon) to `top` (zenith). Also sets scene.background. */
export function skyDome(scene: THREE.Scene, top: number, bottom: number): THREE.Mesh {
  const geo = new THREE.SphereGeometry(900, 24, 16);
  const colors: number[] = [];
  const t = new THREE.Color(top);
  const b = new THREE.Color(bottom);
  const c = new THREE.Color();
  const pos = geo.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const k = THREE.MathUtils.clamp(pos.getY(i) / 900, -0.2, 1);
    c.copy(b).lerp(t, Math.max(0, k) ** 0.6);
    colors.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }));
  mesh.renderOrder = -1;
  scene.add(mesh);
  scene.background = b;
  return mesh;
}

/** A hemisphere fill plus one sun. `sunDir` points from the sun toward the scene origin's opposite (i.e. the sun's position). */
export function addLights(
  scene: THREE.Scene,
  opts: { sky?: number; ground?: number; sun?: number; sunIntensity?: number; sunDir?: THREE.Vector3 } = {},
): THREE.DirectionalLight {
  scene.add(new THREE.HemisphereLight(opts.sky ?? 0xcfe8ff, opts.ground ?? 0x5a7a3a, 1.1));
  const sun = new THREE.DirectionalLight(opts.sun ?? 0xffffff, opts.sunIntensity ?? 2.2);
  sun.position.copy(opts.sunDir ?? new THREE.Vector3(40, 80, 30));
  scene.add(sun);
  return sun;
}

const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, flatShading: true });
/** A fluffy cloud of 5-8 white puffs about `size` wide, centred on the group origin. Deterministic for a seed. */
export function cloud(size: number, seed = 1): THREE.Group {
  const g = new THREE.Group();
  let s = seed * 9301 + 49297;
  const rnd = (): number => ((s = (s * 9301 + 49297) % 233280) / 233280);
  const n = 5 + Math.floor(rnd() * 4);
  for (let i = 0; i < n; i++) {
    const r = size * (0.18 + rnd() * 0.16);
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), cloudMat);
    m.position.set((rnd() - 0.5) * size, (rnd() - 0.3) * size * 0.25, (rnd() - 0.5) * size * 0.45);
    m.scale.y = 0.7;
    g.add(m);
  }
  return g;
}

/** A flat square of ground, `size` metres across at y = 0, on the ground draw layer. */
export function ground(scene: THREE.Scene, color: number, size = 600): THREE.Mesh {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(size, size),
    flatLayer(new THREE.MeshStandardMaterial({ color, roughness: 1 }), LAYER.ground),
  );
  m.rotation.x = -Math.PI / 2;
  scene.add(m);
  return m;
}

/**
 * A straight asphalt road along z from -length/2 to +length/2, `width` wide, centred on x = 0, with a dashed centre line.
 * Road and marking sit on their own draw layers (no z-fighting with the ground).
 */
export function road(scene: THREE.Scene, length = 800, width = 8): THREE.Group {
  const g = new THREE.Group();
  const asphalt = new THREE.Mesh(
    new THREE.PlaneGeometry(width, length),
    flatLayer(new THREE.MeshStandardMaterial({ color: 0x3a3a40, roughness: 0.95 }), LAYER.road),
  );
  asphalt.rotation.x = -Math.PI / 2;
  g.add(asphalt);
  const dashMat = flatLayer(new THREE.MeshBasicMaterial({ color: 0xf2e9c8 }), LAYER.marking);
  const dashGeo = new THREE.PlaneGeometry(0.18, 2);
  for (let z = -length / 2; z < length / 2; z += 5) {
    const d = new THREE.Mesh(dashGeo, dashMat);
    d.rotation.x = -Math.PI / 2;
    d.position.z = z;
    g.add(d);
  }
  scene.add(g);
  return g;
}

/** The hero: the player's gnome. Stands with its feet at the origin, facing +z. Pose it through model.arms/legs/rig. */
export function heroGnome(look: GnomeLook): GnomeModel {
  return createGnomeModel(look);
}

/** Smooth 0..1 ease. */
export const ease = (x: number): number => {
  const k = THREE.MathUtils.clamp(x, 0, 1);
  return k * k * (3 - 2 * k);
};
