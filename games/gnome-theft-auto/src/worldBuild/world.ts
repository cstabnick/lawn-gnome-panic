import { flag } from '../core/flags';
import { mulberry32 } from '../core/math';
// Builds the world: Turfton (the grid city of roads, sidewalks, towers, garden-object buildings and the park), the
// winding highways and the road graph, the coloured ground of the four biomes, and then calls buildBiomes for
// everything that stands out there (Fort Sandpit, the airfield, the villages and farms).
import * as THREE from 'three';
import { buildPrefab } from '@lawn/prefabs';
import { LAYER } from '@lawn/depth';
import { AIRFIELD, AMPHITHEATER, BASE, BIOME_GROUND, BODEGA, BUILDINGS, CITY_HALF, CLAY_MART, COLORS, CULVERT_PORTALS, GNOMA_TRUCK, GNOMECINO, HIGHWAYS, HOSPITAL, LANE_OFFSET, MULCH_CLUB, PAY_N_GLAZE, ROAD_LINES, ROAD_WIDTH, SIDEWALK_WIDTH, SIDE_VALVE, SPAWN, THORNE_TOWER, VIEW, WORLD_HALF, biomeAt } from '../config';
import { insideBox, roundBox, roundOf } from '../vehicle/collide';
import { glazeShopColliders } from '../glaze/glazeBay';
import { deckContactsAt, deckSamples, skywayDefs } from '../highways/deck';
import { type GroundKind, TILE, groundTexture, planarUv } from '../terrain/textures';
import { buildBiomes } from './biomes';
import { REGIONS, REGION_IDS } from './levels';
import { addGroundToGeometry, buildTerrainChunks, drapedRibbon } from '../terrain/terrainMesh';
import { buildWaterMeshes } from '../water/waterMesh';
import { buildWaterworks } from '../water/waterworks';
import { placeBillboards } from './brands';
import { buildDistrictDressing } from './districts';
import { buildGardenBlocks, planGardenBlock, type GardenPlacement } from './landscaping';
import { isParkBlock } from '../parks/blocks';
import { reservedRects } from './sites';
import { MEGA_BLOCK, buildMegaBlock } from '../city/megaBlock';
import { buildTowers, type TowerSpec } from '../towers';
import { buildScenery } from './scenery';
import { buildSettlements } from './settlements';
import { stageKeepOut } from './stageClear';
import { introScript } from '../cutscene/intro';
import type { BiomeId, Box, ParkedSpot, RoadNode, VehicleKind, VendingSpot, World } from '../types';
import { ROUNDABOUT_PREFIX, applyRoundabouts } from '../traffic/roundabouts';
import { buildRoundaboutIslands } from '../traffic/roundaboutIslands';
import { buildWickets } from '../pardonlin/wickets';
import { buildPardonlinTown } from '../pardonlin/town';
import { buildCoast } from '../coast';
import { buildRootwell } from '../campus';
import { buildCountryside } from '../country';
import { buildGlen } from '../lochMoss/build';
import { buildSocieties } from '../societies';
import { buildUnmownGate } from './unmownGate';
import { buildLivingWorld } from '../living/build';
import { textPlate } from '../homes/pieces';
import { coastSign, signPostBoxes } from '../coast/sign';
import { livingParked } from '../living/parked';
import { CAMPUS_PARKED } from '../campus/carPark';
import { beginPropSolids, endPropSolids } from './solidProps';
import { type Axis, strip, bar, merged, groundPoly } from './geometry';
import { instanceParts, measure, instantiate, boxOf, tryInstantiate } from './prefabTools';
import { dressMulchClub, buildThorneTower, buildAmphitheater, buildPatioHeights, buildGreenhouseStrip, buildCulvertPortals, scatterVendingMachines } from './turftonLandmarks';
export { tryInstantiate } from './prefabTools';

// Phones: a lighter render keeps the frame rate up (fewer pixels, a smaller shadow map).
const COARSE = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

const H = WORLD_HALF;
const HALF_ROAD = ROAD_WIDTH / 2;
/** Centre of a sidewalk strip, from the road centre line. */
const SIDE_OFF = HALF_ROAD + SIDEWALK_WIDTH / 2;
const BLOCK_INSET = HALF_ROAD + SIDEWALK_WIDTH + 1.5;
/** Parked mowers sit this far from the road centre line (kerb side). */
const KERB = HALF_ROAD - 1.2;
const GAP = 0.5;
/** Blocks run between the city edge and the grid roads (the outermost ones end at the city edge). */
const EDGES: number[] = [-CITY_HALF, ...ROAD_LINES, CITY_HALF];
/** Every grid road runs the whole city. */
const CITY_SEG: Seg = [-CITY_HALF, CITY_HALF];
/** A block centre that gets the park (its centre is (-30, 30): the block between x -60..0 and z 0..60). */
const PARK_CENTRE = { x: -30, z: 30 };
/** Highway proximity margin for boxes: half a road plus a little gap. */
const HW_MARGIN = HALF_ROAD + 1.5;

type Seg = [number, number];
interface Rect { minX: number; maxX: number; minZ: number; maxZ: number }

const overlap = (a: Rect, b: Rect, gap = 0): boolean =>
  a.minX < b.maxX + gap && a.maxX > b.minX - gap && a.minZ < b.maxZ + gap && a.maxZ > b.minZ - gap;
const inSegs = (t: number, segs: Seg[]): boolean => segs.some(([a, b]) => t >= a && t <= b);

/** Cut `cuts` out of `segs`. */
function subtract(segs: Seg[], cuts: Seg[]): Seg[] {
  let out = segs;
  for (const [c0, c1] of cuts) {
    const next: Seg[] = [];
    for (const [a, b] of out) {
      if (c1 <= a || c0 >= b) { next.push([a, b]); continue; }
      if (c0 > a) next.push([a, c0]);
      if (c1 < b) next.push([c1, b]);
    }
    out = next;
  }
  return out;
}

/** The body of every crossing road, along a road's own direction (sidewalks and centre lines stop there). */
const crossCuts = (): Seg[] => ROAD_LINES.map((w): Seg => [w - HALF_ROAD, w + HALF_ROAD]);

/**
 * True when the stretch of road `axis`/`v` around `mid` (a segment between two crossings) is a park promenade: the
 * streets joining Founders' Green's three blocks, x = -60 for z 0..60 and z = 60 for x -60..0.
 */
function isPromenade(axis: Axis, v: number, mid: number): boolean {
  return (axis === 'vert' && v === -60 && mid > 0 && mid < 60) || (axis === 'horz' && v === 60 && mid > -60 && mid < 0);
}

/** Points sampled every half unit along every highway leg: a cheap way to ask "is this near a highway?". */
const highwaySamples: [number, number][] = (() => {
  const out: [number, number][] = [];
  for (const hw of HIGHWAYS) {
    for (let k = 0; k + 1 < hw.points.length; k++) {
      const [ax, az] = hw.points[k];
      const [bx, bz] = hw.points[k + 1];
      const steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 0.5));
      for (let s = 0; s <= steps; s++) out.push([ax + ((bx - ax) * s) / steps, az + ((bz - az) * s) / steps]);
    }
  }
  return out;
})();

/** The highway samples filed by 16 m cell, so nearHighway checks only the cells a rectangle touches. */
const HW_CELL = 16;
const highwayCells: Map<string, [number, number][]> = (() => {
  const m = new Map<string, [number, number][]>();
  for (const p of highwaySamples) {
    const k = `${Math.floor(p[0] / HW_CELL)},${Math.floor(p[1] / HW_CELL)}`;
    const list = m.get(k);
    if (list) list.push(p); else m.set(k, [p]);
  }
  return m;
})();

/** True when a rectangle (grown by margin) comes within reach of a highway's centre line. */
function nearHighway(r: Rect, margin: number): boolean {
  const x0 = r.minX - margin, x1 = r.maxX + margin, z0 = r.minZ - margin, z1 = r.maxZ + margin;
  for (let cx = Math.floor(x0 / HW_CELL); cx <= Math.floor(x1 / HW_CELL); cx++) {
    for (let cz = Math.floor(z0 / HW_CELL); cz <= Math.floor(z1 / HW_CELL); cz++) {
      for (const [x, z] of highwayCells.get(`${cx},${cz}`) ?? []) {
        if (x > x0 && x < x1 && z > z0 && z < z1) return true;
      }
    }
  }
  return false;
}

/** Build the whole world at once (tests, tools). */
export function buildWorld(scene: THREE.Scene, renderer: THREE.WebGLRenderer): World {
  const steps = buildWorldSteps(scene, renderer);
  for (;;) {
    const s = steps.next();
    if (s.done) return s.value;
  }
}

/**
 * Build the world in steps, awaiting `pause()` between them (HB1, L122): the page's loading screen stays responsive
 * (its postcards flip on a tap) instead of freezing for the whole build. Same result as buildWorld.
 */
export async function buildWorldAsync(scene: THREE.Scene, renderer: THREE.WebGLRenderer, pause: () => Promise<void>): Promise<World> {
  const steps = buildWorldSteps(scene, renderer);
  for (;;) {
    const s = steps.next();
    if (s.done) return s.value;
    await pause();
  }
}

/** buildWorld's body as a generator: it yields between its sections. */
function* buildWorldSteps(scene: THREE.Scene, _renderer: THREE.WebGLRenderer): Generator<void, World, void> {
  const rnd = mulberry32(REGIONS.turfton.base.seed ?? 7);
  const boxes: Box[] = [];
  beginPropSolids(); // CX1: solid-looking static props get colliders (endPropSolids below)
  const walkPoints: { x: number; z: number }[] = [];

  // ---- Sky, fog and light -------------------------------------------------------------------------------------------
  scene.background = new THREE.Color(COLORS.sky);
  scene.fog = new THREE.Fog(COLORS.sky, VIEW.fogNear, VIEW.fogFar);
  const hemi = new THREE.HemisphereLight(0xffffff, 0x4a6b3a, 0.9);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff2d8, 1.6);
  sun.position.set(SPAWN.x + 60, 100, SPAWN.z + 40);
  sun.target.position.set(SPAWN.x, 0, SPAWN.z);
  sun.castShadow = true;
  const shadowSize = COARSE ? 1024 : 2048;
  sun.shadow.mapSize.set(shadowSize, shadowSize);
  const sc = sun.shadow.camera;
  sc.left = -140; sc.right = 140; sc.top = 140; sc.bottom = -140; sc.near = 1; sc.far = 300;
  sc.updateProjectionMatrix();
  scene.add(sun);
  scene.add(sun.target);

  yield;
  // ---- Ground: the city colour everywhere, then one polygon per region (data.border), then the city square on top ------
  // Draw layers (@lawn/depth LAYER, a polygon offset that holds at any distance) and small lifts in the same order:
  // base ground -0.12; region polygons tint 0.004; city square area 0.008; roads 0.02; sidewalks edge 0.03;
  // centre lines marking 0.04. Anything else laid flat on the ground takes a layer too (see docs/rendering.md).
  // With hills (terrain.ts not flat) the ground is the chunked terrain mesh instead (terrainMesh.ts, LAYER.ground; Turfton
  // stays at exactly 0 there, so the city pieces below sit on it unchanged).
  const terrain = buildTerrainChunks(scene);
  if (!terrain) {
  const baseGeo = new THREE.PlaneGeometry(H * 2, H * 2).rotateX(-Math.PI / 2);
  planarUv(baseGeo, TILE.grass);
  const base = new THREE.Mesh(baseGeo, new THREE.MeshStandardMaterial({ color: 0xffffff, map: groundTexture('grass'), roughness: 1 }));
  base.receiveShadow = true;
    // Well below the region polygons (0.004): at 300+ units away a smaller gap z-fights and the grass shows through them.
  base.position.y = -0.12;
  scene.add(base);
    const regionKind: Record<BiomeId, GroundKind> = {
      desert: 'sand', forest: 'forest', tundra: 'snow', farmland: 'farm', city: 'grass', loch: 'moss', parkland: 'meadow',
      highland: 'meadow', coast: 'sand', campus: 'grass', estate: 'grass', continental: 'grass', preserve: 'meadow',
    };
    // Each region's border is a simple (possibly L-shaped) polygon; the borders tile the world square without overlap.
    for (const id of REGION_IDS) {
      if (id === 'turfton') continue;
      const r = REGIONS[id];
      const mesh = merged([groundPoly(r.border, 0.004)], BIOME_GROUND[r.data.region], LAYER.tint, regionKind[r.data.region]);
    if (mesh) scene.add(mesh);
  }
  const citySquare = merged([
    new THREE.PlaneGeometry(CITY_HALF * 2, CITY_HALF * 2).rotateX(-Math.PI / 2).translate(0, 0.008, 0),
  ], BIOME_GROUND.city, LAYER.area, 'grass');
  if (citySquare) scene.add(citySquare);
  }

  yield;
  // ---- Roads: city grid, highways (merged per colour) -------------------------------------------------------------
  const roadGeos: THREE.BufferGeometry[] = [];
  const sidewalkGeos: THREE.BufferGeometry[] = [];
  const lineGeos: THREE.BufferGeometry[] = [];
  /** The park promenade (L92): road surface and sidewalks of the park streets, light paving (still roads to drive on). */
  const promenadeGeos: THREE.BufferGeometry[] = [];
  for (const axis of ['vert', 'horz'] as Axis[]) {
    for (const v of ROAD_LINES) {
      const clear = subtract([CITY_SEG], crossCuts());
      strip(roadGeos, axis, v, 0, ROAD_WIDTH, -CITY_HALF, CITY_HALF, 0.02);
      // The promenade paves the road surface once; its sidewalks stay ordinary sidewalks (no coplanar overlap at the
      // corners where it meets the crossing sidewalks).
      for (const [a, b] of clear) if (isPromenade(axis, v, (a + b) / 2)) strip(promenadeGeos, axis, v, 0, ROAD_WIDTH, a, b, 0.025);
      for (const side of [-1, 1]) {
        for (const [a, b] of clear) strip(sidewalkGeos, axis, v, side * SIDE_OFF, SIDEWALK_WIDTH, a, b, 0.03);
      }
      for (const [a, b] of clear) {
        if (isPromenade(axis, v, (a + b) / 2)) continue;
        for (let t = a; t + 3 <= b; t += 6) strip(lineGeos, axis, v, 0, 0.25, t, t + 3, 0.04);
      }
    }
  }
  for (const hw of HIGHWAYS) {
    if (terrain) {
      // Hills: one ribbon draped on the ground per highway (mitred joins instead of round caps), dashes lifted onto it.
      roadGeos.push(drapedRibbon(hw.points, hw.width, 0.02));
      // A roundabout ring gets a round dashed line of its own (roundaboutIslands.ts), not dashes along its chords.
      for (let k = 0; !hw.id.startsWith(ROUNDABOUT_PREFIX) && k + 1 < hw.points.length; k++) {
        const [ax, az] = hw.points[k];
        const [bx, bz] = hw.points[k + 1];
        const len = Math.hypot(bx - ax, bz - az);
        const ux = (bx - ax) / len, uz = (bz - az) / len;
        const dashes: THREE.BufferGeometry[] = [];
        for (let t = 0; t + 3 <= len; t += 6) {
          bar(dashes, ax + ux * t, az + uz * t, ax + ux * (t + 3), az + uz * (t + 3), 0.25, 0.04);
        }
        for (const d of dashes) lineGeos.push(addGroundToGeometry(d));
      }
      continue;
    }
    for (const [x, z] of hw.points) {
      // Round cap at every vertex so the corners look joined.
      roadGeos.push(new THREE.CircleGeometry(hw.width / 2, 16).rotateX(-Math.PI / 2).translate(x, 0.02, z));
    }
    for (let k = 0; k + 1 < hw.points.length; k++) {
      const [ax, az] = hw.points[k];
      const [bx, bz] = hw.points[k + 1];
      bar(roadGeos, ax, az, bx, bz, hw.width, 0.02);
      if (hw.id.startsWith(ROUNDABOUT_PREFIX)) continue;
      const len = Math.hypot(bx - ax, bz - az);
      const ux = (bx - ax) / len, uz = (bz - az) / len;
      for (let t = 0; t + 3 <= len; t += 6) {
        bar(lineGeos, ax + ux * t, az + uz * t, ax + ux * (t + 3), az + uz * (t + 3), 0.25, 0.04);
      }
    }
  }
  for (const mesh of [
    merged(roadGeos, COLORS.road, LAYER.road, 'asphalt'),
    merged(sidewalkGeos, COLORS.sidewalk, LAYER.edge, 'pavement'),
    merged(lineGeos, COLORS.roadLine, LAYER.marking),
    merged(promenadeGeos, 0xdcd3bd, LAYER.edge),
  ]) {
    if (mesh) scene.add(mesh);
  }

  yield;
  // ---- Road graph ---------------------------------------------------------------------------------------------------
  const nodes: RoadNode[] = [];
  const nodeAt = new Map<string, number>();
  const keyOf = (x: number, z: number): string => `${Math.round(x * 100)},${Math.round(z * 100)}`;
  const nodeId = (x: number, z: number): number => {
    const k = keyOf(x, z);
    let id = nodeAt.get(k);
    if (id === undefined) {
      id = nodes.length;
      nodeAt.set(k, id);
      nodes.push({ id, x, z, links: [] });
    }
    return id;
  };
  const link = (a: number, b: number): void => {
    if (a === b) return;
    if (!nodes[a].links.includes(b)) nodes[a].links.push(b);
    if (!nodes[b].links.includes(a)) nodes[b].links.push(a);
  };
  // The 49 grid crossings, linked to their grid neighbours.
  ROAD_LINES.forEach((x, i) => {
    ROAD_LINES.forEach((z, j) => {
      const id = nodeId(x, z);
      if (i > 0) link(id, nodeId(ROAD_LINES[i - 1], z));
      if (j > 0) link(id, nodeId(x, ROAD_LINES[j - 1]));
    });
  });
  // Highways: a node at every vertex, and extra nodes so no leg is longer than 40 units.
  for (const hw of HIGHWAYS) {
    let prev = nodeId(hw.points[0][0], hw.points[0][1]);
    for (let k = 0; k + 1 < hw.points.length; k++) {
      const [ax, az] = hw.points[k];
      const [bx, bz] = hw.points[k + 1];
      const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 40));
      for (let s = 1; s <= n; s++) {
        const id = s === n ? nodeId(bx, bz) : nodeId(ax + ((bx - ax) * s) / n, az + ((bz - az) * s) / n);
        link(prev, id);
        prev = id;
      }
    }
  }

  // Roundabouts (roundabouts.ts): ring nodes marked, ring links one-way.
  applyRoundabouts(nodes);

  yield;
  // ---- Blocks: towers downtown, garden-object buildings elsewhere, and the park --------------------------------------

  /** The park: fountain, picnic tables and bushes (the old layout shifted to the park block). */
  const buildPark = (): void => {
    const { x: px, z: pz } = PARK_CENTRE;
    boxes.push(roundOf(boxOf(instantiate(scene, measure('stone-fountain', { footprint: 8 }, 0), px, pz))));
    for (const [x, z] of [[-39, 20], [-21, 20], [-39, 40], [-21, 40]]) {
      boxes.push(boxOf(instantiate(scene, measure('picnic-table', { scale: 1.6 }, 0), x, z)));
    }
    for (const [x, z] of [[-40, 31], [-19, 31]]) {
      boxes.push(roundOf(boxOf(instantiate(scene, measure('round-bush', { footprint: 4 }, 0), x, z))));
    }
  };
  const parkWalkPoints = (): void => {
    for (const [x, z] of [[-30, 17], [-43, 27], [-17, 27], [-43, 37], [-17, 37], [-30, 43], [-33, 21], [-27, 41]]) {
      if (walkPoints.filter((p) => p.x > -46 && p.x < -14 && p.z > 14 && p.z < 46).length >= 6) break;
      if (!insideBox(x, 0.5, z, boxes)) walkPoints.push({ x, z });
    }
  };
  /** Garden blocks (landscaping.ts): their plans, built in one batch after the block loop. */
  const gardenPlans: GardenPlacement[] = [];
  const stageRects = stageKeepOut();
  /** Fixed props built after the block loop (the culvert portals, the food truck): gardens keep clear of them. */
  const laterProps: Rect[] = [CULVERT_PORTALS.downtown, CULVERT_PORTALS.canal, GNOMA_TRUCK]
    .map((p) => ({ minX: p.x - 4, maxX: p.x + 4, minZ: p.z - 4, maxZ: p.z + 4 }));
  /** The intro flyover's camera path (cutscene/intro.ts), sampled every few metres. */
  const introPath: [number, number, number][] = [];
  for (const st of introScript(SPAWN).steps) {
    const shot = (st as { shot?: { kind: string; from?: [number, number, number]; to?: [number, number, number] } }).shot;
    if (shot?.kind !== 'dolly' || !shot.from || !shot.to) continue;
    const [a, b] = [shot.from, shot.to];
    const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 3);
    for (let i = 0; i <= n; i++) introPath.push([a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n, a[2] + ((b[2] - a[2]) * i) / n]);
  }
  const gardenBlocked = (r: Rect): boolean =>
    boxes.some((b) => overlap(r, b, GAP)) || nearHighway(r, HW_MARGIN) || stageRects.some((b) => overlap(r, b, GAP))
    || laterProps.some((b) => overlap(r, b, GAP))
    || siteRects.some((b) => overlap(r, b, GAP));
  /** Gardens keep out of every reserved site inside the city (home sites, courts, the Double Pot...). */
  const siteRects = reservedRects().filter((s) => Math.abs((s.minX + s.maxX) / 2) <= CITY_HALF && Math.abs((s.minZ + s.maxZ) / 2) <= CITY_HALF);
  /** Downtown towers as placed (src/towers/ styles and builds them after the block loop). */
  const towerSpecs: TowerSpec[] = [];
  /**
   * One tower: its collider now, its look later (buildTowers). The three rnd() rolls are kept, in this order, so every
   * later random draw (gardens) stays as it was; they now seed the tower's style.
   */
  const addTower = (tx: number, tz: number, w: number, d: number, h: number, block: { x: number; z: number; slot: number; count: number; capped: boolean }, rolls?: readonly [number, number, number]): void => {
    // `rolls` (the mega block) fixes the style seeds without drawing, so the random stream stays as it was.
    const pal = rolls ? rolls[0] : Math.floor(rnd() * 4);
    const stepped = rolls ? rolls[1] < 0.35 : rnd() < 0.35;
    const roofRoll = rolls ? rolls[2] : rnd();
    towerSpecs.push({
      x: tx, z: tz, w, d, h, blockX: block.x, blockZ: block.z, slot: block.slot, count: block.count,
      pal, stepped, roofRoll, capped: block.capped,
    });
    boxes.push({ minX: tx - w / 2, maxX: tx + w / 2, minZ: tz - d / 2, maxZ: tz + d / 2, h });
  };
  /** 1 or 2 towers in a downtown block: one centred, or two side by side in the block's two halves. */
  const placeTowers = (block: Rect, dry = false): void => {
    const bw = block.maxX - block.minX, bd = block.maxZ - block.minZ;
    const cx = (block.minX + block.maxX) / 2, cz = (block.minZ + block.maxZ) / 2;
    const n = 1 + Math.floor(rnd() * 2);
    for (let k = 0; k < n; k++) {
      const maxW = n === 1 ? bw - 4 : bw / 2 - 2;
      const f = BUILDINGS.towerMinFootprint + rnd() * (BUILDINGS.towerMaxFootprint - BUILDINGS.towerMinFootprint);
      const w = Math.min(f, maxW);
      const d = Math.min(f, bd - 4);
      const tx = n === 1 ? cx : cx + (k === 0 ? -bw / 4 : bw / 4);
      const h = BUILDINGS.towerMinHeight + rnd() * (BUILDINGS.towerMaxHeight - BUILDINGS.towerMinHeight);
      // A tower never stands on a cutscene spot: shrink it (towards its centre) until it clears them.
      let tw = w, td = d;
      const onStage = (): boolean => stageRects.some((b) =>
        overlap({ minX: tx - tw / 2, maxX: tx + tw / 2, minZ: cz - td / 2, maxZ: cz + td / 2 }, b, GAP));
      while (onStage() && Math.min(tw, td) > 10) { tw *= 0.85; td *= 0.85; }
      // ...and never into the intro flyover's camera path: a tower under it stops 6 m below the camera.
      let th = h;
      for (const c of introPath) {
        if (Math.abs(c[0] - tx) < tw / 2 + 4 && Math.abs(c[2] - cz) < td / 2 + 4) th = Math.min(th, c[1] - 6);
      }
      if (!onStage() && th >= BUILDINGS.towerMinHeight * 0.5) {
        if (dry) { rnd(); rnd(); rnd(); continue; }
        addTower(tx, cz, tw, td, th, { x: cx, z: cz, slot: k, count: n, capped: th < h });
      }
    }
  };

  /**
   * Turfton City Hall: `gta-city-hall` (an upside-down flower pot, door and astroturf steps on +z) centred on (cx, cz),
   * its plaque lettered, the Zoning Board's bench on the top step, the ribbon podium and a district sign on the forecourt.
   * Colliders: the pot's rim tier and its upper tiers; the steps stay walkable.
   */
  const buildCityHall = (cx: number, cz: number): void => {
    const g = tryInstantiate(scene, 'gta-city-hall', { footprint: 30 }, cx, cz, 0);
    if (!g) return;
    g.name = 'turfton-city-hall';
    const s = g.scale.x;
    const at = (x: number, y: number, z: number): THREE.Vector3 => g.localToWorld(new THREE.Vector3(x, y, z));
    // The pot is centred on prefab x = 0, z = 0 (its steps run to z = +12): its tiers as world squares.
    const c = at(0, 0, 0);
    const sq = (r: number, h: number): Box => ({ minX: c.x - r * s, maxX: c.x + r * s, minZ: c.z - r * s, maxZ: c.z + r * s, h: h * s });
    boxes.push(sq(8.55, 4.7), sq(5.65, 12.8));
    // CITY HALL on the stone plaque (prefab face at z = 7.0, y = 5.6, 5.0 x 1.1).
    const pp = at(0, 5.6, 7.0 + 0.03 / s);
    scene.add(textPlate('CITY HALL', pp.x, pp.y, pp.z, 0, { w: 5.0 * s * 0.92, h: 1.1 * s * 0.8, bg: 0xcfc9b8, fg: 0x3a352c }));
    // The Zoning Board's bench on the top step, beside the door.
    const top = 1.8 * s;
    const bench = buildPrefab('zoning-board-bench', { lights: false });
    bench.scale.setScalar(1.3);
    bench.position.copy(at(3.15, 0, 8.2)).setY(top);
    bench.traverse((o) => { if (o instanceof THREE.Mesh) { o.castShadow = true; o.receiveShadow = true; } });
    scene.add(bench);
    // The press podium with its cut ribbon (a stage mark stands behind it), lettered on its plate panel.
    const podium = buildPrefab('ribbon-podium', { lights: false });
    podium.scale.setScalar(1.5);
    podium.position.set(12, 0, -70.5);
    podium.traverse((o) => { if (o instanceof THREE.Mesh) { o.castShadow = true; o.receiveShadow = true; } });
    scene.add(podium);
    scene.add(textPlate('THIS RIBBON CUT BY\nMAYOR MULCH\n(THIRD COAT)', 12, 0.45 * 1.5, -70.5 + 0.27 * 1.5 + 0.03, 0, { w: 0.7 * 1.5 * 0.94, h: 0.4 * 1.5 * 0.9, bg: 0xf2ead8, fg: 0x7a1c1c }));
    // The district sign at the forecourt's east corner.
    const sign = coastSign('TURFTON CITY HALL\nTHE COUNCIL IS IN (THE POT)', { w: 5, h: 1.6, post: 1.2, bg: 0xe8d8b0, fg: 0x6b2f14 });
    sign.position.set(44, 0, -75.5);
    sign.rotation.y = 0;
    scene.add(sign);
    signPostBoxes(boxes, sign);
  };

  for (let i = 0; i < EDGES.length - 1; i++) {
    for (let j = 0; j < EDGES.length - 1; j++) {
      const block: Rect = {
        minX: EDGES[i] + BLOCK_INSET, maxX: EDGES[i + 1] - BLOCK_INSET,
        minZ: EDGES[j] + BLOCK_INSET, maxZ: EDGES[j + 1] - BLOCK_INSET,
      };
      const cx = (EDGES[i] + EDGES[i + 1]) / 2;
      const cz = (EDGES[j] + EDGES[j + 1]) / 2;
      if (cx === PARK_CENTRE.x && cz === PARK_CENTRE.z) { buildPark(); continue; }
      if (cx === MULCH_CLUB.x && cz === MULCH_CLUB.z) {
        const club = instantiate(scene, measure('gta-mulch-club', { footprint: MULCH_CLUB.footprint }, Math.PI / 2), cx, cz);
        dressMulchClub(scene, club);
        boxes.push(boxOf(club));
        continue;
      }
      if (cx === HOSPITAL.x && cz === HOSPITAL.z) {
        boxes.push(boxOf(instantiate(scene, measure('gta-hospital', { footprint: HOSPITAL.footprint }, -Math.PI / 2), cx, cz)));
        continue;
      }
      if (cx === BODEGA.x && cz === BODEGA.z) {
        const g = tryInstantiate(scene, 'gta-bodega', { footprint: BODEGA.footprint }, cx, cz, Math.PI / 2);
        if (g) boxes.push(boxOf(g));
        continue;
      }
      if (cx === SIDE_VALVE.x && cz === SIDE_VALVE.z) {
        const g = tryInstantiate(scene, 'gta-side-valve', { footprint: SIDE_VALVE.footprint }, cx, cz, Math.PI);
        if (g) boxes.push(boxOf(g));
        continue;
      }
      if (cx === PAY_N_GLAZE.x && cz === PAY_N_GLAZE.z) {
        const g = tryInstantiate(scene, 'gta-pay-n-glaze', { footprint: PAY_N_GLAZE.footprint }, cx, cz, 0);
        if (g) boxes.push(...glazeShopColliders(g));
        continue;
      }
      if (cx === GNOMECINO.x && cz === GNOMECINO.z) {
        const g = tryInstantiate(scene, 'gta-gnomecino', { footprint: GNOMECINO.footprint }, cx, cz, -Math.PI / 2);
        if (g) boxes.push(boxOf(g));
        continue;
      }
      if (cx === THORNE_TOWER.x && cz === THORNE_TOWER.z) {
        buildThorneTower(scene, boxes, rnd);
        continue;
      }
      if (cx === CLAY_MART.x && cz === CLAY_MART.z) {
        const g = tryInstantiate(scene, 'gta-clay-mart', { footprint: CLAY_MART.footprint }, cx, cz, Math.PI / 2);
        if (g) boxes.push(boxOf(g));
        continue;
      }
      if (cx === AMPHITHEATER.x && cz === AMPHITHEATER.z) {
        buildAmphitheater(scene, boxes);
        continue;
      }
      if (cx === 150 && cz === -150) {
        buildPatioHeights(scene, boxes);
        continue;
      }
      // Founders' Green (L92): the park blocks get no towers, but draw the numbers placeTowers would have.
      if (isParkBlock(cx, cz) && Math.hypot(cx, cz) <= BUILDINGS.downtownRadius) { placeTowers(block, true); continue; }
      // The Double Pot (L92): blocks (90, -90) and (150, -90) are one 2x1 tower over street x = 120.
      if (cx === 90 && cz === -90) {
        placeTowers(block, true);
        let mh = Math.min(BUILDINGS.towerMaxHeight, BUILDINGS.towerMinHeight + 0.6 * (BUILDINGS.towerMaxHeight - BUILDINGS.towerMinHeight));
        for (const c of introPath) {
          if (c[0] > MEGA_BLOCK.west.minX - 4 && c[0] < MEGA_BLOCK.east.maxX + 4 && Math.abs(c[2] + 90) < 25) mh = Math.min(mh, c[1] - 6);
        }
        const capped = mh < BUILDINGS.towerMinHeight;
        buildMegaBlock(scene, (tx, tz, w, d, h, slot) => addTower(tx, tz, w, d, h, { x: cx, z: cz, slot, count: 2, capped }, [slot, 0.5, 0.3]), Math.max(mh, BUILDINGS.towerMinHeight * 0.5));
        continue;
      }
      if (cx === 150 && cz === -90) { planGardenBlock(block, rnd, () => true); continue; }
      // Saucer Court (E10, site 'saucer-court'): the player's low block of flats round the saucer courtyard, built by
      // homes/saucerCourt.ts. No tower here, but draw the numbers placeTowers would have, so later blocks stay the same.
      if (cx === 30 && cz === 90) { placeTowers(block, true); continue; }
      // Turfton City Hall (FX07, D8): an upside-down terracotta planter on block (30, -90) instead of the Buck-Iron tower.
      // No tower here, but draw the numbers placeTowers would have, so later blocks stay the same.
      if (cx === 30 && cz === -90) { placeTowers(block, true); buildCityHall(cx, -91); continue; }
      if (Math.hypot(cx, cz) <= BUILDINGS.downtownRadius) { placeTowers(block); continue; }
      // Park blocks (parks/blocks.ts) are laid out later by src/parks/; the garden is still planned (and thrown away) so
      // every later block draws the same random numbers as before.
      if (isParkBlock(cx, cz)) { planGardenBlock(block, rnd, () => true); continue; }
      // Ordinary blocks are gardens (landscaping.ts), not 1-3 random giant garden objects.
      gardenPlans.push(...planGardenBlock(block, rnd, gardenBlocked));
    }
  }
  buildGardenBlocks(scene, boxes, gardenPlans);
  buildTowers(scene, towerSpecs);

  // Street lamps: every 25 units along the outer edge of each sidewalk, one instanced mesh per lamp part.
  const lampTemplate = buildPrefab('mushroom-lamp', { scale: 1.4, lights: false });
  const LAMP_POLE_TOP = 1.5;
  const LAMP_POLE_GONE = -1000; // a box whose top is below every floor stops nobody
  // Where a skyway crack drops a car or a body: no pole stands there (highways/deck.test.ts keeps the landing strip clear).
  const landings: { x: number; z: number }[] = [];
  for (const def of skywayDefs()) {
    for (const c of def.cracks ?? []) {
      const ss = deckSamples(def.id, 1);
      for (let a = c.along - c.length / 2 - 1; a <= c.along + c.length / 2 + 1; a += 1) {
        const q = ss.reduce((p, r) => (Math.abs(r.along - a) < Math.abs(p.along - a) ? r : p));
        for (let out = 0; out <= 9; out += 1) {
          landings.push({ x: q.x + c.side * q.dirZ * (def.width / 2 + out), z: q.z - c.side * q.dirX * (def.width / 2 + out) });
        }
      }
    }
  }
  // Lamps that stage walks and marks pass through (bus-stop commuter, brenda-throne approach and getaway): left walk-through.
  const STAGE_LAMPS: [number, number][] = [[-7.5, 12.5], [-7.5, 162.5], [-7.5, 212.5],
    [-12.5, -7.5], [7.5, -12.5], [-87.5, 67.5], [7.5, 187.5], [12.5, -67.5], [-87.5, 7.5], [7.5, -87.5], [-37.5, -127.5], [-67.5, -112.5]];
  const inLanding = (x: number, z: number): boolean => STAGE_LAMPS.some(([lx, lz]) => Math.hypot(lx - x, lz - z) < 0.5)
    || landings.some((l) => Math.hypot(l.x - x, l.z - z) < 0.9)
    // ...nor inside a ramp's embankment or under the low part of a deck (the skyway's own walls and columns stand there).
    || [0, 1.5, -1.5].some((dx) => [0, 1.5, -1.5].some((dz) => deckContactsAt(x + dx, z + dz).some((c) => c.solid || c.surfaceY - c.land < 5.8)));
  const lampPlacements: THREE.Matrix4[] = [];
  const lampSpots: {
    x: number;
    z: number;
    index: number;
    intact: boolean;
    resetT: number;
    baseMatrix: THREE.Matrix4;
    /** The pole's round collider (CX1): stands while the lamp does, parked below the floor while it is knocked down. */
    box: Box;
  }[] = [];
  for (const axis of ['vert', 'horz'] as Axis[]) {
    for (const v of ROAD_LINES) {
      const clear = subtract([CITY_SEG], crossCuts());
      for (const side of [-1, 1]) {
        for (let k = 0; k < 18; k++) {
          const t = -212.5 + 25 * k;
          if (!inSegs(t, clear) || isPromenade(axis, v, t)) continue;
          const off = v + side * (HALF_ROAD + SIDEWALK_WIDTH);
          const x = axis === 'vert' ? off : t;
          const z = axis === 'vert' ? t : off;
          const baseMatrix = new THREE.Matrix4().makeTranslation(x, 0, z);
          const box = roundBox(x, z, 0.12, LAMP_POLE_TOP);
          if (!inLanding(x, z)) boxes.push(box);
          lampSpots.push({
            x,
            z,
            index: lampPlacements.length,
            intact: true,
            resetT: 0,
            baseMatrix,
            box,
          });
          lampPlacements.push(baseMatrix);
        }
      }
    }
  }
  const { meshes: lampMeshes, partMatrices: lampPartMatrices } = instanceParts(scene, lampTemplate, lampPlacements);
  const LAMP_HIDDEN = new THREE.Matrix4().makeScale(0, 0, 0);
  const lampRestoreMat = new THREE.Matrix4();
  const flyingLamps: {
    mesh: THREE.Group;
    vx: number;
    vy: number;
    vz: number;
    spinX: number;
    spinY: number;
    spinZ: number;
    life: number;
  }[] = [];

  function knockLamp(
    lamp: (typeof lampSpots)[number],
    vx: number,
    vy: number,
    vz: number,
    fx?: import('../types').Fx,
    play?: (sfx: import('../types').Sfx) => void,
  ): void {
    lamp.intact = false;
    lamp.resetT = 35;
    lamp.box.h = LAMP_POLE_GONE;
    for (const inst of lampMeshes) {
      inst.setMatrixAt(lamp.index, LAMP_HIDDEN);
      inst.instanceMatrix.needsUpdate = true;
    }
    play?.('smash');
    fx?.smash?.(lamp.x, 1.0, lamp.z, 0xd93636);
    if (flyingLamps.length >= 16) {
      const oldest = flyingLamps.shift();
      if (oldest) scene.remove(oldest.mesh);
    }
    const mesh = buildPrefab('mushroom-lamp', { scale: 1.4, lights: false });
    mesh.position.set(lamp.x, 0, lamp.z);
    scene.add(mesh);
    flyingLamps.push({
      mesh,
      vx,
      vy,
      vz,
      spinX: (Math.random() - 0.5) * 14,
      spinY: (Math.random() - 0.5) * 14,
      spinZ: (Math.random() - 0.5) * 14,
      life: 5.5,
    });
  }

  yield;
  // ---- District props, food truck, vending machines, Under-Deck portals, and billboards -----------------------------
  const gnomaTruck = tryInstantiate(scene, 'gta-gnoma-truck', { footprint: 5.5 }, GNOMA_TRUCK.x, GNOMA_TRUCK.z, GNOMA_TRUCK.yaw);
  if (gnomaTruck) boxes.push(boxOf(gnomaTruck));
  buildGreenhouseStrip(scene, boxes);
  buildCulvertPortals(scene, boxes);
  const vending = scatterVendingMachines(scene, boxes);
  const dressing = buildDistrictDressing(scene, boxes);

  yield;
  // ---- The biomes: everything that stands on the biome ground (Fort Sandpit, the airfield, villages, farms) ----------
  const biomes = buildBiomes(scene);
  for (const b of biomes.boxes) boxes.push(b);
  yield;
  // ---- Countryside landscaping (scenery.ts): tree belts on the hills, hedgerows and walls along the country roads --------
  // ---- Outer-region settlements (settlements.ts): house clusters along the outer roads, in each region's theme -------
  buildSettlements(scene, boxes, biomes.softPlants);
  buildScenery(scene, boxes);
  yield;
  // ---- Water (Epic 4): river, canal, loch and sea surfaces; bridges, docks, locks and their moored boats -------------
  const water = buildWaterMeshes(scene);
  const waterworks = buildWaterworks(scene, boxes);
  placeBillboards(scene, boxes);
  yield;
  // ---- E28: the Wickets into Pardonlin, the roundabout islands, the Unmown's gate ----------------------------------------
  buildWickets(scene, boxes);
  buildRoundaboutIslands(scene, boxes);
  buildUnmownGate(scene, boxes);
  yield;
  // ---- E30: Pardonlin's town (pardonlin/town.ts): terraces, squares, quays, signs, colliders; the European traffic zone ----
  buildPardonlinTown(scene, boxes);
  yield;
  // ---- E11: Saltbucket Shore's coast (coast/): the boardwalk, Long Spoon Pier, the Bathtub Queen ------------------------
  buildCoast(scene, boxes);
  yield;
  // ---- E13: Rootwell (campus/): the university, the Anthill Observatory, Rootwell Field, Pinwheel Ridge ------------------
  buildRootwell(scene, boxes);
  yield;
  // ---- E17: the underground societies (societies/): the Underspan, Wader's Rest, the Burrow Door -----------------------
  buildSocieties(scene, boxes);
  yield;
  // ---- E31: the living world (living/build.ts): the Unmown preserve, the band hamlets, the High Tarn, roadside life ----
  buildLivingWorld(scene, boxes);
  yield;
  // ---- E16: the countryside (country/): Even-Estates sites, Trellisdown Vineyard, Brassknock Manor, Windfall Croft, camps --
  buildCountryside(scene, boxes);
  // W3-3: the Loch Moss glen village (lochMoss/).
  buildGlen(scene, boxes);

  yield;
  // ---- Walk points on sidewalks (every 8 units, the middle of the strip) --------------------------------------------
  for (const axis of ['vert', 'horz'] as Axis[]) {
    for (const v of ROAD_LINES) {
      for (const side of [-1, 1]) {
        for (let t = -CITY_HALF + 1; t < CITY_HALF; t += 8) {
          if (!inSegs(t, [CITY_SEG]) || crossCuts().some(([a, b]) => t >= a && t <= b)) continue;
          const off = v + side * SIDE_OFF;
          const x = axis === 'vert' ? off : t;
          const z = axis === 'vert' ? t : off;
          if (Math.abs(x) > CITY_HALF || Math.abs(z) > CITY_HALF) continue;
          if (insideBox(x, 0.5, z, boxes)) continue;
          walkPoints.push({ x, z });
        }
      }
    }
  }
  parkWalkPoints();
  for (const p of biomes.walkPoints) walkPoints.push(p);

  yield;
  // ---- Parked mowers (kerb side, not in a box, not on a highway, 6+ apart) -----------------------------------------
  const parked: ParkedSpot[] = [
    { x: -3.8, z: 22, yaw: 0, kind: 'ride-on' },
    { x: -3.8, z: 34, yaw: 0, kind: 'zero-turn' },
    { x: -134, z: 68, yaw: 0, kind: 'lowrider' },
    { x: -16, z: 34, yaw: Math.PI / 2, kind: 'mulch-spreader' },
    { x: -72, z: -72, yaw: 0, kind: 'boot-float' },
  ];
  for (const p of biomes.parked) parked.push(p);
  for (const p of waterworks.boats) parked.push(p);
  const restKinds: VehicleKind[] = [
    'ride-on', 'ride-on', 'ride-on', 'push-bike', 'push-bike', 'zero-turn',
  ];
  // Park an off-road combine in the industrial yard if clear of boxes (never on city roads).
  const yardCombine: ParkedSpot = { x: -172, z: 134, yaw: Math.PI / 2, kind: 'combine' };
  if (!insideBox(yardCombine.x, 0.5, yardCombine.z, boxes) && !nearHighway({ minX: yardCombine.x - 3, maxX: yardCombine.x + 3, minZ: yardCombine.z - 3, maxZ: yardCombine.z + 3 }, HALF_ROAD + 2)) {
    parked.push(yardCombine);
  }
  const validSpot = (s: ParkedSpot, axis: Axis): boolean => {
    if (insideBox(s.x, 0.5, s.z, boxes)) return false;
    if (nearHighway({ minX: s.x, maxX: s.x, minZ: s.z, maxZ: s.z }, HALF_ROAD + 2)) return false;
    const along = axis === 'vert' ? s.z : s.x;
    if (ROAD_LINES.some((w) => Math.abs(along - w) < 8)) return false;
    if (Math.abs(along) > CITY_HALF - 8) return false;
    return parked.every((p) => Math.hypot(p.x - s.x, p.z - s.z) >= 6);
  };
  const kerbRnd = mulberry32(REGIONS.turfton.data.kerbSeed ?? 0);
  for (const kind of restKinds) {
    for (let tries = 0; tries < 400; tries++) {
      let spot: ParkedSpot;
      const axis: Axis = kerbRnd() < 0.5 ? 'vert' : 'horz';
      const v = ROAD_LINES[Math.floor(kerbRnd() * ROAD_LINES.length)];
      const side = kerbRnd() < 0.5 ? -1 : 1;
      const [a, b] = CITY_SEG;
      const t = a + 8 + kerbRnd() * (b - a - 16);
      if (axis === 'vert') spot = { x: v + side * KERB, z: t, yaw: kerbRnd() < 0.5 ? 0 : Math.PI, kind };
      else spot = { x: t, z: v + side * KERB, yaw: kerbRnd() < 0.5 ? Math.PI / 2 : -Math.PI / 2, kind };
      if (validSpot(spot, axis)) { parked.push(spot); break; }
    }
  }
  // E31: parked vehicles in the outer bands and the Unmown (living/parked.ts).
  for (const p of livingParked(boxes)) parked.push(p);
  for (const p of CAMPUS_PARKED) parked.push(p); // FX14 G5#16: the campus car park

  // CX1 (L126): every solid-looking static prop the builders left without a collider gets one from its geometry.
  // `?solids=0` skips it (perf comparisons only).
  if (flag('solids', { doc: 'set to 0 to skip the prop colliders (perf comparisons only)', kind: 'dev' }) !== '0') endPropSolids(boxes);
  else endPropSolids([]);

  yield;
  // ---- Road graph output and the World ------------------------------------------------------------------------------
  const world: World = {
    boxes,
    roads: { nodes, laneOffset: LANE_OFFSET },
    walkPoints,
    spawn: { ...SPAWN },
    hospital: { ...HOSPITAL.respawn },
    parked,
    base: {
      minX: BASE.minX, maxX: BASE.maxX, minZ: BASE.minZ, maxZ: BASE.maxZ,
      padX: BASE.padX, padZ: BASE.padZ, gateX: BASE.gateX, gateZ: BASE.gateZ,
      guardPosts: BASE.guardPosts.map((p) => ({ ...p })),
    },
    half: H,
    biomeAt,
    airfield: { ...AIRFIELD, planeSpots: AIRFIELD.planeSpots.map((p) => ({ ...p })) },
    dewBarrels: biomes.dewBarrels,
    vending,
    sun,
    hemi,
    update(dt: number, focusX: number, focusZ: number, nightFactor = 0) {
      sun.target.position.set(focusX, 0, focusZ);
      sun.position.set(focusX + 60, 100, focusZ + 40);
      biomes.update(dt);
      dressing.update(dt, nightFactor);
      water.update(dt, focusX, focusZ);
      waterworks.update(dt);
      terrain?.update(focusX, focusZ);
    },
    updateLamps(dt, vehicles, playerX, playerZ, fx, play) {
      for (let i = flyingLamps.length - 1; i >= 0; i--) {
        const f = flyingLamps[i];
        f.life -= dt;
        f.vy -= 20 * dt;
        f.mesh.position.x += f.vx * dt;
        f.mesh.position.y += f.vy * dt;
        f.mesh.position.z += f.vz * dt;
        f.mesh.rotation.x += f.spinX * dt;
        f.mesh.rotation.y += f.spinY * dt;
        f.mesh.rotation.z += f.spinZ * dt;
        if (f.mesh.position.y < 0.25) {
          f.mesh.position.y = 0.25;
          f.vy = Math.abs(f.vy) * 0.42;
          f.vx *= 0.78;
          f.vz *= 0.78;
          f.spinX *= 0.7;
          f.spinY *= 0.7;
          f.spinZ *= 0.7;
        }
        if (f.life <= 0) {
          scene.remove(f.mesh);
          flyingLamps.splice(i, 1);
        }
      }

      for (const lamp of lampSpots) {
        if (!lamp.intact) {
          lamp.resetT -= dt;
          if (lamp.resetT <= 0 && Math.hypot(playerX - lamp.x, playerZ - lamp.z) > 80) {
            lamp.intact = true;
            lamp.box.h = LAMP_POLE_TOP;
            for (let p = 0; p < lampMeshes.length; p++) {
              lampRestoreMat.multiplyMatrices(lamp.baseMatrix, lampPartMatrices[p]);
              lampMeshes[p].setMatrixAt(lamp.index, lampRestoreMat);
              lampMeshes[p].instanceMatrix.needsUpdate = true;
            }
          }
          continue;
        }
        for (const v of vehicles) {
          if (v.y >= 2.2 || Math.abs(v.speed) <= 3.5) continue;
          const dx = lamp.x - v.x;
          const dz = lamp.z - v.z;
          const reach = v.spec.radius + 0.55;
          if (dx * dx + dz * dz > reach * reach) continue;
          const d = Math.hypot(dx, dz) || 1;
          const spd = Math.abs(v.speed);
          const fwdX = Math.sin(v.yaw) * v.speed;
          const fwdZ = Math.cos(v.yaw) * v.speed;
          knockLamp(
            lamp,
            (dx / d) * Math.max(4.5, spd * 0.65) + fwdX * 0.5 + (Math.random() - 0.5) * 2.5,
            4.5 + Math.min(7.5, spd * 0.24),
            (dz / d) * Math.max(4.5, spd * 0.65) + fwdZ * 0.5 + (Math.random() - 0.5) * 2.5,
            fx,
            play,
          );
          break;
        }
      }
    },
    hitLamp(x, y, z, fx, play) {
      if (y > 2.4) return false;
      for (const lamp of lampSpots) {
        if (!lamp.intact) continue;
        const dx = lamp.x - x;
        const dz = lamp.z - z;
        if (dx * dx + dz * dz <= 0.65 * 0.65) {
          knockLamp(
            lamp,
            (Math.random() - 0.5) * 6,
            5.5,
            (Math.random() - 0.5) * 6,
            fx,
            play,
          );
          return true;
        }
      }
      return false;
    },
  };
  return world;
}
