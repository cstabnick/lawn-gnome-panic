// Hand-placed props from the region documents, the windsock and the dew barrels: moved verbatim from biomes.ts (epic 6).
import * as THREE from 'three';
import { REGION_IDS, REGIONS, GtaProp, Region } from '../levels';
import { DewBarrel } from '../../types';
import { heightAt, withGround } from '../../terrain/terrain';
import { placeOnGround } from '../../terrain/terrainMesh';
import { roundBox } from '../../vehicle/collide';
import { buildPrefab } from '@lawn/prefabs';
import { Batches, Batch, measure, shadowed, boxAt, sitable } from './geom';
import { ScatterCtx } from './ctx';

export interface PropState {
  banners: THREE.Group[];
  dewBarrels: DewBarrel[];
  sock: THREE.Object3D | null;
}

/** Places the hand-placed props of every region (region then document order); fills `props`. */
export function placeProps(ctx: ScatterCtx, batches: Batches, props: PropState): void {
  const { scene, boxes, addBox } = ctx;
  const { banners, dewBarrels } = props;
  const placeDewBarrel = (x: number, z: number, s: number, yaw: number): void => {
    const m = measure('gta-dew-barrel', s, yaw);
    const mesh = buildPrefab('gta-dew-barrel', { lights: false });
    mesh.scale.setScalar(s);
    placeOnGround(mesh, x, z);
    mesh.rotation.y = yaw;
    scene.add(mesh);
    boxes.push(boxAt({ minX: x + m.ox - m.hw, maxX: x + m.ox + m.hw, minZ: z + m.oz - m.hd, maxZ: z + m.oz + m.hd }, m.h));
    dewBarrels.push({ x, y: heightAt(x, z) + 0.6, z, mesh, blown: false });
  };

  const batchByName: Record<string, Batch> = {
    'desert-scenery': batches.desert, 'forest-scenery': batches.forest, 'tundra-scenery': batches.tundra, 'farm-scenery': batches.farm,
    'highland-scenery': batches.highland, 'coast-scenery': batches.coast, 'campus-scenery': batches.campus, 'estate-scenery': batches.estate,
    'continental-scenery': batches.continental, 'preserve-scenery': batches.preserve,
  };
  /** A hand-placed prefab from a region document. x, z is the prefab's origin (not its footprint centre). */
  const placeProp = (region: Region, p: GtaProp): void => {
    if (p.prefab === 'team-banner') {
      const b = shadowed(buildPrefab('team-banner', { lights: false, ...(p.tint ? { tint: parseInt(p.tint.slice(1), 16) } : {}) }));
      b.scale.setScalar(p.scale ?? 1);
      placeOnGround(b, p.x, p.z);
      b.rotation.y = p.rot ?? 0;
      scene.add(b);
      banners.push(b as THREE.Group);
      // The pole is solid (the flag is not): a small round collider on it, the pole's own width.
      addBox(roundBox(p.x, p.z, 0.1, new THREE.Box3().setFromObject(b).max.y));
      return;
    }
    if (p.prefab === 'windsock') {
      const w = shadowed(buildPrefab('windsock', { lights: false }));
      w.scale.setScalar(p.scale ?? 1);
      placeOnGround(w, p.x, p.z);
      w.rotation.y = p.rot ?? 0;
      scene.add(w);
      props.sock = w.getObjectByName('sock') ?? null;
      return;
    }
    if (p.prefab === 'gta-dew-barrel') { placeDewBarrel(p.x, p.z, p.scale ?? 1, p.rot ?? 0); return; }
    const batch = region.data.batch ? batchByName[region.data.batch] : undefined;
    if (!batch) throw new Error(`biomes: region ${region.id} has no scenery batch for prop ${p.prefab}`);
    const m = measure(p.prefab, p.scale ?? 1, p.rot ?? 0);
    // A solid prop whose collider is building-sized must stand on level ground: on a slope it is skipped (its spot is fixed).
    if (!sitable(m, { x: p.x - m.ox, z: p.z - m.oz }, !!p.solid)) return;
    batch.push(withGround({ id: m.id, x: p.x, z: p.z, yaw: m.yaw, scale: m.s }));
    if (p.solid) {
      const cx = p.x - m.ox, cz = p.z - m.oz;
      addBox(boxAt({ minX: cx - m.hw, maxX: cx + m.hw, minZ: cz - m.hd, maxZ: cz + m.hd }, m.h));
    }
  };
  for (const id of REGION_IDS) for (const p of REGIONS[id].props) placeProp(REGIONS[id], p);
}
