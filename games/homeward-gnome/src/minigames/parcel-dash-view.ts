// Parcel Dash view: four carriers walk their loads across the wet lawn with the game's own walk layer, hod and
// cargo prefabs. Every screen runs it; the state is the host's live state or the latest snapshot (see party README).
import * as THREE from 'three';
import { createGnomeModel, buildGear, type GnomeLook } from '@lawn/gnome';
import { buildPrefab } from '@lawn/prefabs';
import { LAYER, flatLayer } from '@lawn/depth';
import type { MinigameView, ViewCtx, PadState } from '@lawn/party';
import { CARRIER_LOOK, FALL_T, HIP_H, ITEMS, STUMBLE_T, WALK_SPEED } from '../config';
import { MODE_CODE, GROUND_NAMES, type GroundName } from '../types';
import { createCarryWalk, type CarryWalk } from '../walk/layer';
import type { WalkSignals } from '../walk/signals';
import { applyCarryPose } from '../view/carrier';
import { courseHeight, courseSlope, courseSurface, LANE_X, POSTS_Z } from './course';
import type { DashInput, DashSeat, DashState } from './parcel-dash';

const SMOOTH_HZ = 15;
const STACK_FIT = 0.3;         // metres, the largest side of one cargo copy (as view/cargo.ts)
const WATER_TOP = 0.14;        // water plane above the band's ground (depth 0.12 + a lift)
const WATER_Z = -15.5;         // centre of the water band, z -14..-17
const LANE_EDGE_X = 6.8;       // waypost posts beside the lanes
const BURNET_LOOK: GnomeLook = { ...CARRIER_LOOK, hat: 0xb0533a, shirt: 0x5a4a6a };

const COLOUR: Partial<Record<GroundName, number>> = {
  grass: 0x6f9a4a, longgrass: 0x5d8a3c, mud: 0x4e3a28, shallow: 0x4f7f86,
};

/** A stack of up to three copies of one prefab, scaled to fit and standing on y = 0 (as view/cargo.ts). */
function stackOn(parent: THREE.Object3D, id: string, count: number, tint?: number): void {
  const unit = buildPrefab(id, tint === undefined ? {} : { tint });
  const box = new THREE.Box3().setFromObject(unit);
  const size = box.getSize(new THREE.Vector3());
  const k = STACK_FIT / Math.max(size.x, size.y, size.z, 0.001);
  const h = size.y * k;
  const lift = -box.min.y * k;
  for (let i = 0; i < count; i++) {
    const c = i === 0 ? unit : unit.clone(true);
    c.scale.setScalar(k);
    c.position.set(i % 2 ? 0.012 : -0.012, lift + i * h * 0.9, 0);
    c.rotation.y = i * 0.4;
    parent.add(c);
  }
}

/** Ground height under a point, relative to the feet at (x, y, z). */
function rel(x: number, z: number, y: number): number {
  return courseHeight(x, z) - y;
}

export function createParcelView(ctx: ViewCtx): MinigameView<DashState, DashInput> {
  const scene = ctx.scene;
  const camera = ctx.camera;

  // Scene: sky colour, sun and sky light.
  scene.background = new THREE.Color(0xa9cbe8);
  scene.add(new THREE.HemisphereLight(0xdfeeff, 0x4a5a3a, 1.1));
  const sun = new THREE.DirectionalLight(0xfff3d6, 2.0);
  sun.position.set(-8, 14, 10);
  sun.castShadow = true;
  sun.target.position.set(0, 0, -20);
  scene.add(sun, sun.target);
  sun.shadow.camera.left = -12;
  sun.shadow.camera.right = 12;
  sun.shadow.camera.top = 30;
  sun.shadow.camera.bottom = -50;
  sun.shadow.camera.far = 60;
  sun.shadow.camera.updateProjectionMatrix();

  // Ground: 16 x 50 m over the course, vertex colours by surface type.
  const ground = new THREE.PlaneGeometry(16, 50, 32, 100);
  ground.rotateX(-Math.PI / 2);
  ground.translate(0, 0, -21);
  const gpos = ground.attributes.position;
  const gcol = new Float32Array(gpos.count * 3);
  const tmp = new THREE.Color();
  for (let i = 0; i < gpos.count; i++) {
    const x = gpos.getX(i);
    const z = gpos.getZ(i);
    gpos.setY(i, courseHeight(x, z));
    const name = GROUND_NAMES[courseSurface(x, z).type];
    tmp.setHex(COLOUR[name] ?? 0x6f9a4a);
    gcol.set([tmp.r, tmp.g, tmp.b], i * 3);
  }
  ground.setAttribute('color', new THREE.BufferAttribute(gcol, 3));
  ground.computeVertexNormals();
  const groundMesh = new THREE.Mesh(
    ground,
    flatLayer(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }), LAYER.ground),
  );
  groundMesh.receiveShadow = true;
  scene.add(groundMesh);

  // The puddle: a transparent water plane over the shallow band, following the ground.
  const water = new THREE.PlaneGeometry(16, 3, 16, 6);
  water.rotateX(-Math.PI / 2);
  water.translate(0, 0, WATER_Z);
  const wpos = water.attributes.position;
  for (let i = 0; i < wpos.count; i++) wpos.setY(i, courseHeight(wpos.getX(i), wpos.getZ(i)) + WATER_TOP);
  const waterMesh = new THREE.Mesh(
    water,
    flatLayer(new THREE.MeshStandardMaterial({ color: 0x4f7f86, transparent: true, opacity: 0.8, roughness: 0.3 }), LAYER.area),
  );
  scene.add(waterMesh);

  // Waypost prefabs beside the lanes at each POSTS_Z, plus the Burnet pothouse at the finish.
  const post = buildPrefab('waypost', { mode: 'keep-going' });
  for (const z of POSTS_Z) {
    for (const x of [-LANE_EDGE_X, LANE_EDGE_X]) {
      const p = post.clone(true);
      p.position.set(x, courseHeight(x, z), z);
      scene.add(p);
    }
  }
  const house = buildPrefab('pothouse-post', {});
  house.scale.setScalar(1.5);
  house.position.set(0, courseHeight(0, -43), -43);
  scene.add(house);

  // Burnet: a plain gnome at the finish, facing the carriers.
  const burnet = createGnomeModel(BURNET_LOOK);
  burnet.object.position.set(2.2, courseHeight(2.2, -41.5), -41.5);
  burnet.object.rotation.y = 0;
  scene.add(burnet.object);
  burnet.update({
    position: new THREE.Vector3(2.2, courseHeight(2.2, -41.5), -41.5),
    velocity: new THREE.Vector3(), facing: 0, grounded: true, jumpsUsed: 0, sitting: false,
  }, 0);

  // Per seat: the gnome, its hod with cargo, its carry walk, a seat-colour ring and the smoothed motion.
  interface Rider {
    model: ReturnType<typeof createGnomeModel>;
    walk: CarryWalk;
    ring: THREE.Mesh;
    x: number; z: number; f: number;
    px: number; pz: number;
  }
  const riders: Rider[] = [];
  for (let i = 0; i < ctx.seats.length; i++) {
    const seat = ctx.seats[i];
    const model = createGnomeModel(seat.look, { overrideEquipment: ['back'] });
    scene.add(model.object);
    const hod = buildGear('back', 'carrier-hod');
    model.rig.add(hod);
    // The fixed stack: seed sacks low, two ropes on the left hook, a letter high (course.ts dashHod).
    const pivot = (name: string): THREE.Object3D => hod.getObjectByName(name) ?? hod;
    stackOn(pivot('slot-low'), 'soil-sack', 2, ITEMS.seedSack.tint);
    stackOn(pivot('hook-l'), 'rope-coil', 2);
    stackOn(pivot('slot-high'), 'sealed-letter', 1);
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.42, 0.55, 28),
      flatLayer(new THREE.MeshBasicMaterial({ color: seat.color, transparent: true, opacity: 0.9 }), LAYER.marker),
    );
    ring.rotation.x = -Math.PI / 2;
    scene.add(ring);
    const x = LANE_X[i] ?? 0;
    riders.push({ model, walk: createCarryWalk(), ring, x, z: 0, f: Math.PI, px: x, pz: 0 });
  }

  // Motion from the state, smoothed for the view.
  const sigBase = (): WalkSignals => ({
    speed: 0, fwd: 0, yawRate: 0, load: 0.55, loadHigh: 0.6, front: 0, handsFree: 1,
    tilt: [0, 0], stumble: 0, groundL: [0, 0, 0], groundR: [0, 0, 0], slope: [0, 0],
    terrain: 0, depth: 0, bump: 0, slip: 0, sink: 0, brace: 0, hurry: 0,
    climb: 0, climbPhase: 0, wind: [0, 0], stamina: 1, mode: 0, modeT: 0, fallDir: [0, 0],
    stepUp: 0, pos: [0, 0, 0], vel: [0, 0], facing: 0, bridgeRoll: 0,
  });

  let camZ = 0;
  let initialised = false;

  return {
    render(s: Readonly<DashState>, dt: number) {
      const step = Math.max(dt, 1e-4);
      const a = 1 - Math.exp(-step * SMOOTH_HZ);
      let leadZ = 0;
      for (let i = 0; i < riders.length; i++) {
        const r = riders[i];
        const seat: DashSeat | undefined = s.seats[i];
        if (!seat) continue;
        if (!initialised) { r.x = seat.x; r.z = seat.z; r.f = seat.f; r.px = seat.x; r.pz = seat.z; }
        const px = r.x;
        const pz = r.z;
        r.x += (seat.x - r.x) * a;
        r.z += (seat.z - r.z) * a;
        let df = seat.f - r.f;
        df = Math.atan2(Math.sin(df), Math.cos(df));
        r.f += df * a;

        const vx = (r.x - px) / step;
        const vz = (r.z - pz) / step;
        const fx = Math.sin(r.f);
        const fz = Math.cos(r.f);
        const lx = Math.cos(r.f);
        const lz = -Math.sin(r.f);
        const y = courseHeight(r.x, r.z);
        const sig = sigBase();
        sig.speed = Math.hypot(vx, vz);
        sig.fwd = Math.max(-1, Math.min(1, (vx * fx + vz * fz) / WALK_SPEED));
        sig.yawRate = df / step;
        sig.stumble = seat.mode === 1 ? Math.min(1, seat.mt / STUMBLE_T) : 0;
        sig.groundL = [-0.3, 0, 0.3].map((al) => rel(r.x + fx * al + lx * 0.1, r.z + fz * al + lz * 0.1, y));
        sig.groundR = [-0.3, 0, 0.3].map((al) => rel(r.x + fx * al - lx * 0.1, r.z + fz * al - lz * 0.1, y));
        const slope = courseSlope(r.x, r.z, r.f);
        sig.slope = [slope[0], slope[1]];
        sig.terrain = courseSurface(r.x, r.z).type;
        sig.tilt = [seat.p, seat.q];
        sig.mode = seat.mode === 1 ? MODE_CODE.stumble : seat.mode === 2 ? (seat.mt < FALL_T ? MODE_CODE.fall : MODE_CODE.getup) : MODE_CODE.walk;
        sig.modeT = seat.mt;
        sig.fallDir = [1, 0];
        sig.pos = [r.x, y, r.z];
        sig.vel = [vx, vz];
        sig.facing = r.f;

        const pose = r.walk.layer.update(step, sig);
        r.model.update({
          position: new THREE.Vector3(r.x, y, r.z),
          velocity: new THREE.Vector3(),
          facing: r.f, grounded: true, jumpsUsed: 0, sitting: false,
        }, step);
        applyCarryPose(r.model, pose);
        r.model.object.position.set(r.x, y, r.z);
        r.ring.position.set(r.x, y + 0.02, r.z);
        if (seat.mode !== 3 && seat.z < leadZ) leadZ = seat.z;
      }
      // The camera trails the leading carrier from behind the start. A portrait screen widens the field of view
      // so all four lanes fit, and pulls back a little.
      if (!initialised) camZ = leadZ;
      camZ += (leadZ - camZ) * a;
      const portrait = camera.aspect < 1;
      const fov = portrait ? Math.min(80, (2 * Math.atan(Math.tan(Math.PI / 6) / camera.aspect) * 180) / Math.PI) : 50;
      if (Math.abs(camera.fov - fov) > 0.01) {
        camera.fov = fov;
        camera.updateProjectionMatrix();
      }
      camera.position.set(0, HIP_H + 5.7, camZ + (portrait ? 16 : 12));
      camera.lookAt(0, 0.6, camZ - 6);
      initialised = true;
    },
    input(pad: Readonly<PadState>): DashInput {
      return { x: pad.x, y: pad.y };
    },
  };
}
