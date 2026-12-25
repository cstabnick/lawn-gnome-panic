// Scenery props placed from the paint file (E1-areas.md V5). Most props are merged into one static batch; the lawn
// sprinkler and the lookout pinwheel are built alone so they can move; sprinkler pits show only near the carrier.
import * as THREE from 'three';
import type { PropDef } from '@lawn/level';
import { buildPrefab, buildStaticPrefabs, getPrefab, type StaticPrefabPlacement, type Swatch } from '@lawn/prefabs';
import { flatLayer, LAYER } from '@lawn/depth';
import paintJson from '../data/far-beds-1.paint.json';
import { SPRINKLER } from '../config';
import type { ViewCtx, ViewSystem } from './types';

// Local tuning: how close the carrier must be to see a sprinkler head or a pit, and the spray's look.
const NEAR = 4;                 // m
const PIT_R = 0.4;              // m, same as the rule's pit radius
const SPRAY_PTS = 14;           // white points along the spray
const SPIN_IDLE = 1.2;          // rad/s, pinwheel in still air
const SPIN_GUST = 6;            // extra rad/s at full gust

const SPRINKLER_IDS = new Set(['lawn-sprinkler', 'sprinkler-head']);
const PINWHEEL_ID = 'lookout-pinwheel';

type PaintProp = PropDef & { tiltZ?: number };
const pits = (paintJson as { pits: number[][] }).pits;

export function createProps(v: ViewCtx, props: PropDef[]): ViewSystem {
  const known: PropDef[] = [];
  const unknown = new Set<string>();
  for (const p of props) {
    if (getPrefab(p.prefab)) known.push(p);
    else unknown.add(p.prefab);
  }
  if (unknown.size > 0) console.info('[props] prefabs not in the catalog yet, skipped:', [...unknown].join(', '));

  const groupRoot = new THREE.Group();
  groupRoot.name = 'scenery-props';
  v.scene.add(groupRoot);

  const placements: StaticPrefabPlacement[] = [];
  const sprinklers: { root: THREE.Object3D; head: THREE.Object3D; prop: PropDef }[] = [];
  const pinwheels: THREE.Object3D[] = [];
  const tint = (p: PropDef) => (p.tint ? (p.tint as Swatch) : undefined);

  for (const p of known) {
    const tiltZ = (p as PaintProp).tiltZ;
    const isSprinkler = SPRINKLER_IDS.has(p.prefab);
    const isPinwheel = p.prefab === PINWHEEL_ID;
    if (isSprinkler || isPinwheel || tiltZ !== undefined) {
      const obj = buildPrefab(p.prefab, { scale: p.scale ?? 1, tint: tint(p) });
      obj.position.set(p.x, v.terrain.heightAt(p.x, p.z), p.z);
      obj.rotation.order = 'YXZ';
      obj.rotation.set(0, p.rot ?? 0, tiltZ ?? 0);
      groupRoot.add(obj);
      if (isSprinkler) {
        // the head is the named pivot 'head' when the prefab has one; otherwise the whole prefab turns
        const head = obj.getObjectByName('head') ?? obj;
        sprinklers.push({ root: obj, head, prop: p });
      } else if (isPinwheel) {
        pinwheels.push(obj.getObjectByName('rotor') ?? obj);
      }
      continue;
    }
    placements.push({
      id: p.prefab,
      x: p.x,
      y: v.terrain.heightAt(p.x, p.z),
      z: p.z,
      yaw: p.rot ?? 0,
      scale: p.scale ?? 1,
      tint: tint(p),
    });
  }

  const batch = buildStaticPrefabs(placements, { name: 'scenery-props-batch' });
  batch.userData.camBlock = true;
  groupRoot.add(batch);

  // sprinkler pits: a dark ring on the ground, shown only near the carrier
  const pitMat = new THREE.MeshBasicMaterial({ color: 0x2b2118, transparent: true, opacity: 0.8, depthWrite: false });
  flatLayer(pitMat, LAYER.decal);
  const pitMeshes: THREE.Mesh[] = [];
  for (const [x, z] of pits as [number, number][]) {
    const m = new THREE.Mesh(new THREE.CircleGeometry(PIT_R, 16).rotateX(-Math.PI / 2), pitMat);
    m.position.set(x, v.terrain.heightAt(x, z) + 0.02, z);
    m.visible = false;
    groupRoot.add(m);
    pitMeshes.push(m);
  }

  // spray: white points on a short arc from the lawn sprinkler, shown while it is on and near the carrier
  const sprayGeo = new THREE.BufferGeometry();
  sprayGeo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(SPRAY_PTS * 3), 3));
  const sprayMat = new THREE.PointsMaterial({ color: 0xffffff, size: 0.14, transparent: true, opacity: 0.9, depthWrite: false });
  const spray = new THREE.Points(sprayGeo, sprayMat);
  spray.visible = false;
  groupRoot.add(spray);
  const sprayPos = sprayGeo.getAttribute('position') as THREE.BufferAttribute;

  return {
    update(dt: number) {
      const t = v.sim.t;
      const cx = v.sim.carrier.pos[0];
      const cz = v.sim.carrier.pos[2];
      // same phase as rules/wet.ts sprinklerAt: the spray sweeps its arc during the on-time
      const S = SPRINKLER;
      const ph = t - Math.floor(t / S.period) * S.period;
      const on = ph < S.on;
      const sprayYaw = -S.arc / 2 + S.arc * (ph / S.on);

      for (const s of sprinklers) {
        // sprinkler heads show only near the carrier; the lawn sprinkler base always shows
        if (s.prop.prefab === 'sprinkler-head') {
          s.root.visible = (s.prop.x - cx) ** 2 + (s.prop.z - cz) ** 2 <= NEAR * NEAR;
        }
        if (on) s.head.rotation.y = sprayYaw - (s.prop.rot ?? 0);
      }
      for (const r of pinwheels) {
        r.rotation.z += dt * (SPIN_IDLE + SPIN_GUST * v.sim.env.gust);
      }

      for (const m of pitMeshes) {
        m.visible = (m.position.x - cx) ** 2 + (m.position.z - cz) ** 2 <= NEAR * NEAR;
      }

      const sx = SPRINKLER.x;
      const sz = SPRINKLER.z;
      spray.visible = on && (sx - cx) ** 2 + (sz - cz) ** 2 <= NEAR * NEAR;
      if (spray.visible) {
        for (let i = 0; i < SPRAY_PTS; i++) {
          const f = (i + 1) / SPRAY_PTS;
          const dist = S.r * 0.5 * f;
          const yaw = sprayYaw + Math.sin(i * 1.7) * 0.08;
          sprayPos.setXYZ(i, sx + Math.sin(yaw) * dist, 0.6 - 0.5 * f + v.terrain.heightAt(sx, sz), sz + Math.cos(yaw) * dist);
        }
        sprayPos.needsUpdate = true;
      }

    },
  };
}
