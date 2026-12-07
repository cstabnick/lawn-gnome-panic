// Gnome Theft Auto HUD map painter: the static minimap background and the big map paint. Moved verbatim from hud.ts.
import { CITY_HALF, ROAD_WIDTH, ROOTWELL_AIRFIELD } from '../config';
import { REGIONS, REGION_IDS, waterBodies, waterPaths } from '../worldBuild/levels';
import { BODIES } from '../water/water';
import { terrainFlat } from '../terrain/terrain';
import { RoadNode, World } from '../types';
import { REGION_MAP } from '../map/palette';
import { PIT_LANE, TRACK, trackSamples } from '../raceTrack/track';
import { ALL_TRACKS } from '../raceTrack/tracks';
import { ROUTES, routesOfKind } from '../mountainRoutes/routes';
import { Track } from '../raceTrack/trackDef';
import { drawSkywaysOnMap } from '../highways/map';
import { MAP, OUTLINE, hexColor } from './markers';
import { MapRect, PAINT_CELL, REGION_FEATHER, drawHillshade, paintedGroundImage, wobblyBorder } from './worldLayers';

const MAP_BG_MAX_PX = 2048;

/** The static minimap picture of a world: at most MAP_BG_MAX_PX across, north (+z) up. */
export function buildBackground(world: World): HTMLCanvasElement {
  const W = 2 * world.half;
  const k = Math.min(1, MAP_BG_MAX_PX / W);
  const c = document.createElement('canvas');
  c.width = Math.round(W * k);
  c.height = c.width;
  const g = c.getContext('2d');
  if (!g) return c;
  paintWorld(g, world, k, 0, 0, null);
  return c;
}

/**
 * Paint the map of `world` on `g` at `s` px per world unit, the picture's top-left corner at (-ox, -oy) px. `cull` limits the
 * work to a rectangle of the picture (a tile); null paints it all. The big map calls this per tile as it zooms, so
 * everything stays sharp; edges and outlines keep a pixel width instead of growing with the zoom.
 */
export function paintWorld(g: CanvasRenderingContext2D, world: World, s: number, ox: number, oy: number, cull: MapRect | null): void {
  const H = world.half;
  const W = 2 * H;
  g.save();
  g.setTransform(s, 0, 0, s, -ox, -oy); // draw in world units
  // Thin lines: the full width when zoomed out, about 1.2 px per unit of width when zoomed in.
  const e = (w: number) => Math.min(w, (1.2 * w) / s);
  const pad = ROAD_WIDTH + 6;
  // Is a rectangle of the picture (u0..u1, v0..v1) near the culling window?
  const near = (u0: number, v0: number, u1: number, v1: number): boolean =>
    !cull || (u1 >= cull.u0 - pad && u0 <= cull.u1 + pad && v1 >= cull.v0 - pad && v0 <= cull.v1 + pad);
  if (cull) {
    g.beginPath();
    g.rect(cull.u0, cull.v0, cull.u1 - cull.u0, cull.v1 - cull.v0);
    g.clip();
  }
  // Mirrored in x so the picture agrees with the 3D view: facing north (+z), east (-x) is on the right.
  const X = (x: number) => H - x;
  const Y = (z: number) => H - z;
  // A world rectangle as a pixel rectangle [x, y, w, h] (the mirror flips it, so take the corners in order).
  const rect = (minX: number, maxX: number, minZ: number, maxZ: number): [number, number, number, number] => {
    const x0 = X(maxX);
    const z0 = Y(maxZ);
    return [x0, z0, X(minX) - x0, Y(minZ) - z0];
  };
  const poly = (pts: [number, number][], color: number, edge?: { color: number; width: number }) => {
    g.beginPath();
    pts.forEach(([x, z], i) => (i === 0 ? g.moveTo(X(x), Y(z)) : g.lineTo(X(x), Y(z))));
    g.closePath();
    g.fillStyle = hexColor(color);
    g.fill();
    if (edge) {
      g.strokeStyle = hexColor(edge.color);
      g.lineWidth = edge.width;
      g.stroke();
    }
  };

  g.fillStyle = hexColor(REGION_MAP.city);
  g.fillRect(0, 0, W, W);
  // Regions from their border polygons (data.border in the region documents), drawn as a hand-drawn chart (G9 N1): the
  // straight sector edges wander (wobblyBorder: the same wobble on both sides of a shared edge, so no gaps), and a
  // feathered pass on top softens where two regions meet. The hard pass stays under it so the world's rim stays crisp.
  for (const id of REGION_IDS) {
    if (id === 'turfton') continue;
    poly(wobblyBorder(REGIONS[id].border, H), REGION_MAP[REGIONS[id].data.region]);
  }
  g.save();
  // The blur is in canvas px: about REGION_FEATHER world units at this zoom.
  g.filter = `blur(${Math.max(1.5, Math.min(14, REGION_FEATHER * s)).toFixed(1)}px)`;
  g.globalAlpha = 0.8;
  for (const id of REGION_IDS) {
    if (id === 'turfton') continue;
    poly(wobblyBorder(REGIONS[id].border, H), REGION_MAP[REGIONS[id].data.region]);
  }
  g.restore();
  // Turfton on top.
  g.fillStyle = hexColor(REGION_MAP.city);
  g.fillRect(...rect(-CITY_HALF, CITY_HALF, -CITY_HALF, CITY_HALF));

  // Painted ground (G4#5, G3#25): where the terrain paint lays a ground other than the region's own (the snow on Snowcap
  // Rise and Snowdrop Slope, Pail Pond's ice, the lawn north of the Saltbucket sand), the map follows the paint.
  const painted = paintedGroundImage(H);
  if (painted) {
    // Blurred about one paint cell so it reads as washed colour, not speckle (G9 N1).
    g.save();
    g.filter = `blur(${Math.max(1, Math.min(6, PAINT_CELL * s * 0.7)).toFixed(1)}px)`;
    g.imageSmoothingEnabled = true;
    g.drawImage(painted, 0, 0, W, W);
    g.restore();
  }
  // Hills: a hillshade over the ground colours (flat terrain draws nothing, so the map is unchanged).
  if (!terrainFlat()) drawHillshade(g, H, W, cull ?? { u0: 0, v0: 0, u1: W, v1: W });

  // Still water under the roads: the reserved still-water bodies filled, the river course stroked. The roads drawn
  // after them sit on top, which shows the bridge points.
  g.fillStyle = hexColor(MAP.water);
  for (const w of waterBodies()) {
    const [rx, ry, rw, rh] = rect(w.minX, w.maxX, w.minZ, w.maxZ);
    // A body with its own shore exponent other than 4 (the round High Tarn) is drawn as an ellipse, not a block.
    const own = BODIES.find((b) => b.id === w.id);
    if (own && own.p !== 4) {
      g.beginPath();
      g.ellipse(rx + rw / 2, ry + rh / 2, Math.abs(rw) / 2, Math.abs(rh) / 2, 0, 0, Math.PI * 2);
      g.fill();
    } else g.fillRect(rx, ry, rw, rh);
  }
  g.strokeStyle = hexColor(MAP.water);
  g.lineCap = 'round';
  g.lineJoin = 'round';
  for (const p of waterPaths()) {
    g.beginPath();
    p.points.forEach(([x, z], i) => (i === 0 ? g.moveTo(X(x), Y(z)) : g.lineTo(X(x), Y(z))));
    g.lineWidth = p.width;
    g.stroke();
  }

  // Roads: every link once (from the lower id to the higher one). A light edge under each dark road keeps it visible on
  // every ground colour.
  const byId = new Map<number, RoadNode>();
  for (const n of world.roads.nodes) byId.set(n.id, n);
  const roadPath = () => {
    g.beginPath();
    for (const n of world.roads.nodes) {
      for (const id of n.links) {
        if (id <= n.id) continue;
        const m = byId.get(id);
        if (!m) continue;
        if (cull && !near(Math.min(X(n.x), X(m.x)), Math.min(Y(n.z), Y(m.z)), Math.max(X(n.x), X(m.x)), Math.max(Y(n.z), Y(m.z)))) continue;
        g.moveTo(X(n.x), Y(n.z));
        g.lineTo(X(m.x), Y(m.z));
      }
    }
  };
  g.lineCap = 'round';
  roadPath();
  g.strokeStyle = hexColor(MAP.roadEdge);
  g.lineWidth = ROAD_WIDTH + e(2.5);
  g.stroke();
  roadPath();
  g.strokeStyle = hexColor(MAP.road);
  g.lineWidth = ROAD_WIDTH;
  g.stroke();

  // The Lost & Found Speedway: the closed circuit with a white kerb edge and its pit lane.
  const trackPath = () => {
    g.beginPath();
    trackSamples().forEach((p, i) => (i === 0 ? g.moveTo(X(p.x), Y(p.z)) : i % 3 === 0 ? g.lineTo(X(p.x), Y(p.z)) : undefined));
    g.closePath();
  };
  g.lineJoin = 'round';
  trackPath();
  g.strokeStyle = '#f4f4f4';
  g.lineWidth = TRACK.width + e(3);
  g.stroke();
  trackPath();
  g.strokeStyle = hexColor(MAP.road);
  g.lineWidth = TRACK.width;
  g.stroke();
  g.beginPath();
  PIT_LANE.forEach(([x, z], i) => (i === 0 ? g.moveTo(X(x), Y(z)) : g.lineTo(X(x), Y(z))));
  g.lineWidth = 5;
  g.stroke();
  // The dirt tracks (E14), at their own width; the open ones are an open line.
  for (const t of ALL_TRACKS) {
    if (t.id === 'lost-and-found' || t.def.relief === 'none') continue;
    g.beginPath();
    t.samples().forEach((p, i) => (i === 0 ? g.moveTo(X(p.x), Y(p.z)) : i % 3 === 0 ? g.lineTo(X(p.x), Y(p.z)) : undefined));
    if (t.closed) g.closePath();
    g.strokeStyle = '#5b4630';
    g.lineWidth = t.def.width + e(3);
    g.stroke();
    g.strokeStyle = '#9a7a52';
    g.lineWidth = t.def.width;
    g.stroke();
  }
  // E33: the mountain routes that are not roads (the roads are in the road graph). A route is culled like a road: its
  // bounds, mirrored like the map, must touch the culling window.
  const routeBox = (t: Track): boolean => {
    const b = t.bounds();
    const x0 = X(b.maxX);
    const z0 = Y(b.maxZ);
    return near(Math.min(x0, X(b.minX)), Math.min(z0, Y(b.minZ)), Math.max(x0, X(b.minX)), Math.max(z0, Y(b.minZ)));
  };
  const routeLine = (t: Track, closed: boolean) => {
    g.beginPath();
    t.samples().forEach((p, i) => (i === 0 ? g.moveTo(X(p.x), Y(p.z)) : i % 3 === 0 ? g.lineTo(X(p.x), Y(p.z)) : undefined));
    if (closed) g.closePath();
  };
  for (const id of routesOfKind('track')) {
    const t = ROUTES[id];
    if (!routeBox(t)) continue;
    g.lineCap = 'round';
    routeLine(t, false);
    g.strokeStyle = '#5b4630';
    g.lineWidth = t.def.width + e(2);
    g.stroke();
    routeLine(t, false);
    g.strokeStyle = '#b8a27a';
    g.lineWidth = t.def.width;
    g.stroke();
  }
  for (const id of routesOfKind('trail')) {
    const t = ROUTES[id];
    if (!routeBox(t)) continue;
    routeLine(t, false);
    g.setLineDash([e(6), e(4)]);
    g.strokeStyle = '#7a5a3a';
    g.lineWidth = Math.max(e(2.2), 2.2);
    g.stroke();
    g.setLineDash([]);
  }

  // The skyways (highways/map.ts): drawn over the roads they cross. They work in pixels, so give them the pixel mapping.
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  drawSkywaysOnMap(g, (x) => X(x) * s - ox, (z) => Y(z) * s - oy);
  g.restore();

  // Fort Sandpit: sand inside a walled outline.
  const b = world.base;
  g.fillStyle = hexColor(MAP.sand);
  g.fillRect(...rect(b.minX, b.maxX, b.minZ, b.maxZ));
  g.strokeStyle = hexColor(MAP.wall);
  g.lineWidth = e(2);
  g.strokeRect(...rect(b.minX, b.maxX, b.minZ, b.maxZ));

  // Runways (desert strip and Rootwell Field): forward = (sin yaw, cos yaw), width across it.
  for (const a of [world.airfield, ROOTWELL_AIRFIELD]) {
    const fx = Math.sin(a.yaw);
    const fz = Math.cos(a.yaw);
    const sx = Math.cos(a.yaw);
    const sz = -Math.sin(a.yaw);
    const hl = a.length / 2;
    const hw = a.width / 2;
    poly(
      [
        [a.x + fx * hl + sx * hw, a.z + fz * hl + sz * hw],
        [a.x + fx * hl - sx * hw, a.z + fz * hl - sz * hw],
        [a.x - fx * hl - sx * hw, a.z - fz * hl - sz * hw],
        [a.x - fx * hl + sx * hw, a.z - fz * hl + sz * hw],
      ],
      MAP.runway,
      { color: MAP.runwayEdge, width: 1.5 },
    );
  }

  // Buildings and walls: a light fill with a dark edge, so they stand out from the ground around them.
  g.fillStyle = hexColor(MAP.building);
  g.strokeStyle = OUTLINE;
  g.lineWidth = e(1);
  for (const bx of world.boxes) {
    if (bx.h < 2) continue;
    const r = rect(bx.minX, bx.maxX, bx.minZ, bx.maxZ);
    if (cull && !near(r[0], r[1], r[0] + r[2], r[1] + r[3])) continue;
    g.fillRect(...r);
    g.strokeRect(...r);
  }
  g.restore();
}
