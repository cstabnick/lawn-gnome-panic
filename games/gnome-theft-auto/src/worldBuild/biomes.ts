// The four biomes around Turfton (desert, forest, tundra, farmland), Fort Sandpit and the airfield (issue 1I).
// world.ts owns the ground meshes, the city and the highways; this module builds what stands on the biome ground.
// Hand-placed things (props, setpieces, barrels, banners, the windsock, walk points, reserved zones) come from the
// region documents in src/data/levels/ through levels.ts. The scatter is a seeded generator per region: each one
// continues the PRNG stream from its document's base.seed, and nothing else draws random numbers.
// The shared scatter state and helpers are in ./biomes/ctx.ts; the scatters, setpieces and fence are under ./biomes/.
import * as THREE from 'three';
import { AIRFIELD, BASE, COLORS } from '../config';
import { markersOf, RegionId, WorldMarker } from './levels';
import { reservedRects } from './sites';
import { Box, DewBarrel, ParkedSpot } from '../types';
import { addGroundToGeometry, placeOnGround } from '../terrain/terrainMesh';
import { buildStaticCells } from '../engine/cull';
import { LAYER, flatLayer } from '@lawn/depth';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Batches, Rect, Batch, H, GROW, rectOf, growRect, boxAt } from './biomes/geom';
import { ScatterCtx, noRandom, createScatterCtx } from './biomes/ctx';
import { buildCompostHeap } from './biomes/setpieces/compostHeap';
import { buildUnmowedRing } from './biomes/setpieces/unmowedRing';
import { buildChapelVan } from './biomes/setpieces/chapelVan';
import { buildTallHousePorch } from './biomes/setpieces/tallHousePorch';
import { buildBirdbathBasin } from './biomes/setpieces/birdbathBasin';
import { buildKilnShrine } from './biomes/setpieces/kilnShrine';
import { buildLeyRamp } from './biomes/setpieces/leyRamp';
import { buildGrannyFarm } from './biomes/setpieces/grannyFarm';
import { buildBiscuitsNap } from './biomes/setpieces/biscuitsNap';
import { buildDrainageCanal } from './biomes/setpieces/drainageCanal';
import { buildBrendaThrone } from './biomes/setpieces/brendaThrone';
import { buildDriftwoodRaft } from './biomes/setpieces/driftwoodRaft';
import { buildKnotHole } from './biomes/setpieces/knotHole';
import { buildDewStation } from './biomes/setpieces/dewStation';
import { PropState, placeProps } from './biomes/props';
import { buildFence } from './biomes/fence';
import { buildDesert } from './biomes/desert';
import { buildForest } from './biomes/forest';
import { buildTundra } from './biomes/tundra';
import { buildFarmland } from './biomes/farmland';
import { scatterOuterRing } from './biomes/outerRing';
import { buildBands } from './biomes/bands';

export interface BiomeBuild {
  /** Static colliders of everything built here (tree trunks, rocks, fort walls, hangars, cabins...). */
  boxes: Box[];
  /** Places pedestrians wander between (villages, the fort yard, farm yards). Never inside a box. */
  walkPoints: { x: number; z: number }[];
  /** Empty mowers to steal, kerb-side or yard-side in the biomes (not the planes: those are AIRFIELD.planeSpots). */
  parked: ParkedSpot[];
  /** Shootable Black Dew barrels placed in biomes. */
  dewBarrels: DewBarrel[];
  /** Footprints of the mowable plants placed without a collider (flora takes them): later builders keep colliders off them. */
  softPlants: Rect[];
  /** Every scattered tree as built: region, spot, final scale and height in metres (`drawnHeight` is before the region's variation). */
  trees: { id: string; region: RegionId; x: number; z: number; scale: number; height: number; drawnHeight: number }[];
  /** Animate scenery (banners, windsock). Called every frame by world.update. */
  update(dt: number): void;
}

const WALL_T = 1.5;

/** Axis-aligned bounds of the airfield's runway (length along yaw, width across). */
const AF_HX = Math.abs(Math.sin(AIRFIELD.yaw)) * AIRFIELD.length / 2 + Math.abs(Math.cos(AIRFIELD.yaw)) * AIRFIELD.width / 2;
const AF_HZ = Math.abs(Math.cos(AIRFIELD.yaw)) * AIRFIELD.length / 2 + Math.abs(Math.sin(AIRFIELD.yaw)) * AIRFIELD.width / 2;

export function buildBiomes(scene: THREE.Scene): BiomeBuild {
  const ctx = createScatterCtx(scene);
  const { boxes, softPlants, walkPoints, parked, reserved, treeLog, steamPuffs, flickers, addBox, tree, walk, startOuter } = ctx;
  const batches: Batches = {
    desert: [], forest: [], tundra: [], farm: [], highland: [], coast: [], campus: [], estate: [], continental: [], preserve: [],
  };
  // ============================================================================================================
  // Reserve the fixed zones first, so nothing scattered lands on them.
  // ============================================================================================================
  reserved.push(growRect({ minX: BASE.minX, maxX: BASE.maxX, minZ: BASE.minZ, maxZ: BASE.maxZ }, GROW));
  reserved.push(growRect(rectOf(AIRFIELD.x, AIRFIELD.z, AF_HX, AF_HZ), GROW));
  const planeX = AIRFIELD.planeSpots.map((p) => p.x);
  const planeZ = AIRFIELD.planeSpots.map((p) => p.z);
  const apron: Rect = {
    minX: Math.min(...planeX) - 8, maxX: Math.max(...planeX) + 8,
    minZ: Math.min(...planeZ) - 8, maxZ: Math.max(...planeZ) + 8,
  };
  reserved.push(growRect(apron, GROW));
  // Outer-biome landmark zones: reserved upfront so villages, ponds, farms and random clutter never spawn inside them.
  // Every reserve marker and every slot (sites.ts): later epics' ground stays clear.
  for (const r of reservedRects()) reserved.push({ minX: r.minX, maxX: r.maxX, minZ: r.minZ, maxZ: r.maxZ });
  // ============================================================================================================
  // Fort Sandpit (desert)
  // ============================================================================================================
  const fortFloor = new THREE.Mesh(
    addGroundToGeometry(new THREE.PlaneGeometry(BASE.maxX - BASE.minX, BASE.maxZ - BASE.minZ)
      .rotateX(-Math.PI / 2)
      .translate((BASE.minX + BASE.maxX) / 2, 0.015, (BASE.minZ + BASE.maxZ) / 2)),
    flatLayer(new THREE.MeshStandardMaterial({ color: COLORS.sand }), LAYER.area),
  );
  fortFloor.receiveShadow = true;
  scene.add(fortFloor);

  // Sandbag walls: tiled with sandbag-wall prefabs, one box per straight run. Runs are axis-aligned.
  const wallH = BASE.wallHeight;
  const wallRun = (x0: number, z0: number, x1: number, z1: number): void => {
    const alongX = z0 === z1;
    const r: Rect = alongX
      ? { minX: x0, maxX: x1, minZ: z0 - WALL_T / 2, maxZ: z0 + WALL_T / 2 }
      : { minX: x0 - WALL_T / 2, maxX: x0 + WALL_T / 2, minZ: z0, maxZ: z1 };
    addBox(boxAt(r, wallH));
  };
  const gateL = BASE.gateX - BASE.gateWidth / 2;
  const gateR = BASE.gateX + BASE.gateWidth / 2;
  wallRun(BASE.minX, BASE.minZ, BASE.maxX, BASE.minZ);   // south
  wallRun(BASE.minX, BASE.maxZ, gateL, BASE.maxZ);       // north, west of the gate
  wallRun(gateR, BASE.maxZ, BASE.maxX, BASE.maxZ);       // north, east of the gate
  wallRun(BASE.minX, BASE.minZ, BASE.minX, BASE.maxZ);   // west
  wallRun(BASE.maxX, BASE.minZ, BASE.maxX, BASE.maxZ);   // east

  // The Whirligig pad: a dark disc and a yellow ring. Drawn as plain meshes (it is a pad, not a prop).
  const pad = new THREE.Mesh(
    new THREE.CylinderGeometry(5, 5, 0.06, 40),
    flatLayer(new THREE.MeshStandardMaterial({ color: 0x3a3d42 }), LAYER.road),
  );
  placeOnGround(pad, BASE.padX, BASE.padZ, 0.03);
  pad.receiveShadow = true;
  scene.add(pad);
  scene.add(new THREE.Mesh(
    addGroundToGeometry(new THREE.RingGeometry(3.6, 4.2, 48).rotateX(-Math.PI / 2).translate(BASE.padX, 0.065, BASE.padZ)),
    flatLayer(new THREE.MeshStandardMaterial({ color: 0xf2c230 }), LAYER.marking),
  ));

  // ============================================================================================================
  // The airfield (desert): runway, apron, hangar, windsock, props
  // ============================================================================================================
  const L = AIRFIELD.length, W = AIRFIELD.width, yaw = AIRFIELD.yaw;
  /** A flat piece in the runway's frame: `w` across, `d` along, centred at local (lx, lz), at height y. */
  const onRunway = (w: number, d: number, lx: number, lz: number, y: number): THREE.BufferGeometry =>
    new THREE.PlaneGeometry(w, d)
      .rotateX(-Math.PI / 2)
      .translate(lx, y, lz)
      .rotateY(yaw)
      .translate(AIRFIELD.x, 0, AIRFIELD.z);
  /** Merged flat geometry on a draw layer, so coplanar stripes and the ground never z-fight. */
  const flat = (geos: THREE.BufferGeometry[], color: number, layer: number): THREE.Mesh => {
    const mesh = new THREE.Mesh(
      mergeGeometries(geos.map((g) => addGroundToGeometry(g)), false) ?? new THREE.BufferGeometry(),
      flatLayer(new THREE.MeshStandardMaterial({ color }), layer),
    );
    mesh.receiveShadow = true;
    return mesh;
  };
  const runwayGeos = [onRunway(W, L, 0, 0, 0.02)];
  const lineGeos: THREE.BufferGeometry[] = [];
  for (let lz = -L / 2 + 14; lz <= L / 2 - 14; lz += 6) lineGeos.push(onRunway(0.4, 3, 0, lz, 0.03));
  for (const lz of [-L / 2 + 6, L / 2 - 6]) lineGeos.push(onRunway(W - 4, 2, 0, lz, 0.03));
  scene.add(flat(runwayGeos, 0x3b3d40, LAYER.road));
  scene.add(flat(lineGeos, 0xf2f2f2, LAYER.marking));
  scene.add(flat([new THREE.PlaneGeometry(apron.maxX - apron.minX, apron.maxZ - apron.minZ)
    .rotateX(-Math.PI / 2)
    .translate((apron.minX + apron.maxX) / 2, 0.02, (apron.minZ + apron.maxZ) / 2)], 0x8c9196, LAYER.area));
  const props: PropState = { banners: [], dewBarrels: [], sock: null };
  const { banners, dewBarrels } = props;
  placeProps(ctx, batches, props);
  /** Builders for the code-built landmarks. Each takes its setpiece marker: the marker's position is the anchor. */
  const SETPIECES: Record<string, (ctx: ScatterCtx, m: WorldMarker) => void> = {
    'compost-heap': buildCompostHeap,
    'unmowed-ring': buildUnmowedRing,
    'chapel-van': buildChapelVan,
    'tall-house-porch': buildTallHousePorch,
    'birdbath-basin': buildBirdbathBasin,
    'kiln-shrine': buildKilnShrine,
    'ley-ramp': buildLeyRamp,
    'granny-farm': buildGrannyFarm,
    'biscuits-nap': buildBiscuitsNap,
    'drainage-canal': buildDrainageCanal,
    'brenda-throne': buildBrendaThrone,
    'driftwood-raft': buildDriftwoodRaft,
    'knot-hole': buildKnotHole,
    'dew-station': buildDewStation,
  };
  for (const m of markersOf('setpiece')) {
    const build = SETPIECES[String(m.data?.builder)];
    if (!build) throw new Error(`biomes: no setpiece builder "${String(m.data?.builder)}" (marker ${m.id})`);
    build(ctx, m);
  }
  buildFence(ctx);
  // Walk points: the hand-placed ones from the region documents (pushed directly, not through walk(), which re-checks boxes).
  for (const m of markersOf('walk')) walkPoints.push({ x: m.x, z: m.z });
  buildDesert(ctx, batches);
  buildForest(ctx, batches);
  buildTundra(ctx, batches);
  buildFarmland(ctx, batches);
  for (const id of ['dust-flats', 'mossy-wood', 'frostbite-fells', 'cloverfield-farms'] as const) {
    ctx.startOuter(id);
    scatterOuterRing(ctx, batches, id);
  }
  buildBands(ctx, batches);
  ctx.rnd = noRandom;
  ctx.half = H;

  // ============================================================================================================
  // Static batches: one merged group per biome.
  // ============================================================================================================
  const groups: [string, Batch][] = [
    ['desert-scenery', batches.desert],
    ['forest-scenery', batches.forest],
    ['tundra-scenery', batches.tundra],
    ['farm-scenery', batches.farm],
    ['highland-scenery', batches.highland],
    ['coast-scenery', batches.coast],
    ['campus-scenery', batches.campus],
    ['estate-scenery', batches.estate],
    ['continental-scenery', batches.continental],
    ['preserve-scenery', batches.preserve],
  ];
  for (const [name, batch] of groups) {
    // One batch per cell (cull.ts), not per region: a region-wide mesh is never culled and is drawn twice from anywhere.
    scene.add(buildStaticCells(batch, { lights: false, name }));
  }

  let time = 0;
  return {
    boxes,
    trees: treeLog,
    softPlants,
    walkPoints,
    parked,
    dewBarrels,
    update(dt: number) {
      time += dt;
      banners.forEach((g, i) => { g.rotation.z = Math.sin(time * 1.6 + i * 1.3) * 0.06; });
      if (props.sock) props.sock.rotation.y = Math.sin(time * 0.9) * 0.5;
      for (const p of steamPuffs) {
        const t = ((time * p.speed + p.phase) % p.maxH) / p.maxH;
        p.mesh.position.set(p.baseX + Math.sin(time * 1.7 + p.phase) * 0.35, p.baseY + 0.4 + t * p.maxH, p.baseZ);
        p.mesh.scale.setScalar(0.6 + t * 1.1);
        (p.mesh.material as THREE.MeshStandardMaterial).opacity = (1 - t) * 0.42;
      }
      for (const f of flickers) {
        f.mat.emissiveIntensity = f.base + Math.sin(time * f.speed) * f.amp;
      }
    },
  };
}
