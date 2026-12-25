// The east edge (FX14): Rootwell Field Station (D17, FIELD_STATION in types.ts) and the Dust Flats' edge by the
// east-band road (G5#5: dry grass and cacti giving way to hedges, a sign). The plan is pure data (no scene) so the
// test can check it; buildEastEdge turns it into scenery, installEastEdge wakes Figwort.
import * as THREE from 'three';
import { LAYER, flatLayer } from '@lawn/depth';
import { getPrefab } from '@lawn/prefabs';
import type { JobsDeps } from '../jobs/types';
import type { Box } from '../types';
import { createAmbientGnomes, type AmbientGnomeDef } from '../npc/ambientGnomes';
import { buildPieces, planPieces, signBoard, textPlate, type HomePiece, type SignBoardOpts } from '../homes/pieces';
import { heightAt } from '../terrain/terrain';
import { paintAt } from '../terrain/terrainPaint';
import { FIELD_STATION, type RootwellPart } from './types';

const S = FIELD_STATION;
const W = -Math.PI / 2;

// ---- Seeded noise (the same every load) ----------------------------------------------------------------------------

function rnd(a: number, b: number, salt = 0): number {
  let h = (Math.imul(Math.round(a * 8), 73856093) ^ Math.imul(Math.round(b * 8), 19349663) ^ Math.imul(salt + 1, 83492791)) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// ---- The field station ---------------------------------------------------------------------------------------------

export type PlotKind = 'bare' | 'seedlings' | 'weeds' | 'moss';
export interface Plot { x: number; z: number; w: number; d: number; kind: PlotKind; name: string }
export interface Stake { x: number; z: number; name: string }

/** The twelve plots in reading order (row by row), their ground and the label on their stake. */
const PLOT_NAMES: readonly [string, PlotKind][] = [
  ['CONTROL', 'bare'], ['CONTROL (AGAIN)', 'bare'], ['DO NOT WATER', 'bare'], ['WATERED (BY ACCIDENT)', 'seedlings'],
  ['MOSS (VOLUNTEER)', 'moss'], ['PLOT 7', 'seedlings'], ['TOO MUCH SUN', 'bare'], ['TOO LITTLE SUN', 'seedlings'],
  ['SAME AS PLOT 3', 'bare'], ['RESULTS PENDING', 'seedlings'], ['WEEDS (OBJECTIVE)', 'weeds'], ['PLOT 12 (MISSING)', 'bare'],
];

/** Where a stake stands: just south of its plot's south-west corner, label to the south. */
const stakeFor = (p: Plot): Stake => ({ x: p.x + 0.5, z: p.z + p.d + 0.35, name: p.name });

export interface EastPlan {
  plots: Plot[];
  /** Plots in the second little group (west end of the band), same ground kinds. */
  sparePlots: Plot[];
  stakes: Stake[];
  /** The transect: a line of numbered stakes across the band. */
  transect: Stake[];
  signs: SignBoardOpts[];
  pieces: HomePiece[];
  /** Colliders the plan adds by hand (the mast: its guy pegs would make the prefab's own box huge). */
  boxes: Box[];
}

/** Seat height of the gnome above the ground under the chair (tuned by eye against the chair's sling). */
const SEAT_LIFT = 0.2;

/** Figwort, asleep in the deck chair. Read at install time: the ground has to exist first. */
export function figwort(): AmbientGnomeDef {
  // The seat of the deck chair (prefab seat [0, 0.34, 0.42]) in world: the chair faces west, so local +z is -x.
  const x = S.sleeper.x - 0.42 * 1.1, z = S.sleeper.z;
  return {
    id: 'rw-figwort', name: 'Figwort', x, z, yaw: S.sleeper.yaw, idle: 'sleep-seated', y: heightAt(x, z) + SEAT_LIFT,
    look: {
      hat: 0x3b6ea5, shirt: 0xefe3c8, pants: 0x2c3e50, skin: 0xf1c27d, boots: 0x222222, beard: 0xb8b8b8,
      hair: null, freckles: true, dress: false, glasses: false, bowlCut: null,
    },
    bubble: 'Zzz. Recording. Zzz.',
  };
}

function stationPieces(plots: Plot[], spare: Plot[], stakes: Stake[], transect: Stake[]): HomePiece[] {
  const out: HomePiece[] = [];
  const add = (prefab: string, x: number, z: number, yaw = 0, o: Partial<HomePiece> = {}): void => {
    out.push({ prefab, x, z, yaw, solid: false, ...o });
  };
  // The hut (solid), its soil-core rack beside the door, the mast (own box, below).
  add('field-station-hut', S.hut.x, S.hut.z, S.hut.yaw, { solid: true });
  add('soil-core-rack', S.hut.x - 5.5, S.hut.z - 5.2, W);
  add('weather-mast', S.mast.x, S.mast.z, 0.4);
  // Three or four rain gauges in a row on the grass, a little crooked.
  for (let i = 0; i < 4; i++) add('rain-gauge', S.hut.x + 6 + i * 3.2, S.hut.z + 12 + (i % 2) * 0.6 + rnd(i, 3) * 0.5, rnd(i, 4) * 6);
  // The sleeper's deck chair, a watering can beside it, a wheelbarrow and a can by the plots.
  add('deck-chair', S.sleeper.x, S.sleeper.z, S.sleeper.yaw, { scale: 1.1 });
  add('watering-can', S.sleeper.x + 0.3, S.sleeper.z + 1.2, 0.8, { scale: 1.6 });
  add('wheelbarrow', S.plots.x - 4, S.plots.z + 10, 0.5, { scale: 1.7 });
  add('watering-can', S.plots.x + 22, S.plots.z + 25.8, 2.2, { scale: 1.6 });
  // The stakes: every plot, and the transect.
  for (const k of stakes) add('plot-stake', k.x, k.z, 0, { scale: 1.5, tint: 0xc8352f });
  for (const p of spare) add('plot-stake', stakeFor(p).x, stakeFor(p).z, 0, { scale: 1.5, tint: 0xe0b020 });
  for (const k of transect) add('plot-stake', k.x, k.z, 0, { scale: 1.5, tint: 0x3b6ea5 });
  // Seedlings in rows, and one plot gone to weeds.
  for (const p of [...plots, ...spare]) {
    if (p.kind === 'seedlings') {
      for (let r = 0; r < 3; r++) for (let c = 0; c < Math.floor(p.w / 1.3); c++) {
        add('grass-tuft', p.x + 0.8 + c * 1.3, p.z + 1 + r * 2, rnd(c, r) * 6, { scale: 0.8 });
      }
    } else if (p.kind === 'weeds') {
      for (let i = 0; i < 12; i++) {
        const x = p.x + 0.6 + rnd(i, p.x, 5) * (p.w - 1.2), z = p.z + 0.6 + rnd(i, p.z, 6) * (p.d - 1.2);
        add(i % 3 === 0 ? 'ornamental-grass' : 'grass-tuft', x, z, rnd(i, 7) * 6, { scale: i % 3 === 0 ? 0.8 : 1.4 });
      }
    } else if (p.kind === 'moss') {
      for (let i = 0; i < 6; i++) add('wildflower-patch', p.x + 1 + rnd(i, p.x, 8) * (p.w - 2), p.z + 1 + rnd(i, p.z, 9) * (p.d - 2), rnd(i, 1) * 6, { scale: 0.5 });
    }
  }
  // The two bee boxes (solid) with flowers round them.
  S.beeBoxes.forEach((b, i) => add('bee-hive', b.x, b.z, i ? 2.4 : 2.9, { solid: true, scale: 1.4 }));
  const mid = { x: (S.beeBoxes[0].x + S.beeBoxes[1].x) / 2, z: (S.beeBoxes[0].z + S.beeBoxes[1].z) / 2 };
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05 + 0.4;
    add('wildflower-patch', mid.x + Math.cos(a) * (3.4 + (i % 2)), mid.z + Math.sin(a) * (3 + (i % 2)), a, { scale: 0.9 });
  }
  // The light touch across the rest of the band: a wildflower strip, a bench facing the view.
  for (let i = 0; i < 7; i++) add('wildflower-patch', 1628 + i * 11 + rnd(i, 1) * 3, -196 + rnd(i, 2) * 3, rnd(i, 3) * 6, { scale: 1 + rnd(i, 4) * 0.5 });
  add('bench', 1700, -258, W, { scale: 1.3 });
  return out;
}

export function planEastEdge(): EastPlan {
  const g = S.plots;
  const plots: Plot[] = PLOT_NAMES.map(([name, kind], i) => ({
    x: g.x + (i % g.cols) * (g.w + g.gap), z: g.z + Math.floor(i / g.cols) * (g.d + g.gap), w: g.w, d: g.d, kind, name,
  }));
  const sparePlots: Plot[] = [
    { x: 1520, z: -420, w: 6, d: 5, kind: 'bare', name: 'PLOT 13 (SPARE)' },
    { x: 1530, z: -420, w: 6, d: 5, kind: 'seedlings', name: 'NOT A PLOT' },
  ];
  const stakes = plots.map(stakeFor);
  const transect: Stake[] = Array.from({ length: 9 }, (_, i) => ({ x: 1500 + i * 25, z: -206 + Math.sin(i * 0.9) * 2.5, name: `T${i + 1}` }));
  const signs: SignBoardOpts[] = [{
    front: 'ROOTWELL FIELD STATION\nEXPERIMENTS IN PROGRESS', back: 'PLEASE DO NOT\nWAKE THE EXPERIMENT',
    x: S.sign.x, z: S.sign.z, yaw: S.sign.yaw, w: 2.6, h: 1.1,
  }, {
    front: 'ROOTWELL\nIRRIGATED SINCE TUESDAY', back: 'THE DUST FLATS\nIRRIGATED NEVER',
    x: EDGE_SIGN.x, z: EDGE_SIGN.z, yaw: EDGE_SIGN.yaw, w: 2.6, h: 1.1,
  }];
  const pieces = [...stationPieces(plots, sparePlots, stakes, transect), ...edgePieces()];
  const boxes: Box[] = [{
    minX: S.mast.x - 0.4, maxX: S.mast.x + 0.4, minZ: S.mast.z - 0.4, maxZ: S.mast.z + 0.4, h: heightAt(S.mast.x, S.mast.z) + 6,
  }];
  return { plots, sparePlots, stakes, transect, signs, pieces, boxes };
}

// ---- The Dust Flats' edge ------------------------------------------------------------------------------------------

/** The band west of the east-band road: x 842..930 (the campus site starts at 980), z -150..250. */
export const EDGE_BAND = { minX: 842, maxX: 930, minZ: -150, maxZ: 250 } as const;
/** Beside the east-band road (z 50, eastbound), facing the traffic: the front reads from the west. */
export const EDGE_SIGN = { x: 902, z: 35, yaw: W } as const;

/** Is this spot on the green side of the ragged seam? (Unpainted ground is the Flats' own sand.) */
export function greenAt(x: number, z: number): boolean {
  const p = paintAt(x, z);
  return p === 'grass' || p === 'meadow' || p === 'farm' || p === 'moss';
}

/** The nearest road (the east-band road, its roundabout and the north-south road) is at least this far from props. */
function edgeSpotOk(x: number, z: number, taken: { x: number; z: number; r: number }[], r: number): boolean {
  if (Math.abs(z - 50) < 9 + r) return false;                       // the east-band road (z ~42..50 here)
  if (Math.hypot(x - 940, z - 40) < 26 + r) return false;            // the roundabout
  if (Math.hypot(x - EDGE_SIGN.x, z - EDGE_SIGN.z) < 3 + r) return false;
  return taken.every((t) => Math.hypot(x - t.x, z - t.z) >= t.r + r);
}

function edgePieces(): HomePiece[] {
  const B = EDGE_BAND;
  const out: HomePiece[] = [];
  const taken: { x: number; z: number; r: number }[] = [];
  const add = (prefab: string, x: number, z: number, yaw: number, scale: number, r: number): void => {
    out.push({ prefab, x, z, yaw, scale, solid: false });
    taken.push({ x, z, r });
  };
  // Hedges first, on the green side near the road: short runs of two or three, gaps between.
  for (let k = 0; k < 9; k++) {
    const zc = B.minZ + 25 + k * 42 + rnd(k, 1, 11) * 14;
    const xc = 922 + rnd(k, 2, 11) * 4;
    if (!greenAt(xc, zc)) continue;
    const n = 2 + (k % 2);
    for (let i = 0; i < n; i++) {
      const z = zc + (i - (n - 1) / 2) * 2.1;
      if (edgeSpotOk(xc, z, taken, 1.2)) add('euro-box-hedge', xc, z, Math.PI / 2, 1, 1.1);
    }
  }
  // Barrel cacti on the sand side, thinning toward the grass; tufts of bleached grass right through the band.
  for (let cx = B.minX; cx < B.maxX; cx += 7) {
    for (let cz = B.minZ; cz < B.maxZ; cz += 7) {
      const x = Math.min(B.maxX, cx + rnd(cx, cz, 21) * 7), z = Math.min(B.maxZ, cz + rnd(cx, cz, 22) * 7);
      const t = (x - B.minX) / (B.maxX - B.minX);                    // 0 at the Flats, 1 at the road
      const green = greenAt(x, z);
      if (!green && rnd(cx, cz, 23) < 0.2 * (1 - t) ** 1.5 + 0.02) {
        if (edgeSpotOk(x, z, taken, 1)) add('barrel-cactus', x, z, rnd(cx, cz, 24) * 6.28, 2.4 + rnd(cx, cz, 25) * 1.6, 1);
      } else if (rnd(cx, cz, 26) < (green ? 0.3 : 0.45) * (0.5 + t)) {
        if (edgeSpotOk(x, z, taken, 0.8)) add('marram-grass', x, z, rnd(cx, cz, 27) * 6.28, 1.5 + rnd(cx, cz, 28) * 1.3, 0.8);
      } else if (!green && rnd(cx, cz, 29) < 0.015 && edgeSpotOk(x, z, taken, 1)) {
        add('tumbleweed', x, z, rnd(cx, cz, 30) * 6.28, 2.2, 1);
      }
    }
  }
  return out;
}

// ---- Building it ---------------------------------------------------------------------------------------------------

const PLOT_COLOURS: Record<PlotKind, [number, number]> = {
  bare: [0x6b4a30, 0x4a3320],
  seedlings: [0x5a4128, 0x3e2b19],
  weeds: [0x5b5a30, 0x42441f],
  moss: [0x4f5b35, 0x3b4627],
};
const FURROW = 0.5;

/** Tilled earth: rows of ridge and furrow along x, draped on the ground in one decal mesh for every plot. */
function plotBeds(plots: readonly Plot[]): THREE.Mesh {
  const pos: number[] = [], col: number[] = [], idx: number[] = [];
  const c = new THREE.Color();
  for (const p of plots) {
    const rows = Math.round(p.d / FURROW), cols = Math.round(p.w);
    for (let r = 0; r < rows; r++) {
      c.setHex(PLOT_COLOURS[p.kind][r % 2]);
      const base = pos.length / 3;
      for (let i = 0; i <= cols; i++) {
        for (const z of [p.z + r * FURROW, p.z + (r + 1) * FURROW]) {
          const x = p.x + (i / cols) * p.w;
          pos.push(x, heightAt(x, z) + 0.05, z);
          col.push(c.r, c.g, c.b);
        }
      }
      for (let i = 0; i < cols; i++) {
        const a = base + i * 2;
        idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const mat = flatLayer(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), LAYER.decal);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'field-station-plots';
  return mesh;
}

/** Static scenery for the field station and the Dust Flats' edge (push colliders into boxes). */
export function buildEastEdge(scene: THREE.Scene, boxes: Box[]): void {
  const plan = planEastEdge();
  const group = new THREE.Group();
  group.name = 'east-edge';
  group.add(plotBeds([...plan.plots, ...plan.sparePlots]));
  const pieces = plan.pieces.filter((p) => getPrefab(p.prefab));
  // Signs: boards in the batch, text on the boards.
  for (const s of plan.signs) {
    const sb = signBoard(s);
    sb.piece.solid = false;
    pieces.push(sb.piece);
    group.add(sb.plates);
  }
  // Labels on the stakes' label faces (stake scale 1.5: label face at z 0.0375 * 1.5, y 0.5 * 1.5).
  if (getPrefab('plot-stake')) {
    for (const k of [...plan.stakes, ...plan.sparePlots.map(stakeFor), ...plan.transect]) {
      const base = planPieces([{ prefab: 'plot-stake', x: k.x, z: k.z, yaw: 0, scale: 1.5 }]).placements[0]?.y ?? heightAt(k.x, k.z);
      group.add(textPlate(k.name, k.x, base + 0.75, k.z + 0.08, 0, { w: 0.3, h: 0.18, bg: 0xf4f1e6, fg: 0x3a2a18 }));
    }
  }
  scene.add(group);
  boxes.push(...buildPieces(scene, pieces, 'east-edge'), ...plan.boxes);
}

/** Figwort, asleep in the deck chair at the field station. */
export function installEastEdge(deps: JobsDeps): RootwellPart {
  const people = createAmbientGnomes(deps.scene, [figwort()]);
  return {
    update(dt) {
      const p = deps.player;
      people.update(dt, p.x, p.z);
    },
  };
}
