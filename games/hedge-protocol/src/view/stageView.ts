// Night-time garden set: turns a World's tile grid into three.js meshes (ground and floors, walls, hedges,
// crates, pots, benches, water, doors, pickups, the exit marker and a few garden lamps).
// The sim is never touched here: update() only reads the World (doors, pickups, the boss flag).
import * as THREE from 'three';
import { buildPrefab, buildPrefabInstances, createDrop } from '@lawn/prefabs';
import { LAYER, flatLayer } from '@lawn/depth';
import type { Cell, Pickup, Theme, World } from '../types';
import { FLOOR_FOR_THEME } from '../sim/grid';

export interface StageView {
  group: THREE.Group;
  /** Opens doors, hides taken pickups, pulses the exit. */
  update(world: World, dt: number): void;
  dispose(): void;
}

/** Anything this module created that must be disposed (prefab meshes are never disposed). */
interface Owned { dispose(): void }

interface DoorState { cell: Cell; root: THREE.Group; t: number; opening: boolean }
interface DropState { index: number; object: THREE.Object3D; update(dt: number): void }

const DOOR_OPEN_TIME = 0.5;
const DOOR_HEIGHT = 2;
const WATER_Y = -0.15;
const MUD_TOP = -0.01;
const MUD_BOTTOM = -0.2;
const HEDGE_HEIGHT = 1.3;

const GRASS = 0x2f5a2c;
const PAVING = 0x8a8a84;
const CONCRETE = 0x7d7f80;

const PICKUP_KIT: Record<Pickup['kind'], { prefab: string; glow?: 'gold'; color: number }> = {
  key: { prefab: 'hp-keycard', glow: 'gold', color: 0xf2c230 },
  pebbles: { prefab: 'hp-pebble-pouch', color: 0x9a9a8f },
  ration: { prefab: 'hp-glaze-ration', color: 0x8fd16f },
};

/** Deterministic 0..1 value per cell, so the colour variation is the same every build. */
function hash(c: number, r: number): number {
  const s = Math.sin(c * 127.1 + r * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

/** A base colour lightened or darkened by up to `amount`, chosen by t in 0..1. */
function shade(base: number, t: number, amount: number): THREE.Color {
  return new THREE.Color(base).multiplyScalar(1 + (t - 0.5) * 2 * amount);
}

function at(x: number, y: number, z: number, sx = 1, sy = 1, sz = 1): THREE.Matrix4 {
  return new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z), new THREE.Quaternion(), new THREE.Vector3(sx, sy, sz),
  );
}

/** One flat quad per cell, lying on y = 0, with a vertex colour per cell. */
function quadGeometry(cells: Cell[], colorOf: (c: number, r: number) => THREE.Color): THREE.BufferGeometry {
  const pos: number[] = [], col: number[] = [], idx: number[] = [];
  cells.forEach(([c, r], i) => {
    pos.push(c, 0, r, c + 1, 0, r, c + 1, 0, r + 1, c, 0, r + 1);
    const k = colorOf(c, r);
    for (let v = 0; v < 4; v++) col.push(k.r, k.g, k.b);
    const b = i * 4;
    idx.push(b, b + 2, b + 1, b, b + 3, b + 2);
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

export function buildStage(scene: THREE.Scene, world: World): StageView {
  const group = new THREE.Group();
  group.name = 'hedge-protocol:stage';
  const owned: Owned[] = [];
  const own = <T extends Owned>(o: T): T => { owned.push(o); return o; };
  const std = (p: THREE.MeshStandardMaterialParameters) => own(new THREE.MeshStandardMaterial(p));
  const boxGeo = (w: number, h: number, d: number) => own(new THREE.BoxGeometry(w, h, d));

  const { cols, rows, tiles, stage } = world;
  const theme: Theme = stage.theme;
  const cellsWhere = (pred: (ch: string) => boolean): Cell[] => {
    const out: Cell[] = [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) if (pred(tiles[r][c])) out.push([c, r]);
    return out;
  };
  const isWater = (c: number, r: number) => c >= 0 && r >= 0 && c < cols && r < rows && tiles[r][c] === '~';

  /** Instanced copies of one geometry. Returns null when there is nothing to draw. */
  const instanced = (geo: THREE.BufferGeometry, mat: THREE.Material, matrices: THREE.Matrix4[], shadows: boolean) => {
    if (!matrices.length) return null;
    const mesh = own(new THREE.InstancedMesh(geo, mat, matrices.length));
    matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
    mesh.instanceMatrix.needsUpdate = true;
    mesh.castShadow = shadows;
    mesh.receiveShadow = shadows;
    group.add(mesh);
    return mesh;
  };

  // ---- Ground: grass on every cell that is not water (the water cells are cut out so the water shows).
  const groundGeo = own(quadGeometry(cellsWhere((ch) => ch !== '~'), (c, r) => shade(GRASS, hash(c, r), 0.12)));
  const ground = new THREE.Mesh(groundGeo, flatLayer(std({ vertexColors: true, roughness: 0.95 }), LAYER.ground));
  ground.receiveShadow = true;
  group.add(ground);

  // ---- Floors on top of the ground: paving and concrete, one layer up from the ground.
  const addFloor = (cells: Cell[], base: number) => {
    if (!cells.length) return;
    const geo = own(quadGeometry(cells, (c, r) => shade(base, hash(c, r), 0.1)));
    const mesh = new THREE.Mesh(geo, flatLayer(std({ vertexColors: true, roughness: 0.9 }), LAYER.area));
    mesh.receiveShadow = true;
    group.add(mesh);
  };
  // An upturned pot ('u') on a paved or concrete theme sits on that theme's floor too.
  const themeFloor = FLOOR_FOR_THEME[theme];
  const onFloor = (ch: string, floor: string) => ch === floor || (ch === 'u' && themeFloor === floor);
  addFloor(cellsWhere((ch) => onFloor(ch, ',')), PAVING);
  addFloor(cellsWhere((ch) => onFloor(ch, '_')), CONCRETE);

  // ---- Water: a dark plane below ground level, with mud banks where it meets land.
  const waterCells = cellsWhere((ch) => ch === '~');
  if (waterCells.length) {
    const planeGeo = own(new THREE.PlaneGeometry(1, 1));
    planeGeo.rotateX(-Math.PI / 2);
    const waterMat = flatLayer(std({ color: 0x1d3b5c, emissive: 0x0a1f33, roughness: 0.3, metalness: 0.1 }), LAYER.decal);
    instanced(planeGeo, waterMat, waterCells.map(([c, r]) => at(c + 0.5, WATER_Y, r + 0.5)), false);

    const mudX: THREE.Matrix4[] = [], mudZ: THREE.Matrix4[] = [];
    const mudY = (MUD_TOP + MUD_BOTTOM) / 2, mudH = MUD_TOP - MUD_BOTTOM;
    for (const [c, r] of waterCells) {
      if (!isWater(c + 1, r)) mudX.push(at(c + 1 - 0.03, mudY, r + 0.5, 1, mudH, 1));
      if (!isWater(c - 1, r)) mudX.push(at(c + 0.03, mudY, r + 0.5, 1, mudH, 1));
      if (!isWater(c, r + 1)) mudZ.push(at(c + 0.5, mudY, r + 1 - 0.03, 1, mudH, 1));
      if (!isWater(c, r - 1)) mudZ.push(at(c + 0.5, mudY, r + 0.03, 1, mudH, 1));
    }
    const mudMat = std({ color: 0x3b2c1e, roughness: 1 });
    instanced(own(new THREE.BoxGeometry(0.06, 1, 0.998)), mudMat, mudX, true);
    instanced(own(new THREE.BoxGeometry(0.998, 1, 0.06)), mudMat, mudZ, true);
  }

  // ---- Walls: per theme.
  const wallCells = cellsWhere((ch) => ch === '#');
  if (theme === 'shed') {
    const wood = std({ color: 0x3f2e1f, roughness: 0.9 });
    instanced(boxGeo(0.998, 2.0, 0.998), wood, wallCells.map(([c, r]) => at(c + 0.5, 1.0, r + 0.5)), true);
  } else if (theme === 'greenhouse') {
    const frame = std({ color: 0x3a3f36, roughness: 0.7 });
    instanced(boxGeo(0.998, 0.5, 0.998), frame, wallCells.map(([c, r]) => at(c + 0.5, 0.25, r + 0.5)), true);
    const glass = own(new THREE.MeshStandardMaterial({
      color: 0xbfe8d6, transparent: true, opacity: 0.25, depthWrite: false, roughness: 0.2,
    }));
    // Glass starts 2 cm above the frame so the two boxes do not share a face.
    instanced(boxGeo(0.99, 1.48, 0.99), glass, wallCells.map(([c, r]) => at(c + 0.5, 1.26, r + 0.5)), false);
  } else {
    const brick = std({ color: 0x8c3b2a, roughness: 0.9 });
    instanced(boxGeo(0.998, 1.6, 0.998), brick, wallCells.map(([c, r]) => at(c + 0.5, 0.8, r + 0.5)), true);
  }

  // ---- Hedges: the hedgerow prefab scaled to one cell, or a plain dark box when it cannot be built.
  const hedgeCells = cellsWhere((ch) => ch === 'h');
  if (hedgeCells.length) {
    let built = false;
    try {
      const size = new THREE.Box3().setFromObject(buildPrefab('hedgerow')).getSize(new THREE.Vector3());
      const sx = size.x || 1, sy = size.y || 1, sz = size.z || 1;
      const ms = hedgeCells.map(([c, r]) => at(c + 0.5, 0, r + 0.5, 1 / sx, HEDGE_HEIGHT / sy, 1 / sz));
      const hedges = buildPrefabInstances('hedgerow', ms);
      hedges.traverse((o) => { if (o instanceof THREE.Mesh) o.castShadow = true; });
      group.add(hedges);
      built = true;
    } catch {
      built = false;
    }
    if (!built) {
      const body = std({ color: 0x1f4a24, roughness: 0.9 });
      const top = std({ color: 0x2f6b34, roughness: 0.9 });
      instanced(boxGeo(0.998, HEDGE_HEIGHT, 0.998), body, hedgeCells.map(([c, r]) => at(c + 0.5, HEDGE_HEIGHT / 2, r + 0.5)), true);
      // The top sits 3 cm proud of the body top, not flush with it.
      instanced(boxGeo(0.99, 0.04, 0.99), top, hedgeCells.map(([c, r]) => at(c + 0.5, HEDGE_HEIGHT + 0.01, r + 0.5)), true);
    }
  }

  // ---- Tall grass 'g': 5 to 7 thin blades per cell, leaning a little. The ground under them is the normal grass.
  const bladeGeo = own(new THREE.ConeGeometry(0.06, 1, 4));
  bladeGeo.translate(0, 0.5, 0); // base on the ground, tip at height 1 (scaled per blade below)
  const bladeMat = std({ color: 0x4f7f36, roughness: 0.9 });
  const bladeMatrices: THREE.Matrix4[] = [];
  const bladeEuler = new THREE.Euler();
  const bladeQuat = new THREE.Quaternion();
  const bladePos = new THREE.Vector3();
  const bladeScale = new THREE.Vector3();
  for (const [c, r] of cellsWhere((ch) => ch === 'g')) {
    const count = 5 + Math.floor(hash(c, r) * 3);
    for (let k = 0; k < count; k++) {
      const jx = hash(c * 3 + k, r + 11);
      const jz = hash(c + 7, r * 3 + k);
      const h = 0.45 + 0.3 * hash(c + k * 5.3, r * 2 + k);
      bladeEuler.set((jz - 0.5) * 0.4, hash(k, c + r) * Math.PI * 2, (jx - 0.5) * 0.4);
      bladeMatrices.push(new THREE.Matrix4().compose(
        bladePos.set(c + 0.12 + 0.76 * jx, 0, r + 0.12 + 0.76 * jz),
        bladeQuat.setFromEuler(bladeEuler),
        bladeScale.set(1, h, 1),
      ));
    }
  }
  const blades = instanced(bladeGeo, bladeMat, bladeMatrices, false);
  if (blades) blades.receiveShadow = true;

  // ---- Upturned flower pots 'u': a hide spot. The pot is flipped rim-down, its rim 1 cm above the floor.
  const potCells = cellsWhere((ch) => ch === 'u');
  if (potCells.length) {
    try {
      const proto = buildPrefab('flower-pot');
      const size = new THREE.Box3().setFromObject(proto).getSize(new THREE.Vector3());
      const s = 0.85 / (Math.max(size.x, size.z) || 1);
      const flip = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI, 0, 0));
      const scale = new THREE.Vector3(s, s, s);
      proto.quaternion.copy(flip);
      proto.scale.copy(scale);
      proto.updateMatrixWorld(true);
      const lift = 0.01 - new THREE.Box3().setFromObject(proto).min.y;
      const pots = buildPrefabInstances('flower-pot', potCells.map(([c, r]) =>
        new THREE.Matrix4().compose(new THREE.Vector3(c + 0.5, lift, r + 0.5), flip, scale)));
      pots.traverse((o) => { if (o instanceof THREE.Mesh) o.castShadow = true; });
      group.add(pots);
    } catch {
      // Fallback: a terracotta pot, wide at the bottom (the rim on the ground), narrow at the top.
      const potGeo = own(new THREE.CylinderGeometry(0.2, 0.3, 0.4, 12));
      instanced(potGeo, std({ color: 0xb4572e, roughness: 0.8 }),
        potCells.map(([c, r]) => at(c + 0.5, 0.21, r + 0.5)), true);
    }
  }

  // ---- Props built from prefabs, scaled so the footprint is `width` across. Falls back to a box.
  const propLayer = (id: string, cells: Cell[], width: number, fallback: { size: [number, number, number]; color: number }) => {
    if (!cells.length) return;
    try {
      const size = new THREE.Box3().setFromObject(buildPrefab(id)).getSize(new THREE.Vector3());
      const span = Math.max(size.x, size.z) || 1;
      const s = width / span;
      const props = buildPrefabInstances(id, cells.map(([c, r]) => at(c + 0.5, 0, r + 0.5, s, s, s)));
      props.traverse((o) => { if (o instanceof THREE.Mesh) o.castShadow = true; });
      group.add(props);
    } catch {
      const [w, h, d] = fallback.size;
      instanced(boxGeo(w, h, d), std({ color: fallback.color, roughness: 0.8 }),
        cells.map(([c, r]) => at(c + 0.5, h / 2, r + 0.5)), true);
    }
  };
  propLayer('crate', cellsWhere((ch) => ch === 'c'), 0.9, { size: [0.8, 0.8, 0.8], color: 0x6b4a2f });
  propLayer('flower-pot', cellsWhere((ch) => ch === 'p'), 0.8, { size: [0.7, 0.9, 0.7], color: 0xb4572e });
  propLayer(theme === 'greenhouse' ? 'workbench' : 'bench', cellsWhere((ch) => ch === 'b'), 0.9,
    { size: [0.9, 0.45, 0.4], color: 0x6b4a2f });

  // ---- Doors: a steel door box with a yellow-and-black band on top. update() slides it into the wall once opened.
  const doorCells = cellsWhere((ch) => ch === 'D');
  const steel = std({ color: 0x6b7075, roughness: 0.5, metalness: 0.6 });
  const yellow = std({ color: 0xf2c230, roughness: 0.6 });
  const black = std({ color: 0x151515, roughness: 0.6 });
  const doorBody = boxGeo(0.96, 1.85, 0.96);
  const doorBand = boxGeo(0.98, 0.15, 0.98);
  // 0.13 tall: the bars' tops stop 1 cm under the band and wall tops (y 2.0), so no top faces share a plane.
  const doorBar = boxGeo(0.1, 0.13, 0.02);
  const doors: DoorState[] = doorCells.map(([c, r]) => {
    const root = new THREE.Group();
    root.position.set(c + 0.5, 0, r + 0.5);
    const body = new THREE.Mesh(doorBody, steel);
    body.position.y = 0.925;
    body.castShadow = true;
    const band = new THREE.Mesh(doorBand, yellow);
    band.position.y = 1.925;
    root.add(body, band);
    for (const x of [-0.3, 0, 0.3]) {
      const bar = new THREE.Mesh(doorBar, black);
      bar.position.set(x, 1.915, 0.495);
      root.add(bar);
    }
    group.add(root);
    return { cell: [c, r] as Cell, root, t: 0, opening: false };
  });

  // ---- Pickups: a prefab drop each, or a small coloured box when the prefab is missing.
  const drops: DropState[] = [];
  world.pickups.forEach((p, index) => {
    const kit = PICKUP_KIT[p.kind];
    let object: THREE.Object3D;
    let update: (dt: number) => void;
    try {
      const drop = createDrop(kit.prefab, { glow: kit.glow });
      object = drop.object;
      update = (dt) => drop.update(dt);
    } catch {
      const mesh = new THREE.Mesh(
        own(new THREE.BoxGeometry(0.22, 0.22, 0.22)),
        std({ color: kit.color, emissive: kit.color, emissiveIntensity: 0.3 }),
      );
      object = mesh;
      update = (dt) => { mesh.rotation.y += dt * 1.5; };
    }
    object.position.set(p.x, 0.25, p.z);
    group.add(object);
    drops.push({ index, object, update });
  });

  // ---- Exit marker: a glowing green ring that pulses. Hidden on boss stages.
  const ringGeo = own(new THREE.RingGeometry(0.22, 0.4, 32));
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = flatLayer(own(new THREE.MeshBasicMaterial({
    color: 0x7dff9a, transparent: true, opacity: 0.85, depthWrite: false,
  })), LAYER.marker);
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.position.set(world.exit.x, 0.02, world.exit.z);
  ring.visible = !stage.boss;
  group.add(ring);

  // ---- Garden lamps: up to four warm point lights on open floor, spread over the grid. No shadows.
  const floorCells = cellsWhere((ch) => ch === '.' || ch === ',' || ch === '_');
  const lampTargets: [number, number][] = [[0.25, 0.3], [0.75, 0.3], [0.25, 0.7], [0.75, 0.7]];
  const lampCells: Cell[] = [];
  for (const [fx, fz] of lampTargets) {
    const tx = fx * cols, tz = fz * rows;
    let best: Cell | null = null;
    let bestD = Infinity;
    for (const cell of floorCells) {
      if (lampCells.some((l) => l[0] === cell[0] && l[1] === cell[1])) continue;
      const d = (cell[0] + 0.5 - tx) ** 2 + (cell[1] + 0.5 - tz) ** 2;
      if (d < bestD) { bestD = d; best = cell; }
    }
    if (best) lampCells.push(best);
  }
  if (lampCells.length) {
    const postGeo = own(new THREE.CylinderGeometry(0.03, 0.03, 1.6, 6));
    const postMat = std({ color: 0x222a22, roughness: 0.6, metalness: 0.4 });
    const bulbGeo = own(new THREE.SphereGeometry(0.12, 10, 8));
    const bulbMat = std({ color: 0xffe2a0, emissive: 0xffc860, emissiveIntensity: 1.5 });
    for (const [c, r] of lampCells) {
      const x = c + 0.5, z = r + 0.5;
      const post = new THREE.Mesh(postGeo, postMat);
      post.position.set(x, 0.8, z);
      const bulb = new THREE.Mesh(bulbGeo, bulbMat);
      bulb.position.set(x, 1.65, z);
      const light = new THREE.PointLight(0xffc27a, 1.4, 5, 2);
      light.position.set(x, 1.6, z);
      light.castShadow = false;
      group.add(post, bulb, light);
    }
  }

  scene.add(group);

  let time = 0;

  return {
    group,
    update(w: World, dt: number) {
      time += dt;

      for (const d of doors) {
        const [c, r] = d.cell;
        if (!d.opening && w.tiles[r][c] !== 'D') d.opening = true;
        if (d.opening && d.t < DOOR_OPEN_TIME) {
          d.t = Math.min(DOOR_OPEN_TIME, d.t + dt);
          const k = d.t / DOOR_OPEN_TIME;
          d.root.position.y = k * DOOR_HEIGHT;
          if (k >= 1) d.root.visible = false;
        }
      }

      for (const d of drops) {
        const taken = w.pickups[d.index]?.taken ?? false;
        d.object.visible = !taken;
        if (!taken) d.update(dt);
      }

      ring.visible = !w.stage.boss;
      if (ring.visible) {
        const pulse = 1 + 0.08 * Math.sin(time * 3);
        ring.scale.setScalar(pulse);
        ringMat.opacity = 0.6 + 0.25 * Math.sin(time * 3);
      }
    },
    dispose() {
      scene.remove(group);
      group.clear();
      for (const o of owned.splice(0)) o.dispose();
    },
  };
}
