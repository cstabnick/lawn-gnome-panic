// E26: one street-race meet in the world: its props, signs, vignettes, organiser, bookie, flag-dropper, residents, crowd,
// lights and sound, from the data in meets.ts (where) and cast.ts (who). Built the way rutbottom/index.ts builds its bowl:
// static props in one buildStaticCells call, colliders pushed to world.boxes, people as ambient gnomes.
import * as THREE from 'three';
import { LAYER, flatLayer } from '@lawn/depth';
import { buildPrefab, getPrefab, type StaticPrefabPlacement } from '@lawn/prefabs';
import { createAmbientGnomes, type AmbientGnomeDef } from '../npc/ambientGnomes';
import { buildStaticCells } from '../engine/cull';
import { buildSignText } from '../pardonlin/town';
import type { PlanSign } from '../pardonlin/plan';
import { playAt } from '../sound';
import { heightAt } from '../terrain/terrain';
import type { Area, AreaDeps } from '../dirtCountry/types';
import type { Box, World } from '../types';
import type { MeetCast, MeetSpot, StreetMeet } from './types';

/** Colliders of vignette props wider than this (m) get a box; smaller props are decoration only. */
const COLLIDER_MIN_WIDTH = 0.8;
/** Gap taken off each side of a collider, so two colliders never share a face. */
const COLLIDER_INSET = 0.05;
/** Murmur and rev reach: spectators are only heard within this many metres of the centre. */
const HEAR_DIST = 70;
const MURMUR_EVERY = 2.5;

/** Generic cheers for a meet whose cast has none of its own (no flagger named). */
const CHEERS = [
  'Go on, go on, go on!',
  'That was not a corner. That was a suggestion.',
  'Is it a race? I thought it was a bring-a-ladder.',
  'Wave the flag! Wave it at somebody!',
];

/** A meet's area: update and blips as any Area, plus setRacing (a crowd that stands only while a race is on). */
export type MeetArea = Area & { setRacing(on: boolean): void };

/** A local point (dx, dz) of something at (ax, az) turned by yaw (world = (x + dx cos + dz sin, z - dx sin + dz cos)). */
function local(ax: number, az: number, yaw: number, dx: number, dz: number): [number, number] {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  return [ax + dx * c + dz * s, az - dx * s + dz * c];
}

/** The collider over a prefab placed at (x, z) facing yaw, or null when it is narrower than COLLIDER_MIN_WIDTH. */
function footprintBox(id: string, scale: number, x: number, z: number, yaw: number): Box | null {
  const b = new THREE.Box3().setFromObject(buildPrefab(id, { scale }));
  if (Math.max(b.max.x - b.min.x, b.max.z - b.min.z) <= COLLIDER_MIN_WIDTH) return null;
  const corners = [
    [b.min.x, b.min.z], [b.max.x, b.min.z], [b.min.x, b.max.z], [b.max.x, b.max.z],
  ].map(([lx, lz]) => local(x, z, yaw, lx, lz));
  const xs = corners.map((c) => c[0]), zs = corners.map((c) => c[1]);
  return {
    minX: Math.min(...xs) + COLLIDER_INSET,
    maxX: Math.max(...xs) - COLLIDER_INSET,
    minZ: Math.min(...zs) + COLLIDER_INSET,
    maxZ: Math.max(...zs) - COLLIDER_INSET,
    h: heightAt(x, z) + b.max.y,
  };
}

/** The prefab of a kerb table (R2-FX06): a plain table, 1.2 x 0.8 m, standing at the Commissaire's post. */
const KERB_TABLE_PREFAB = 'table';
/** The kerb table's small board: where it stands (local to the table, dx along its width, dz toward its front) and its text. */
const KERB_BOARD = { dx: -2.2, dz: 0, text: 'LA BOUCLE\nCourse autorisee.\nAsk at the table.' };

/** A spectator's gnome: a cheer and a look-around, from the crowd's looks. */
function spectator(meet: StreetMeet, cast: MeetCast, i: number, spot: MeetSpot): AmbientGnomeDef {
  const looks = cast.crowdLooks;
  return {
    id: `${meet.id}-spectator-${i}`,
    name: 'Spectator',
    x: spot.x,
    z: spot.z,
    yaw: spot.yaw,
    look: looks[i % looks.length],
    bubble: (cast.cheers ?? CHEERS)[i % (cast.cheers ?? CHEERS).length],
    idle: 'look-around',
  };
}

const personDef = (p: { id: string; name: string; look: Partial<AmbientGnomeDef['look']>; bubble: string; idle?: AmbientGnomeDef['idle'] }, spot: MeetSpot): AmbientGnomeDef =>
  ({ id: p.id, name: p.name, x: spot.x, z: spot.z, yaw: spot.yaw, look: p.look, bubble: p.bubble, idle: p.idle });

/** Lift (m) of the tarmac pad and of the sand drifts over the terrain; the draw layers do the real work at range. */
const PAD_LIFT = 0.04;
const DRIFT_LIFT = 0.06;

/** A terrain-following flat mesh from local (lx, lz) vertices around (cx, cz) turned by yaw, as an indexed triangle list. */
function flatMesh(positions: [number, number][], index: number[], cx: number, cz: number, yaw: number, lift: number, material: THREE.Material, name: string): THREE.Mesh {
  const v = new Float32Array(positions.length * 3);
  positions.forEach(([lx, lz], k) => {
    const [x, z] = local(cx, cz, yaw, lx, lz);
    v[k * 3] = x;
    v[k * 3 + 1] = heightAt(x, z) + lift;
    v[k * 3 + 2] = z;
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(v, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, material);
  m.name = name;
  m.receiveShadow = true;
  return m;
}

/** The tarmac pull-in (a subdivided quad that follows the terrain) with sand drifts along its edges. */
function buildPad(meet: StreetMeet, pad: NonNullable<StreetMeet['pad']>): THREE.Group {
  const group = new THREE.Group();
  group.name = `meet-pad-${meet.id}`;
  const nx = Math.max(2, Math.round(pad.hw)), nz = Math.max(2, Math.round(pad.hd));
  const pos: [number, number][] = [];
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) pos.push([-pad.hw + (i / nx) * pad.hw * 2, -pad.hd + (j / nz) * pad.hd * 2]);
  const idx: number[] = [];
  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++) {
      const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  const tarmac = flatLayer(new THREE.MeshStandardMaterial({ color: 0x3b3d42, roughness: 0.93, side: THREE.DoubleSide }), LAYER.road);
  group.add(flatMesh(pos, idx, pad.x, pad.z, pad.yaw, PAD_LIFT, tarmac, 'pad-tarmac'));

  // Sand drifts: irregular blobs along the pad's edges (a fixed pattern, so it is the same every run).
  const sand = flatLayer(new THREE.MeshStandardMaterial({ color: 0xd9c690, roughness: 1, side: THREE.DoubleSide }), LAYER.edge);
  const drifts: [number, number, number][] = [
    [-pad.hw + 1.5, -pad.hd + 2, 2.6], [-pad.hw + 3, pad.hd - 2.5, 2.2], [pad.hw - 2, -pad.hd + 1.5, 2.8],
    [pad.hw - 1.5, pad.hd - 3, 2.4], [0.5, -pad.hd + 0.8, 2.0], [-2, pad.hd - 0.8, 1.8],
  ];
  drifts.forEach(([lx, lz, r], k) => {
    const sides = 10;
    const p: [number, number][] = [[lx, lz]];
    for (let s = 0; s < sides; s++) {
      const a = (s / sides) * Math.PI * 2;
      const rr = r * (0.65 + 0.35 * Math.abs(Math.sin(a * 1.5 + k * 1.7)));
      p.push([lx + Math.cos(a) * rr * 1.4, lz + Math.sin(a) * rr * 0.8]);
    }
    const ix: number[] = [];
    for (let s = 0; s < sides; s++) ix.push(0, 1 + s, 1 + ((s + 1) % sides));
    group.add(flatMesh(p, ix, pad.x, pad.z, pad.yaw, DRIFT_LIFT, sand, `pad-drift-${k}`));
  });
  return group;
}

export function buildMeet(scene: THREE.Scene, world: World, meet: StreetMeet, cast: MeetCast, deps: AreaDeps): MeetArea {
  void deps;
  const boxes = world.boxes;
  const centre = meet.centre;
  const racingOnly = meet.crowdOnlyWhenRacing === true;
  // A racing-only meet (Pardonlin's Opera forecourt) shows its signs, vignettes, cones and crowd only while a race is
  // offered, so they live under one group that setRacing shows and hides. Other meets add straight to the scene.
  const propRoot: THREE.Object3D = racingOnly ? new THREE.Group() : scene;
  if (racingOnly) {
    propRoot.name = `meet-racing-${meet.id}`;
    propRoot.visible = false;
    scene.add(propRoot);
  }

  // ---- Static props: vignettes, dressing, night lamps (one merged batch; colliders for the wide vignette props) -----------
  const placed: StaticPrefabPlacement[] = [];
  const place = (id: string, x: number, z: number, yaw: number, scale = 1): boolean => {
    if (!getPrefab(id)) {
      console.warn(`[streetRace] meet ${meet.id}: unknown prefab "${id}"`);
      return false;
    }
    placed.push({ id, x, y: heightAt(x, z), z, yaw, scale });
    return true;
  };

  cast.vignettes.forEach((v, vi) => {
    const anchor = meet.vignettes[vi];
    if (!anchor) return;
    for (const p of v.props) {
      const [x, z] = local(anchor.x, anchor.z, anchor.yaw, p.dx, p.dz);
      const yaw = anchor.yaw + (p.yaw ?? 0);
      const scale = p.scale ?? 1;
      if (!place(p.id, x, z, yaw, scale)) continue;
      // Props that come and go with a race must not leave an invisible wall behind.
      const box = racingOnly ? null : footprintBox(p.id, scale, x, z, yaw);
      if (box) boxes.push(box);
    }
  });

  // Dressing: cones along the flagger's kerb line (lateral to its facing), a tyre stack beside the bookie.
  for (const dx of [-4.5, -1.5, 1.5, 4.5]) {
    const [x, z] = local(meet.flagger.x, meet.flagger.z, meet.flagger.yaw, dx, 0.6);
    place('site-cone', x, z, meet.flagger.yaw);
  }
  {
    const [x, z] = local(meet.bookie.x, meet.bookie.z, meet.bookie.yaw, 2.2, 0);
    place('tyre-pile', x, z, meet.bookie.yaw);
  }
  if (meet.night) {
    const { x, z, hw, hd } = meet.area;
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
      place('street-lamp', x + sx * (hw - 1.5), z + sz * (hd - 1.5), 0);
    }
  }
  if (meet.pad) scene.add(buildPad(meet, meet.pad));
  propRoot.add(buildStaticCells(placed, { lights: false, name: `meet-${meet.id}` }));

  // The kerb table: stands at every hour (decoration only, no collider): a folding table and one small board.
  if (meet.kerbTable && getPrefab(KERB_TABLE_PREFAB)) {
    const k = meet.kerbTable;
    const kerb = new THREE.Group();
    kerb.name = `meet-kerb-${meet.id}`;
    kerb.add(buildStaticCells(
      [{ id: KERB_TABLE_PREFAB, x: k.x, y: heightAt(k.x, k.z), z: k.z, yaw: k.yaw, scale: 1 }],
      { lights: false, name: `meet-kerb-table-${meet.id}` },
    ));
    const [bx, bz] = local(k.x, k.z, k.yaw, KERB_BOARD.dx, KERB_BOARD.dz);
    kerb.add(buildSignText([{ kind: 'menu', text: KERB_BOARD.text, x: bx, z: bz, yaw: k.yaw }]));
    scene.add(kerb);
  }

  // Signs: one per sign spot, text from the cast (a sub line under the headline), facing the anchor's yaw.
  const signs: PlanSign[] = [];
  cast.signs.forEach((s, i) => {
    const spot = meet.signs[i];
    if (!spot) return;
    signs.push({ kind: 'poster', text: s.sub ? `${s.text}\n${s.sub}` : s.text, x: spot.x, z: spot.z, yaw: spot.yaw });
  });
  if (signs.length) propRoot.add(buildSignText(signs));

  // ---- People: organiser and bookie (always), flagger, residents (always, or only while racing), crowd (a night group
  // after dark for night meets) ----------------------------------------------------------------------------------------
  const staff: AmbientGnomeDef[] = [personDef(cast.organiser, meet.organiser), personDef(cast.bookie, meet.bookie)];
  const standing: AmbientGnomeDef[] = [
    personDef(cast.flagger, meet.flagger),
    ...meet.residents.flatMap((spot, i) => {
      const r = cast.residents[i];
      return r ? [personDef(r, spot)] : [];
    }),
  ];
  const crowd = meet.crowd.map((spot, i) => spectator(meet, cast, i, spot));
  const dayCrowd = racingOnly ? [] : meet.night ? crowd.slice(0, Math.ceil(crowd.length / 3)) : crowd;
  const nightCrowd = meet.night && !racingOnly ? crowd.slice(dayCrowd.length) : [];
  const always = createAmbientGnomes(scene, racingOnly ? staff : [...staff, ...standing, ...dayCrowd]);
  // The after-dark crowd is built the first time it is needed, so by day it is not in the scene at all (the ambient
  // gnome API has no hide), then updated from then on.
  let night: { update(dt: number, px: number, pz: number): void } | null = null;
  // A racing-only crowd (Pardonlin's forecourt) is built the first time a race is offered. The ambient gnome API has no
  // hide or dispose, so the objects it adds to the scene are kept, and shown or hidden with the race.
  let racingCrowd: { update(dt: number, px: number, pz: number): void } | null = null;
  let racingObjects: THREE.Object3D[] = [];
  let racing = false;

  // ---- Sound -------------------------------------------------------------------------------------------------------------
  let murmurT = 0;

  return {
    setRacing(on) {
      if (on === racing) return;
      racing = on;
      if (!racingOnly) return;
      if (on && !racingCrowd) {
        const before = new Set(scene.children);
        racingCrowd = createAmbientGnomes(scene, [...standing, ...crowd]);
        racingObjects = scene.children.filter((c) => !before.has(c));
      }
      propRoot.visible = on;
      // Speech bubbles show themselves from the crowd's own update, so only hide them here.
      for (const o of racingObjects) if (!on || !(o as THREE.Sprite).isSprite) o.visible = on;
    },
    update(dt, px, pz, nightLevel) {
      always.update(dt, px, pz);
      if (racingOnly && racing && racingCrowd) racingCrowd.update(dt, px, pz);
      if (nightCrowd.length && nightLevel > 0.5) {
        if (!night) night = createAmbientGnomes(scene, nightCrowd);
        night.update(dt, px, pz);
      }
      const dist = Math.hypot(px - centre.x, pz - centre.z);
      murmurT -= dt;
      if (dist < HEAR_DIST && murmurT <= 0) {
        murmurT = MURMUR_EVERY;
        playAt('crowd-murmur', centre, { maxDist: HEAR_DIST, gain: meet.night ? 1.1 : 0.6 });
      }
    },
    blips: () => [{ x: centre.x, z: centre.z, color: '#ff3d7f', kind: 'speedway', label: meet.name }],
  };
}
