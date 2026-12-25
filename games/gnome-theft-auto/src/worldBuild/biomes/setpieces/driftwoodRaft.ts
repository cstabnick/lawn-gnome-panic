// 4c (raft). Driftwood's turf-raft in the east canal channel (its message bottle is a prop).
// The raft floats on the canal: its base (0.045 above the ground) is moved to 0.05 below the water surface. addWorld
// lifts geometry onto the carved bed, so the shift is measured from the bed under the raft's centre (dy); the
// collider's top moves with it. Keeps today's heights where there is no water.
// Setpiece builder "driftwood-raft": moved verbatim from biomes.ts (epic 6).
import * as THREE from 'three';
import { WorldMarker } from '../../levels';
import { heightAt, waterAt } from '../../../terrain/terrain';
import { boxGeo, cylGeo } from '../geom';
import { ScatterCtx } from '../ctx';

export function buildDriftwoodRaft(ctx: ScatterCtx, m: WorldMarker): void {
  const { addSafeBox, addWorld } = ctx;
  const drx = m.x, drz = m.z;
  const surface = waterAt(drx, drz)?.surface;
  const dy = surface == null ? 0 : surface - 0.05 - 0.045 - heightAt(drx, drz);
  addWorld([
    boxGeo(5.2, 0.35, 3.2, drx, 0.22 + dy, drz, 0.18),
    cylGeo(0.1, 0.12, 3.8, 8, drx - 0.5, 2.1 + dy, drz),
    boxGeo(0.15, 0.15, 2.2, drx - 0.5, 3.3 + dy, drz, 0.18),
  ], new THREE.MeshStandardMaterial({ color: 0x8d6741, roughness: 0.9 }));
  addWorld([
    boxGeo(4.4, 0.16, 2.5, drx, 0.44 + dy, drz, 0.18),
  ], new THREE.MeshStandardMaterial({ color: 0x5ca64c, roughness: 0.95 }));
  addWorld([
    boxGeo(0.08, 1.8, 1.8, drx - 0.4, 2.6 + dy, drz, 0.3),
  ], new THREE.MeshStandardMaterial({ color: 0xd9cbb0, roughness: 0.95 }));
  // Collider = the deck (5.2 x 3.0), not the mast's reach. The marker sits in a pocket against the north bank, so ~6 m
  // of the ~9 m channel stays open for boats (L24).
  addSafeBox({ minX: drx - 2.6, maxX: drx + 2.6, minZ: drz - 1.5, maxZ: drz + 1.5, h: 3.8 + dy });
}
