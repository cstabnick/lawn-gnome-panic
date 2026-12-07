// The scatter context for the biome scatters: the shared state (boxes, reserved zones, the running PRNG draw and the
// generator's view of the world) and the closure helpers that place things on it. The helpers are moved verbatim from
// buildBiomes (epic 6): they reach the state through `s`, the one object every helper and every scatter block shares.
import * as THREE from 'three';
import { CITY_HALF, HIGHWAYS, biomeAt, Highway } from '../../config';
import { GENERATORS, REGIONS, RegionId } from '../levels';
import { blendedRegionAt } from '../../terrain/regionBlend';
import { Box, BiomeId, ParkedSpot, VehicleKind } from '../../types';
import { heightAt, withGround } from '../../terrain/terrain';
import { nearTrack } from '../../raceTrack/tracks';
import { addGroundToGeometry } from '../../terrain/terrainMesh';
import { onWaterCourse } from '../../water/water';
import { plantKindIndex } from '../../flora/kinds';
import { variedTreeScale } from '../../trees/heights';
import { deckContactsAt } from '../../highways/deck';
import { mulberry32 } from '@lawn/level';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Pt, Rect, Measure, Batch, H, TWO_PI, CELL, ROAD_CLEAR, localBox, measure, inRect, rectOf, boxAt, BUILDING_SIDE, levelEnough, sitable, roadDist } from './geom';
import type { BiomeBuild } from '../biomes';


export interface SteamPuff { mesh: THREE.Mesh; baseX: number; baseY: number; baseZ: number; phase: number; speed: number; maxH: number }
export interface Flicker { mat: THREE.MeshStandardMaterial; base: number; amp: number; speed: number }

/** What the biome scatters and setpieces share. One per buildBiomes call. */
export interface ScatterCtx {
  readonly scene: THREE.Scene;
  readonly boxes: Box[];
  readonly softPlants: Rect[];
  readonly walkPoints: Pt[];
  readonly parked: ParkedSpot[];
  readonly reserved: Rect[];
  readonly treeLog: BiomeBuild['trees'];
  readonly steamPuffs: SteamPuff[];
  readonly flickers: Flicker[];
  /** The running generator's PRNG draw (noRandom outside a scatter: a draw there throws). */
  rnd: () => number;
  /** The world half-size the running generator sees. */
  half: number;
  oldFence: number | null;
  genRoads: readonly Highway[];
  /** The region whose scatter is running (for the tree height rules), and every tree built (treeLog). */
  treeRegion: RegionId;
  uni(a: number, b: number): number;
  addBox(b: Box): void;
  boxNear(x: number, z: number, r: number): boolean;
  anywhere(): Pt;
  free(x: number, z: number, margin: number): boolean;
  findSpot(pick: () => Pt, margin: number, biome: BiomeId, tries: number, ok?: (p: Pt) => boolean): Pt | null;
  drop(batch: Batch, m: Measure, p: Pt, solid: boolean): void;
  scatter(batch: Batch, id: string, biome: BiomeId, scale: number, solid: boolean, pick?: () => Pt, ok?: (p: Pt) => boolean): Pt | null;
  placeAt(batch: Batch, id: string, scale: number, yaw: number, solid: boolean, p: Pt): boolean;
  addSafeBox(b: Box, extraRoadClear?: number): boolean;
  addMerged(geos: THREE.BufferGeometry[], material: THREE.Material, castShadow?: boolean, receiveShadow?: boolean): THREE.Mesh | null;
  addWorld(geos: THREE.BufferGeometry[], material: THREE.Material, castShadow?: boolean, receiveShadow?: boolean): THREE.Mesh | null;
  tree(batch: Batch, id: string, drawn: number, p: Pt): void;
  treeAt(batch: Batch, id: string, biome: BiomeId, scale: number, ok?: (p: Pt) => boolean): Pt | null;
  walk(x: number, z: number): void;
  siteFor(biome: BiomeId, want: Pt, radius: number): Pt | null;
  village(batch: Batch, c: Pt, id: string, scale: number, count: number, ring: number, palm: string | null): void;
  park(kind: VehicleKind, biome: BiomeId, near: Pt | null, margin?: number, reach?: number): void;
  addSteam(x: number, z: number, count: number, maxH: number): void;
  startGenerator(id: RegionId): void;
  startBand(id: RegionId): void;
  startOuter(id: RegionId): void;
}

/** A PRNG draw that throws: the scatter functions are only called inside a generator. */
export const noRandom = (): number => { throw new Error('biomes: random numbers are only drawn inside a scatter generator'); };

export function createScatterCtx(scene: THREE.Scene): ScatterCtx {
  const boxes: Box[] = [];
  const softPlants: Rect[] = [];
  const walkPoints: Pt[] = [];
  const parked: ParkedSpot[] = [];
  const reserved: Rect[] = [];
  const treeLog: BiomeBuild['trees'] = [];
  const steamPuffs: SteamPuff[] = [];
  const flickers: Flicker[] = [];
  const s = {
    scene, boxes, softPlants, walkPoints, parked, reserved, treeLog, steamPuffs, flickers,
    rnd: noRandom, half: H, oldFence: null, genRoads: HIGHWAYS, treeRegion: 'turfton',
  } as ScatterCtx;
  // Box lookup: a grid of cells, so clearance checks do not scan every box.
  const grid = new Map<string, Box[]>();
  const cellKey = (i: number, j: number): string => `${i},${j}`;
  const addBox = (b: Box): void => {
    boxes.push(b);
    for (let i = Math.floor(b.minX / CELL); i <= Math.floor(b.maxX / CELL); i++) {
      for (let j = Math.floor(b.minZ / CELL); j <= Math.floor(b.maxZ / CELL); j++) {
        const k = cellKey(i, j);
        const list = grid.get(k);
        if (list) list.push(b); else grid.set(k, [b]);
      }
    }
  };
  /** True when a box comes within r of (x, z). */
  const boxNear = (x: number, z: number, r: number): boolean => {
    for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++) {
      for (let j = Math.floor((z - r) / CELL); j <= Math.floor((z + r) / CELL); j++) {
        for (const b of grid.get(cellKey(i, j)) ?? []) {
          if (x > b.minX - r && x < b.maxX + r && z > b.minZ - r && z < b.maxZ + r) return true;
        }
      }
    }
    return false;
  };

  const uni = (a: number, b: number): number => a + s.rnd() * (b - a);
  // What the running generator sees of the world. Version 2 biome scatters first replay version 1 exactly, so for that
  // part startGenerator sets these from base.params: the old world half (600), the old fence line (595, which was a
  // collider then) and only the highways that existed (the first `roads` of LAYOUT.highways).
  /** True when one of the old perimeter fence's four colliders (at |x| or |z| = oldFence) comes within r of (x, z). */
  const oldFenceNear = (x: number, z: number, r: number): boolean => {
    if (s.oldFence === null) return false;
    const e = s.oldFence;
    const box = (minX: number, maxX: number, minZ: number, maxZ: number) =>
      x > minX - r && x < maxX + r && z > minZ - r && z < maxZ + r;
    return box(-e - 0.8, -e + 0.8, -e, e) || box(e - 0.8, e + 0.8, -e, e)
      || box(-e, e, -e - 0.8, -e + 0.8) || box(-e, e, e - 0.8, e + 0.8);
  };
  const anywhere = (): Pt => ({ x: uni(-s.half + 14, s.half - 14), z: uni(-s.half + 14, s.half - 14) });

  /** A spot an object of radius `margin` can stand on: in the world, off Turfton and the highways, outside the reserved zones, clear of boxes. */
  /** A skyway embankment or a low stretch of deck within `margin` of (x, z) (nothing tall may stand there). */
  const nearSkywayFoot = (x: number, z: number, margin: number): boolean => {
    for (const dx of [0, margin, -margin]) {
      for (const dz of [0, margin, -margin]) {
        for (const c of deckContactsAt(x + dx, z + dz)) if (c.solid || c.surfaceY - c.land < 9) return true;
      }
    }
    return false;
  };

  const free = (x: number, z: number, margin: number): boolean => {
    if (Math.abs(x) > s.half - 12 || Math.abs(z) > s.half - 12) return false;
    if (Math.abs(x) <= CITY_HALF + margin && Math.abs(z) <= CITY_HALF + margin) return false;
    if (roadDist(x, z, s.genRoads) < ROAD_CLEAR + margin) return false;
    if (reserved.some((r) => inRect(r, x, z, margin))) return false;
    if (nearTrack(x, z, margin + 2)) return false;
    if (nearSkywayFoot(x, z, margin + 2)) return false;
    return !boxNear(x, z, margin) && !oldFenceNear(x, z, margin);
  };

  /** The biome whose scatter may grow at (x, z): the hard biome, except in a border band where a seeded hash mixes the two neighbours (regionBlend.ts). Looks only. */
  const lookBiomeAt = (x: number, z: number): BiomeId => REGIONS[blendedRegionAt(x, z)].data.region;

  /** A free point of `biome` that `pick` proposes, or null after `tries` attempts. */
  const findSpot = (pick: () => Pt, margin: number, biome: BiomeId, tries: number, ok?: (p: Pt) => boolean): Pt | null => {
    for (let t = 0; t < tries; t++) {
      const p = pick();
      if (lookBiomeAt(p.x, p.z) === biome && free(p.x, p.z, margin) && (!ok || ok(p))) return p;
    }
    return null;
  };

  /** Adds a measured prefab centred on footprint point p; a solid one also gets its box. */
  const drop = (batch: Batch, m: Measure, p: Pt, solid: boolean): void => {
    if (onWaterCourse(p.x, p.z, Math.max(m.hw, m.hd) + 3)) return;
    batch.push(withGround({ id: m.id, x: p.x + m.ox, z: p.z + m.oz, yaw: m.yaw, scale: m.s }));
    if (!solid && plantKindIndex(m.id) >= 0) softPlants.push({ minX: p.x - m.hw, maxX: p.x + m.hw, minZ: p.z - m.hd, maxZ: p.z + m.hd });
    if (solid) addBox(boxAt({ minX: p.x - m.hw, maxX: p.x + m.hw, minZ: p.z - m.hd, maxZ: p.z + m.hd }, m.h));
  };

  /** One prefab on a random free spot of `biome`. Returns the spot, or null. */
  const scatter = (
    batch: Batch, id: string, biome: BiomeId, scale: number, solid: boolean,
    pick: () => Pt = anywhere, ok?: (p: Pt) => boolean,
  ): Pt | null => {
    const m = measure(id, scale, uni(0, TWO_PI));
    const p = findSpot(pick, Math.max(m.hw, m.hd, 0.5), biome, 200, (q) => sitable(m, q, solid) && (!ok || ok(q)));
    if (p) drop(batch, m, p, solid);
    return p;
  };

  /** One prefab at a fixed point, if the spot is free. */
  const placeAt = (batch: Batch, id: string, scale: number, yaw: number, solid: boolean, p: Pt): boolean => {
    const m = measure(id, scale, yaw);
    if (!free(p.x, p.z, Math.max(m.hw, m.hd, 0.5)) || !sitable(m, p, solid)) return false;
    drop(batch, m, p, solid);
    return true;
  };

  /** Registers a box collider only if its bounding radius stays clear of every highway leg. */
  /** `b.h` is the box's height above the ground (not an absolute top). */
  const addSafeBox = (b: Box, extraRoadClear = 1): boolean => {
    const cx = (b.minX + b.maxX) / 2;
    const cz = (b.minZ + b.maxZ) / 2;
    const r = Math.hypot((b.maxX - b.minX) / 2, (b.maxZ - b.minZ) / 2);
    if (roadDist(cx, cz) < ROAD_CLEAR + r + extraRoadClear) return false;
    addBox(boxAt(b, b.h));
    return true;
  };

  /** Merges non-empty geometries into one scene mesh. */
  const addMerged = (
    geos: THREE.BufferGeometry[], material: THREE.Material, castShadow = true, receiveShadow = true,
  ): THREE.Mesh | null => {
    if (geos.length === 0) return null;
    const geo = mergeGeometries(geos, false);
    if (!geo) return null;
    const mesh = new THREE.Mesh(geo, material);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = receiveShadow;
    scene.add(mesh);
    return mesh;
  };

  /** Merges world-space geometries (built at their absolute heights) onto the ground. */
  const addWorld = (
    geos: THREE.BufferGeometry[], material: THREE.Material, castShadow = true, receiveShadow = true,
  ): THREE.Mesh | null => addMerged(geos.map((g) => addGroundToGeometry(g)), material, castShadow, receiveShadow);

  /** Trunk half-size. The giant oak's trunk radius is 0.225 per unit of scale (0.9 at its full scale of 4). */
  const trunkOf = (id: string, scale: number): number => (id === 'giant-oak' ? 0.225 * scale : 0.5);
  /** A tree is drawn at its trunk; only the trunk is solid (flyers pass over the crown). */
  const tree = (batch: Batch, id: string, drawn: number, p: Pt): void => {
    // Height variation (W4-18): the region's range and cap, by a position hash (no random draw, so placement is unchanged).
    const unitH = localBox(id).max.y;
    let scale = variedTreeScale(s.treeRegion, p.x, p.z, drawn, unitH);
    // A trunk wide enough to count as a building (BUILDING_SIDE) must stand on level ground: on a slope it stays under that width.
    const wide = trunkOf(id, scale);
    if (wide * 2 >= BUILDING_SIDE && !levelEnough({ minX: p.x - wide, maxX: p.x + wide, minZ: p.z - wide, maxZ: p.z + wide })) {
      scale = Math.min(scale, (BUILDING_SIDE - 0.1) / 2 / (trunkOf(id, 1)));
    }
    const t = trunkOf(id, scale);
    const yaw = uni(0, TWO_PI);
    if (onWaterCourse(p.x, p.z, t + 3)) return;
    batch.push(withGround({ id, x: p.x, z: p.z, yaw, scale }));
    treeLog.push({ id, region: s.treeRegion, x: p.x, z: p.z, scale, height: unitH * scale, drawnHeight: unitH * drawn });
    addBox(boxAt({ minX: p.x - t, maxX: p.x + t, minZ: p.z - t, maxZ: p.z + t }, unitH * scale));
  };
  const treeAt = (batch: Batch, id: string, biome: BiomeId, scale: number, ok?: (p: Pt) => boolean): Pt | null => {
    const t = trunkOf(id, scale);
    // A trunk is a solid collider: a giant oak's (min side at least BUILDING_SIDE) must stand on level ground too.
    const p = findSpot(anywhere, t + 0.1, biome, 200, (q) => (2 * t < BUILDING_SIDE || levelEnough(rectOf(q.x, q.z, t, t))) && (!ok || ok(q)));
    if (p) tree(batch, id, scale, p);
    return p;
  };

  const walk = (x: number, z: number): void => {
    if (Math.abs(x) < s.half - 2 && Math.abs(z) < s.half - 2 && !boxNear(x, z, 0.6) && !oldFenceNear(x, z, 0.6) && !onWaterCourse(x, z, 2)) walkPoints.push({ x, z });
  };

  /** A village centre near `want`: the first nearby point of `biome` at least 30 from every highway. */
  const siteFor = (biome: BiomeId, want: Pt, radius: number): Pt | null => {
    const offs = [[0, 0], [0, 40], [0, -40], [40, 0], [-40, 0], [30, 30], [-30, -30], [30, -30], [-30, 30]];
    for (const [dx, dz] of offs) {
      const p = { x: want.x + dx, z: want.z + dz };
      if (biomeAt(p.x, p.z) === biome && roadDist(p.x, p.z, s.genRoads) >= 30 && free(p.x, p.z, radius)) return p;
    }
    return null;
  };

  /** A ring of `count` huts around c, each facing the middle, then walk points between them. Reserves the village. */
  const village = (batch: Batch, c: Pt, id: string, scale: number, count: number, ring: number, palm: string | null): void => {
    const huts: Pt[] = [];
    const a0 = uni(0, TWO_PI);
    for (let k = 0; k < count; k++) {
      const ang = a0 + ((k + 0.3 + s.rnd() * 0.4) * TWO_PI) / count;
      const r = ring * uni(0.85, 1.15);
      const p = { x: c.x + Math.cos(ang) * r, z: c.z + Math.sin(ang) * r };
      const m = measure(id, scale, Math.atan2(c.x - p.x, c.z - p.z));
      if (!free(p.x, p.z, Math.max(m.hw, m.hd, 0.5)) || !sitable(m, p, true)) continue;
      drop(batch, m, p, true);
      huts.push(p);
    }
    if (palm) {
      tree(batch, palm, 1, { x: c.x - 2, z: c.z + 2 });
      tree(batch, palm, 1, { x: c.x + 2, z: c.z - 2 });
    }
    walk(c.x, c.z);
    huts.forEach((a, k) => {
      const b = huts[(k + 1) % huts.length];
      walk((a.x + b.x) / 2, (a.z + b.z) / 2);
    });
    const span = ring * 1.4 + 6;
    reserved.push(rectOf(c.x, c.z, span, span));
  };

  /** A parked mower of `kind` on a free spot of `biome`, near `near` when given. */
  const park = (kind: VehicleKind, biome: BiomeId, near: Pt | null, margin = 3, reach = 24): void => {
    for (let t = 0; t < 200; t++) {
      const p = near ? { x: near.x + uni(-reach, reach), z: near.z + uni(-reach, reach) } : anywhere();
      if (biomeAt(p.x, p.z) !== biome || !free(p.x, p.z, margin)) continue;
      if (parked.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 6)) continue;
      parked.push({ x: p.x, z: p.z, yaw: uni(0, TWO_PI), kind });
      return;
    }
  };

  const addSteam = (x: number, z: number, count: number, maxH: number): void => {
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshStandardMaterial({ color: 0xe8f3ed, transparent: true, opacity: 0.42, roughness: 1 });
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.55 + (i % 2) * 0.2, 8, 6), mat);
      const px = x + (i % 3 - 1) * 0.45, pz = z + (Math.floor(i / 3) - 0.5) * 0.45;
      const baseY = heightAt(px, pz);
      m.position.set(px, baseY + 0.4, pz);
      scene.add(m);
      steamPuffs.push({ mesh: m, baseX: px, baseY, baseZ: pz, phase: (i / count) * TWO_PI, speed: 0.9 + (i % 3) * 0.25, maxH });
    }
  };

  /** Starts a region's scatter generator: checks its id and version, then continues the PRNG stream from its seed. */
  const startGenerator = (id: RegionId): void => {
    const base = REGIONS[id].base;
    const want = GENERATORS[id];
    if (base.id !== want.id || base.version !== want.version) {
      throw new Error(`biomes: ${id} wants generator ${base.id} v${base.version}; this code is ${want.id} v${want.version}`);
    }
    s.treeRegion = id;
    s.rnd = mulberry32(base.seed ?? 0);
    // The version 1 part of a version 2 scatter: the old world, as that code saw it.
    s.half = Number(base.params.half);
    s.oldFence = Number(base.params.fence);
    s.genRoads = HIGHWAYS.slice(0, Number(base.params.roads));
  };
  /** Starts a batch-3 band's scatter (E01): the whole 2800 map, every highway, a PRNG stream from the document's seed. */
  const startBand = (id: RegionId): void => {
    const base = REGIONS[id].base;
    const want = GENERATORS[id];
    if (base.id !== want.id || base.version !== want.version) {
      throw new Error(`biomes: ${id} wants generator ${base.id} v${base.version}; this code is ${want.id} v${want.version}`);
    }
    s.treeRegion = id;
    s.rnd = mulberry32(base.seed ?? 0);
    s.half = H;
    s.oldFence = null;
    s.genRoads = HIGHWAYS;
  };
  /**
   * Starts a region's outer-ring pass: the world as it was when the pass was written (base.params.outerHalf, 900: the
   * 1800 x 1800 map, so the batch-3 bands round it do not change what it draws), and a PRNG stream of its own
   * (base.params.outerSeed).
   */
  const startOuter = (id: RegionId): void => {
    s.treeRegion = id;
    s.half = Number(REGIONS[id].base.params.outerHalf ?? H);
    s.oldFence = null;
    s.genRoads = HIGHWAYS;
    s.rnd = mulberry32(Number(REGIONS[id].base.params.outerSeed));
  };

  Object.assign(s, {
    uni, addBox, boxNear, anywhere, free, findSpot, drop, scatter, placeAt, addSafeBox, addMerged, addWorld,
    tree, treeAt, walk, siteFor, village, park, addSteam, startGenerator, startBand, startOuter,
  });
  return s;
}
