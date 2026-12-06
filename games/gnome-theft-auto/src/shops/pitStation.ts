// Speedway Pit Glaze (W4-5): a pit-stop Glaze station beside the Speedway pit bay. Same staff and quips as Pay 'n' Glaze.
// A prop booth, not a building: a counter with no door (open on the street side), a neon sign, a crate and barrel.
import * as THREE from 'three';
import { buildPrefab, getPrefab } from '@lawn/prefabs';
import { SPEEDWAY_GLAZE } from '../raceTrack/track';
import { staffOf, shopWorld, talkLine } from './staff';
import { SHOP_QUIPS, type ShopQuips } from './quips';
import type { ShopStaff } from './types';

export interface PitStation {
  id: 'speedway-pit-glaze';
  name: string;
  shop: 'pay-n-glaze';
  site: { x: number; z: number; yaw: number };
  staff: ShopStaff;
  quips: ShopQuips;
  prefabs: readonly string[];
  /** Interaction radius from the counter, metres. */
  radius: number;
}

export const PIT_STATION: PitStation = {
  id: 'speedway-pit-glaze',
  name: 'Speedway Pit Glaze',
  shop: 'pay-n-glaze',
  // Beside the pit bay (bay radius 7 m), so the counter sits clear of the bay's edge.
  site: { x: SPEEDWAY_GLAZE.x + 9, z: SPEEDWAY_GLAZE.z, yaw: SPEEDWAY_GLAZE.yaw },
  staff: staffOf('pay-n-glaze'),
  quips: SHOP_QUIPS['pay-n-glaze'],
  prefabs: ['counter', 'neon-sign', 'crate', 'barrel'],
  radius: 2.5,
};

/** A prefab instance with shadows on, or null when the id does not resolve. */
function prefab(id: string): THREE.Group | null {
  if (!getPrefab(id)) return null;
  const g = buildPrefab(id);
  g.traverse((o) => {
    if (o instanceof THREE.Mesh) { o.castShadow = true; o.receiveShadow = true; }
  });
  return g;
}

/**
 * Builds the booth at PIT_STATION.site. Local frame: the counter stands at the origin, the street lies toward +z,
 * the neon sign hangs above and behind the counter, and the crate with the barrel stacked on it sits to the side.
 */
export function buildPitStation(scene: THREE.Scene, y: number): THREE.Group {
  const group = new THREE.Group();
  group.name = 'pit-station';
  group.position.set(PIT_STATION.site.x, y, PIT_STATION.site.z);
  group.rotation.y = PIT_STATION.site.yaw;
  scene.add(group);

  const counter = prefab('counter');
  if (counter) group.add(counter);

  const sign = prefab('neon-sign');
  if (sign) {
    sign.position.set(0, 2.2, -0.4);
    group.add(sign);
  }

  // Stack the barrel on the crate lid. Both heights are measured before the parts join the group, so the
  // boxes are in the group's own frame (the group's y is not part of them).
  const crate = prefab('crate');
  if (crate) {
    crate.position.set(-1.3, 0, -0.5);
    const crateTop = new THREE.Box3().setFromObject(crate).max.y;
    group.add(crate);
    const barrel = prefab('barrel');
    if (barrel) {
      const base = new THREE.Box3().setFromObject(barrel).min.y;
      barrel.position.set(-1.3, crateTop - base, -0.5);
      group.add(barrel);
    }
  }

  return group;
}

/** The line the station's staff say now: talkLine('pay-n-glaze', shopWorld()). */
export function pitStationTalk(): string {
  return talkLine('pay-n-glaze', shopWorld());
}
