import { flag } from '../core/flags';
import { mulberry32 } from '../core/math';
// Builds the world: Turfton (the grid city of roads, sidewalks, towers, garden-object buildings and the park), the
// winding highways and the road graph, the coloured ground of the four biomes, and then calls buildBiomes for
// everything that stands out there (Fort Sandpit, the airfield, the villages and farms).
import * as THREE from 'three';
import { buildPrefab } from '@lawn/prefabs';
import { LAYER } from '@lawn/depth';
import { AIRFIELD, AMPHITHEATER, BASE, BIOME_GROUND, BODEGA, BUILDINGS, CITY_HALF, CLAY_MART, COLORS, CULVERT_PORTALS, GNOMA_TRUCK, GNOMECINO, HOSPITAL, LANE_OFFSET, MULCH_CLUB, PAY_N_GLAZE, ROAD_LINES, SIDE_VALVE, SPAWN, THORNE_TOWER, VIEW, biomeAt } from '../config';
import { insideBox, roundOf } from '../vehicle/collide';
import { glazeShopColliders } from '../glaze/glazeBay';
import { type GroundKind, TILE, groundTexture, planarUv } from '../terrain/textures';
import { buildBiomes } from './biomes';
import { REGIONS, REGION_IDS } from './levels';
import { buildTerrainChunks } from '../terrain/terrainMesh';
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
import type { BiomeId, Box, World } from '../types';
import { buildWickets } from '../pardonlin/wickets';
import { buildRoundaboutIslands } from '../traffic/roundaboutIslands';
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
import { beginPropSolids, endPropSolids } from './solidProps';
import { type Axis, merged, groundPoly } from './geometry';
import { measure, instantiate, boxOf, tryInstantiate } from './prefabTools';
import { dressMulchClub, buildThorneTower, buildAmphitheater, buildPatioHeights, buildGreenhouseStrip, buildCulvertPortals } from './turftonLandmarks';
import { buildRoadSurfaces, buildRoadGraph, H, SIDE_OFF, BLOCK_INSET, EDGES, PARK_CENTRE, GAP, HW_MARGIN, type Rect, overlap, inSegs, crossCuts, CITY_SEG, nearHighway } from './roadGrid';
import { placeLamps, updateLampRuntime, hitLampRuntime } from './lamps';
import { placeParked } from './parked';
import { placeVendingMachines } from './vendingSpots';
export { tryInstantiate } from './prefabTools';

// Phones: a lighter render keeps the frame rate up (fewer pixels, a smaller shadow map).
const COARSE = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;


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
  buildRoadSurfaces(scene, Boolean(terrain));

  yield;
  const nodes = buildRoadGraph();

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

  // Street lamps (lamps.ts): every 25 units along the outer edge of each sidewalk, one instanced mesh per lamp part.
  const lamps = placeLamps(scene, boxes);

  yield;
  // ---- District props, food truck, vending machines, Under-Deck portals, and billboards -----------------------------
  const gnomaTruck = tryInstantiate(scene, 'gta-gnoma-truck', { footprint: 5.5 }, GNOMA_TRUCK.x, GNOMA_TRUCK.z, GNOMA_TRUCK.yaw);
  if (gnomaTruck) boxes.push(boxOf(gnomaTruck));
  buildGreenhouseStrip(scene, boxes);
  buildCulvertPortals(scene, boxes);
  const vending = placeVendingMachines(scene, boxes);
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
  // Parked mowers and the rest of the fleet (parked.ts)
  const parked = placeParked(boxes, [...biomes.parked, ...waterworks.boats]);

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
      updateLampRuntime(lamps, dt, vehicles, playerX, playerZ, fx, play);
    },
    hitLamp(x, y, z, fx, play) {
      return hitLampRuntime(lamps, x, y, z, fx, play);
    },
  };
  return world;
}