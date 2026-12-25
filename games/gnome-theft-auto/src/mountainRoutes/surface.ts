// E33: the drawn surfaces of the mountain routes: asphalt with lines on the roads, gravel on the Hatband, a trodden path on
// the Brim Walk (worn snow on the snowy stretches, dirt where the ground is bare). Draped on the ground on draw layers
// (@lawn/depth), no colliders.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { LAYER, flatLayer } from '@lawn/depth';
import { TILE, groundTexture, planarUv, type GroundKind } from '../terrain/textures';
import { addGroundToGeometry, drapedRibbon } from '../terrain/terrainMesh';
import { paintAt } from '../terrain/terrainPaint';
import { HIGHWAYS, ROAD_WIDTH } from '../config';
import { distToPolyline } from '../landforms/noise';
import type { Track } from '../raceTrack/trackDef';
import { ALL_PADS } from './pads';
import { ALL_ROUTES, ROUTE_IDS } from './routes';
import type { PadDef, RouteDef } from './types';

type Pt = readonly [number, number];

const WHITE_LINE = 0xf2f2f2;
const PAD_CELL = 2;

/** A material for one draw layer (flatLayer sets the polygon offset in place). */
function mat(layer: number, color: number, map?: THREE.Texture): THREE.MeshStandardMaterial {
  return flatLayer(new THREE.MeshStandardMaterial({ color, map, roughness: 1 }), layer);
}

/** Points `lat` metres left of a route's centre line, every 2nd sample (open: ends at the last sample). */
function laneOf(track: Track, lat: number): Pt[] {
  const S = track.samples();
  const pts: Pt[] = [];
  for (let k = 0; k < S.length; k += 2) pts.push([S[k].x + S[k].nx * lat, S[k].z + S[k].nz * lat]);
  if ((S.length - 1) % 2 !== 0) {
    const e = S[S.length - 1];
    pts.push([e.x + e.nx * lat, e.z + e.nz * lat]);
  }
  return pts;
}

const segLen = (a: Pt, b: Pt): number => Math.hypot(b[0] - a[0], b[1] - a[1]);

/** The point a distance `d` along an open polyline (clamped to its ends). */
function pointAt(pts: readonly Pt[], d: number): Pt {
  let acc = 0;
  for (let k = 0; k + 1 < pts.length; k++) {
    const l = segLen(pts[k], pts[k + 1]);
    if (acc + l >= d || k + 2 === pts.length) {
      const t = l > 0 ? Math.min(1, Math.max(0, (d - acc) / l)) : 0;
      return [pts[k][0] + (pts[k + 1][0] - pts[k][0]) * t, pts[k][1] + (pts[k + 1][1] - pts[k][1]) * t];
    }
    acc += l;
  }
  return pts[pts.length - 1];
}

/** An open polyline cut into dashes: `on` metres drawn, `off` metres gap, along its length. */
function dashes(pts: readonly Pt[], on: number, off: number): Pt[][] {
  let total = 0;
  for (let k = 0; k + 1 < pts.length; k++) total += segLen(pts[k], pts[k + 1]);
  const out: Pt[][] = [];
  for (let a = 0; a < total; a += on + off) {
    const b = Math.min(a + on, total);
    if (b - a < 0.5) continue;
    const piece: Pt[] = [pointAt(pts, a)];
    let acc = 0;
    for (let k = 0; k + 1 < pts.length; k++) {
      acc += segLen(pts[k], pts[k + 1]);
      if (acc > a && acc < b) piece.push(pts[k + 1]);
    }
    piece.push(pointAt(pts, b));
    out.push(piece);
  }
  return out;
}

/** A flat quad with corners c[0..3] (world x, z), lifted `lift` above the ground and draped on it. */
function quad(c: readonly Pt[], lift: number): THREE.BufferGeometry {
  const [a, b, d] = c;
  // y of (b - a) x (d - a): positive when the corners wind so the quad faces up.
  const up = (b[1] - a[1]) * (d[0] - a[0]) - (b[0] - a[0]) * (d[1] - a[1]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(c.flatMap(([x, z]) => [x, lift, z]), 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(c.flatMap(([x, z]) => [x, -z]), 2));
  g.setIndex(up > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]);
  return addGroundToGeometry(g);
}

/** Merge pieces into one named mesh on its own material (receives shadows, casts none). */
function addMesh(scene: THREE.Scene, name: string, geos: THREE.BufferGeometry[], material: THREE.Material, tile?: number): void {
  if (geos.length === 0) return;
  const geo = mergeGeometries(geos, false);
  for (const g of geos) g.dispose();
  if (!geo) return;
  if (tile) planarUv(geo, tile);
  const mesh = new THREE.Mesh(geo, material);
  mesh.name = name;
  mesh.receiveShadow = true;
  mesh.castShadow = false;
  scene.add(mesh);
}

/** The ribbon along a route for its whole length, `width` wide, lifted and draped. */
function ribbon(track: Track, lat: number, width: number, lift: number): THREE.BufferGeometry {
  return drapedRibbon(laneOf(track, lat), width, lift);
}

/** Road: asphalt, a solid edge line on each side, a dashed white centre line, gravel verges beyond the edges. */
function buildRoad(scene: THREE.Scene, id: string, track: Track, def: RouteDef): void {
  const half = def.width / 2;
  const edgeLat = half - 0.35;
  addMesh(scene, `e33-${id}-road`, [ribbon(track, 0, def.width, 0.08)],
    mat(LAYER.road, 0xffffff, groundTexture('asphalt')), TILE.asphalt);

  const lines: THREE.BufferGeometry[] = [];
  for (const side of [1, -1]) lines.push(ribbon(track, side * edgeLat, 0.15, 0.11));
  const centre = laneOf(track, 0);
  for (const piece of dashes(centre, 3, 5)) lines.push(drapedRibbon(piece, 0.15, 0.11));
  addMesh(scene, `e33-${id}-lines`, lines, mat(LAYER.marking, WHITE_LINE));

  if (def.shoulder > 0) {
    const verge: THREE.BufferGeometry[] = [];
    for (const side of [1, -1]) verge.push(ribbon(track, side * (half + def.shoulder / 2), def.shoulder, 0.05));
    // Under the road and the pads (LAYER.tint), so where the draped edges meet, the asphalt and the pads win.
    addMesh(scene, `e33-${id}-verge`, verge, mat(LAYER.tint, 0xffffff, groundTexture('gravel')), TILE.gravel);
  }
}

/**
 * The centre line of `track` (every 2nd sample) cut into pieces that leave out where it lies on one of `over` (a wider
 * route drawn on the same layer: the Hatband where it joins the road, the Brim Walk where it crosses the road or the
 * Hatband), so two ribbons never share a spot and flicker.
 */
/** True near a band road (a trail's snow halo would lie in the plane of the road's own verge and flicker). */
function nearHighway(x: number, z: number, extra: number): boolean {
  return HIGHWAYS.some((h) => distToPolyline(x, z, h.points) <= (h.width ?? ROAD_WIDTH) / 2 + 3 + extra);
}

function piecesOff(track: Track, over: readonly Track[]): Pt[][] {
  const S = track.samples();
  const out: Pt[][] = [];
  let cur: Pt[] = [];
  for (let k = 0; k < S.length; k += 2) {
    const p = S[k];
    const covered = over.some((o) => {
      const reach = o.def.width / 2 + o.def.shoulder + track.def.width / 2 + 0.3;
      const spot = o.locate(p.x, p.z, reach);
      return spot !== null && Math.abs(spot.lat) <= reach;
    }) || ((track.def as RouteDef).kind === 'trail' && nearHighway(p.x, p.z, track.def.width * 0.73 + 1));
    if (covered) {
      if (cur.length >= 2) out.push(cur);
      cur = [];
    } else cur.push([p.x, p.z]);
  }
  if (cur.length >= 2) out.push(cur);
  return out;
}

/** Track: a narrow gravel shelf (left out where it runs onto a road). */
function buildTrack(scene: THREE.Scene, id: string, track: Track): void {
  const roads = ALL_ROUTES.filter((t) => (t.def as RouteDef).kind === 'road');
  addMesh(scene, `e33-${id}-road`, piecesOff(track, roads).map((pts) => drapedRibbon(pts, track.def.width, 0.07)),
    mat(LAYER.road, 0xffffff, groundTexture('gravel')), TILE.gravel);
}

/** Paint kinds that read as bare soil (a dirt path there); everything else on the Brim Walk (snow, ice, gravel, rock, unpainted) gets the worn, pale path, never a brown strip across stone. */
const BARE_PAINT: ReadonlySet<string> = new Set(['dirt', 'mud', 'grass', 'sand']);

/**
 * Cut each piece into runs of snowy and bare ground (a vote over +-6 points, so a single patch of gravel in the snow does
 * not chop the path up). Neighbouring runs share their joining point, so there is no gap.
 */
function splitByGround(pieces: readonly Pt[][]): { snow: Pt[][]; bare: Pt[][] } {
  const snow: Pt[][] = [], bare: Pt[][] = [];
  for (const pts of pieces) {
    const raw = pts.map(([x, z]) => (BARE_PAINT.has(String(paintAt(x, z))) ? 1 : 0));
    const isBare = pts.map((_, k) => {
      let sum = 0, n = 0;
      for (let d = -6; d <= 6; d++) if (k + d >= 0 && k + d < pts.length) { sum += raw[k + d]; n++; }
      return sum / n >= 0.55;
    });
    let start = 0;
    for (let k = 1; k <= pts.length; k++) {
      if (k < pts.length && isBare[k] === isBare[start]) continue;
      const run = pts.slice(start, Math.min(k + 1, pts.length));
      if (run.length >= 2) (isBare[start] ? bare : snow).push(run);
      start = k;
    }
  }
  return { snow, bare };
}

/** A polyline pushed sideways by a gentle, deterministic wobble (metres), so a ribbon's edge is soft and irregular. */
function wobbled(pts: readonly Pt[], amp: number, phase: number): Pt[] {
  return pts.map(([x, z], k) => {
    const a = pts[Math.max(0, k - 1)], b = pts[Math.min(pts.length - 1, k + 1)];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const off = amp * (Math.sin(k * 0.55 + phase) * 0.65 + Math.sin(k * 1.7 + phase * 2.1) * 0.35);
    return [x - ((b[1] - a[1]) / l) * off, z + ((b[0] - a[0]) / l) * off] as Pt;
  });
}

/**
 * Trail: a trodden footpath (left out where it crosses a road or the Hatband). Worn snow on the snowy stretches (a faint
 * wide halo of packed snow under a narrower grey-blue core, both with wobbly edges), dirt where the ground is bare.
 */
function buildTrail(scene: THREE.Scene, id: string, track: Track): void {
  const wider = ALL_ROUTES.filter((t) => (t.def as RouteDef).kind !== 'trail');
  const { snow, bare } = splitByGround(piecesOff(track, wider));
  const w = track.def.width;
  addMesh(scene, `e33-${id}-path`, bare.map((pts) => drapedRibbon(pts, w, 0.06)),
    mat(LAYER.road, 0xd8c8a8, groundTexture('dirt')), TILE.dirt);
  // The halo is a layer under the pads and the core (tint, area, road), and the lifts grow in the same order.
  addMesh(scene, `e33-${id}-snow-edge-path`, snow.map((pts) => drapedRibbon(wobbled(pts, 0.1, 1.3), w * 1.45, 0.045)),
    mat(LAYER.tint, 0xe6edf4, groundTexture('snow')), TILE.snow);
  addMesh(scene, `e33-${id}-snow-path`, snow.map((pts) => drapedRibbon(wobbled(pts, 0.12, 0.2), w * 0.8, 0.06)),
    mat(LAYER.road, 0xd6dfe9, groundTexture('snow')), TILE.snow);
}

const PAD_KINDS: readonly GroundKind[] = ['asphalt', 'gravel', 'dirt', 'rock', 'snow'];
/** A pad's tint over its ground texture: trodden snow is greyer than the snow around it, the terrace gravel warm and pale. */
const PAD_TINT: Partial<Record<GroundKind, number>> = { snow: 0xc9d4e0, gravel: 0xe6dccb };

/** A round pad as rings of ~1.2 m cells (so it drapes), its edge a little irregular. Cells on any route's road are skipped. */
function roundPad(p: PadDef, routes: readonly Track[], out: THREE.BufferGeometry[]): void {
  const rings = Math.max(2, Math.ceil(p.hw / 1.2)), segs = 16;
  const edge = (a: number): number => 1 + 0.07 * Math.sin(a * 3 + p.x) + 0.04 * Math.sin(a * 7 + p.z);
  const at = (k: number, a: number): Pt => {
    const r = (k / rings) * p.hw * edge(a);
    return [p.x + Math.cos(a) * r, p.z + Math.sin(a) * r];
  };
  for (let k = 0; k < rings; k++) {
    for (let j = 0; j < segs; j++) {
      const a0 = (j / segs) * Math.PI * 2, a1 = ((j + 1) / segs) * Math.PI * 2;
      const mid = at(k + 0.5, (a0 + a1) / 2);
      if (routes.some((t) => t.onRoad(mid[0], mid[1]))) continue;
      out.push(quad([at(k, a0), at(k + 1, a0), at(k + 1, a1), at(k, a1)], 0.05));
    }
  }
}

/** Pads: flat rectangles cut into ~2 m cells (so they drape), skipping cells on any route's road. Round pads are discs. */
function buildPads(scene: THREE.Scene, routes: readonly Track[]): void {
  const byKind = new Map<GroundKind, THREE.BufferGeometry[]>(PAD_KINDS.map((k) => [k, []]));
  for (const p of ALL_PADS) {
    const kind = p.surface ?? 'gravel';
    const out = byKind.get(kind)!;
    if (p.round) { roundPad(p, routes, out); continue; }
    const cu = Math.max(1, Math.ceil((2 * p.hw) / PAD_CELL));
    const cv = Math.max(1, Math.ceil((2 * p.hd) / PAD_CELL));
    const du = (2 * p.hw) / cu, dv = (2 * p.hd) / cv;
    const c = Math.cos(p.yaw), s = Math.sin(p.yaw);
    // Local (u across, v along) to world: u * (cos, -sin) + v * (sin, cos).
    const world = (u: number, v: number): Pt => [p.x + u * c + v * s, p.z - u * s + v * c];
    for (let i = 0; i < cu; i++) {
      for (let j = 0; j < cv; j++) {
        const u0 = -p.hw + i * du, u1 = u0 + du;
        const v0 = -p.hd + j * dv, v1 = v0 + dv;
        const mid = world((u0 + u1) / 2, (v0 + v1) / 2);
        if (routes.some((t) => t.onRoad(mid[0], mid[1]))) continue;
        out.push(quad([world(u0, v0), world(u1, v0), world(u1, v1), world(u0, v1)], 0.05));
      }
    }
  }
  for (const kind of PAD_KINDS) {
    const geos = byKind.get(kind) ?? [];
    addMesh(scene, `e33-pads-${kind}`, geos, mat(LAYER.area, PAD_TINT[kind] ?? 0xffffff, groundTexture(kind)), TILE[kind]);
  }
}

/** Build every drawn surface of the mountain routes and their pads into `scene` (merged meshes, draw layers). */
export function buildRouteSurfaces(scene: THREE.Scene): void {
  ALL_ROUTES.forEach((track, i) => {
    const id = ROUTE_IDS[i];
    const def = track.def as RouteDef;
    if (def.kind === 'road') buildRoad(scene, id, track, def);
    else if (def.kind === 'track') buildTrack(scene, id, track);
    else buildTrail(scene, id, track);
  });
  buildPads(scene, ALL_ROUTES);
}
