// FX07 (D8, G1#10): the Double Pot before it tops out (W05): a tower crane on the east pot and scaffold on the top two
// floors, shown while W05 is off (registerWorldState). W05's own dressing (banner, lit windows) is rows/estates.ts.
// Both stand on the east half's roof (the tower roof, inside the pot's rim); no colliders.
import * as THREE from 'three';
import { buildPrefab, buildStaticPrefabs, type StaticPrefabPlacement } from '@lawn/prefabs';
import { DOUBLE_POT_RIM_ABOVE, MEGA_BLOCK, doublePotTop } from '../../city/megaBlock';
import { registerWorldState } from '../registry';

/** Scaffold bays are drawn 2 m; at 0.8 each is 1.6 m wide, 1.6 m tall and 0.4 m deep (kept off the road beside the pavement). */
const BAY = 0.8;
const BAY_M = 2 * BAY;
/** Bay centre this far outside the tower facade: past the rim (3.6 m) and short of the road (4 m pavement). */
const BAY_OFF = 3.78;
const ROWS = 4;

registerWorldState('double-pot-before-W05', (isOn) => !isOn('W05'), () => {
  const root = new THREE.Group();
  root.name = 'world-state-double-pot-before-W05';
  const top = doublePotTop();
  if (top === 0) return { root }; // no Double Pot in this world
  const roofY = top - DOUBLE_POT_RIM_ABOVE;
  const { east } = MEGA_BLOCK;
  const cx = (east.minX + east.maxX) / 2, cz = (east.minZ + east.maxZ) / 2;
  const hx = (east.maxX - east.minX) / 2, hz = (east.maxZ - east.minZ) / 2;

  // Scaffold round the top floors on the south, north and east faces (the west face is the tunnel's, over the slab).
  const bays: StaticPrefabPlacement[] = [];
  const nx = Math.floor((2 * hx) / BAY_M), nz = Math.floor((2 * hz) / BAY_M);
  for (let row = 0; row < ROWS; row++) {
    const y = roofY - ROWS * BAY_M + row * BAY_M;
    for (let i = 0; i < nx; i++) {
      const x = cx - hx + (2 * hx - nx * BAY_M) / 2 + (i + 0.5) * BAY_M;
      bays.push({ id: 'tower-scaffold', x, y, z: cz + hz + BAY_OFF, yaw: 0, scale: BAY });
      bays.push({ id: 'tower-scaffold', x, y, z: cz - hz - BAY_OFF, yaw: Math.PI, scale: BAY });
    }
    for (let i = 0; i < nz; i++) {
      const z = cz - hz + (2 * hz - nz * BAY_M) / 2 + (i + 0.5) * BAY_M;
      bays.push({ id: 'tower-scaffold', x: cx + hx + BAY_OFF, y, z, yaw: Math.PI / 2, scale: BAY });
    }
  }
  const scaffold = buildStaticPrefabs(bays, { lights: false, name: 'double-pot-scaffold' });
  root.add(scaffold);

  // The tower crane, 1.4 x its drawn size (31 m tall, a 25 m jib), on the roof near the south-east corner; the jib swings.
  const crane = buildPrefab('tower-crane', { scale: 1.4, lights: false });
  crane.position.set(cx + 8, roofY, cz + 10);
  crane.name = 'double-pot-tower-crane';
  root.add(crane);
  const jib = crane.getObjectByName('jib');
  return {
    root,
    update(_dt, t) {
      if (jib) jib.rotation.y = 0.9 + Math.sin(t * 0.12) * 0.9;
    },
  };
});
