// The things that move in a stage: the player's gnome, Neatline troopers, security cameras, their vision cones,
// '?' / '!' marks, stun stars, pebbles in flight and noise rings. Pure view: it reads the World and draws it.
import * as THREE from 'three';
import { buildGear, createGnomeModel, type GnomeLook, type GnomeModel, type PlayerState } from '@lawn/gnome';
import { buildPrefab } from '@lawn/prefabs';
import { LAYER, flatLayer } from '@lawn/depth';
import { GUARD, PLAYER, SECURITY_CAM } from '../config';
import { TROOPER_LOOK } from '../cast';
import { blocksSight, cellAt, tileAt } from '../sim/grid';
import type { Guard, World } from '../types';

export interface ActorsView {
  group: THREE.Group;
  update(world: World, dt: number): void;
  /** Hidden during cutscenes. */
  setVisible(visible: boolean): void;
  dispose(): void;
}

const CONE_SEGMENTS = 16;
const CONE_STEP = 0.25;
const CROUCH_TIME = 0.15;
const MARK_POP_TIME = 0.15;
const CHASE_MARK_TIME = 1.2;
const NOISE_LIFE = 1;
const PEBBLE_HEIGHT = 1.6;
const HEAD_Y = 1.7;

/** Anything with a dispose() that this module created (prefab meshes are not ours to dispose). */
interface Disposable { dispose(): void }

interface ConeEntry {
  mesh: THREE.Mesh;
  geometry: THREE.BufferGeometry;
  material: THREE.MeshBasicMaterial;
  position: THREE.BufferAttribute;
  range: number;
  halfAngle: number;
}

interface MarkEntry {
  question: THREE.Sprite;
  bang: THREE.Sprite;
  prevMode: Guard['mode'];
  bangTime: number;
}

interface TrooperEntry {
  kind: 'guard';
  model: GnomeModel;
  prevX: number;
  prevZ: number;
  stars: THREE.Mesh[];
  lie: number;
}

interface CameraEntry {
  kind: 'camera';
  object: THREE.Group;
}

interface NoiseEntry {
  mesh: THREE.Mesh;
  material: THREE.MeshBasicMaterial;
}

export function createActors(scene: THREE.Scene, world: World, playerLook: GnomeLook): ActorsView {
  const group = new THREE.Group();
  scene.add(group);

  const owned: Disposable[] = [];
  const own = <T extends Disposable>(x: T): T => { owned.push(x); return x; };

  // Shared resources for the marks and the stars.
  const markTexture = (ch: string, color: string): THREE.CanvasTexture => {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.font = 'bold 110px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 12;
      ctx.strokeStyle = '#1a1a1a';
      ctx.strokeText(ch, 64, 70);
      ctx.fillStyle = color;
      ctx.fillText(ch, 64, 70);
    }
    return own(new THREE.CanvasTexture(canvas));
  };
  const questionTex = markTexture('?', '#ffa040');
  const bangTex = markTexture('!', '#ff3030');
  const starGeometry = own(new THREE.OctahedronGeometry(0.09));
  const starMaterial = own(new THREE.MeshBasicMaterial({ color: 0xffdd33 }));
  const pebbleGeometry = own(new THREE.SphereGeometry(0.07, 8, 6));
  const pebbleMaterial = own(new THREE.MeshStandardMaterial({ color: 0x8a8a8a, roughness: 0.9 }));
  const ringGeometry = own(new THREE.RingGeometry(0.96, 1, 40));

  const castAll = (obj: THREE.Object3D): void => {
    obj.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = true; });
  };

  // Player.
  const playerModel = createGnomeModel(playerLook);
  castAll(playerModel.object);
  group.add(playerModel.object);
  // Peeking eyes under the rim of the pot the player is hiding under. Built once; shown while 'hidden'.
  const eyes = new THREE.Group();
  eyes.visible = false;
  const eyeWhite = own(new THREE.MeshBasicMaterial({ color: 0xf4f4f4 }));
  const eyePupil = own(new THREE.MeshBasicMaterial({ color: 0x0a0a0a }));
  const eyeGeo = own(new THREE.SphereGeometry(0.035, 10, 8));
  const pupilGeo = own(new THREE.SphereGeometry(0.015, 8, 6));
  for (const x of [-0.1, 0.1]) {
    const eye = new THREE.Mesh(eyeGeo, eyeWhite);
    eye.position.set(x, 0, 0.4);
    const pupil = new THREE.Mesh(pupilGeo, eyePupil);
    pupil.position.set(0, 0, 0.025);
    eye.add(pupil);
    eyes.add(eye);
  }
  eyes.position.y = 0.06;
  group.add(eyes);
  const playerState: PlayerState = {
    position: new THREE.Vector3(),
    velocity: new THREE.Vector3(),
    facing: 0,
    grounded: true,
    jumpsUsed: 0,
  };
  let playerCrouch = 0;
  let playerDead = false;
  let clock = 0;

  // Guards and cameras, one entry per world.guards index.
  const cones: ConeEntry[] = [];
  const marks: MarkEntry[] = [];
  const actors: (TrooperEntry | CameraEntry | null)[] = [];

  const makeCone = (guard: Guard): ConeEntry => {
    const isCam = guard.kind === 'camera';
    const range = isCam ? SECURITY_CAM.viewRange : GUARD.viewRange;
    const halfAngle = isCam ? SECURITY_CAM.viewHalfAngle : GUARD.viewHalfAngle;
    const vertexCount = CONE_SEGMENTS + 2;
    const geometry = own(new THREE.BufferGeometry());
    const position = new THREE.BufferAttribute(new Float32Array(vertexCount * 3), 3);
    geometry.setAttribute('position', position);
    const index: number[] = [];
    for (let i = 1; i <= CONE_SEGMENTS; i++) index.push(0, i, i + 1);
    geometry.setIndex(index);
    const material = own(flatLayer(new THREE.MeshBasicMaterial({
      color: 0xfff2a0, transparent: true, opacity: 0.22, depthWrite: false,
    }), LAYER.marker));
    const mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = false;
    mesh.position.set(guard.x, 0.04, guard.z);
    group.add(mesh);
    return { mesh, geometry, material, position, range, halfAngle };
  };

  const makeMarks = (guard: Guard): MarkEntry => {
    const y = guard.kind === 'camera' ? 2.1 : HEAD_Y;
    const mk = (map: THREE.Texture): THREE.Sprite => {
      const sprite = new THREE.Sprite(own(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false })));
      sprite.position.set(guard.x, y, guard.z);
      sprite.scale.set(0.6, 0.6, 1);
      sprite.visible = false;
      group.add(sprite);
      return sprite;
    };
    return { question: mk(questionTex), bang: mk(bangTex), prevMode: guard.mode, bangTime: 0 };
  };

  const makeTrooper = (guard: Guard): TrooperEntry => {
    const model = createGnomeModel(TROOPER_LOOK, { overrideEquipment: ['head', 'hand'] });
    if (model.hat) model.hat.visible = false;
    castAll(model.object);
    try {
      const helmet = buildGear('head', 'hp-turf-helmet');
      model.rig.add(helmet);
      castAll(helmet);
    } catch {
      const fallback = own(new THREE.SphereGeometry(0.24, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2));
      const helmet = new THREE.Mesh(fallback, own(new THREE.MeshStandardMaterial({ color: 0x2f4a22, roughness: 0.8 })));
      helmet.position.set(0, 1.12, -0.02);
      helmet.castShadow = true;
      model.rig.add(helmet);
    }
    try {
      const rifle = buildGear('hand', 'acorn-rifle');
      model.arms.right.add(rifle);
      castAll(rifle);
    } catch {
      // The rifle is cosmetic; a trooper without one still plays.
    }
    group.add(model.object);
    const stars: THREE.Mesh[] = [];
    for (let i = 0; i < 3; i++) {
      const star = new THREE.Mesh(starGeometry, starMaterial);
      star.visible = false;
      group.add(star);
      stars.push(star);
    }
    return { kind: 'guard', model, prevX: guard.x, prevZ: guard.z, stars, lie: 0 };
  };

  const makeCamera = (guard: Guard): CameraEntry => {
    const object = new THREE.Group();
    try {
      const prop = buildPrefab('hp-security-cam');
      castAll(prop);
      object.add(prop);
    } catch {
      const bodyGeo = own(new THREE.BoxGeometry(0.22, 0.18, 0.3));
      const lensGeo = own(new THREE.CylinderGeometry(0.06, 0.06, 0.08, 10));
      const bracketGeo = own(new THREE.BoxGeometry(0.1, 0.3, 0.12));
      const bodyMat = own(new THREE.MeshStandardMaterial({ color: 0x23292e, roughness: 0.6 }));
      const lensMat = own(new THREE.MeshStandardMaterial({ color: 0x080808, roughness: 0.2 }));
      const body = new THREE.Mesh(bodyGeo, bodyMat);
      const lens = new THREE.Mesh(lensGeo, lensMat);
      lens.rotation.x = Math.PI / 2;
      lens.position.set(0, 0, 0.19);
      const bracket = new THREE.Mesh(bracketGeo, bodyMat);
      bracket.position.set(0, 0.05, -0.2);
      object.add(body, lens, bracket);
      castAll(object);
    }
    object.position.set(guard.x, 1.6, guard.z);
    group.add(object);
    return { kind: 'camera', object };
  };

  world.guards.forEach((guard) => {
    actors.push(guard.kind === 'camera' ? makeCamera(guard) : makeTrooper(guard));
    cones.push(makeCone(guard));
    marks.push(makeMarks(guard));
  });

  // Pebbles and noise rings are pooled and grown on demand.
  const pebbleMeshes: THREE.Mesh[] = [];
  const noiseMeshes: NoiseEntry[] = [];

  const pebbleAt = (i: number): THREE.Mesh => {
    while (pebbleMeshes.length <= i) {
      const mesh = new THREE.Mesh(pebbleGeometry, pebbleMaterial);
      group.add(mesh);
      pebbleMeshes.push(mesh);
    }
    return pebbleMeshes[i];
  };

  const noiseAt = (i: number): NoiseEntry => {
    while (noiseMeshes.length <= i) {
      const material = own(flatLayer(new THREE.MeshBasicMaterial({
        color: 0xffe066, transparent: true, opacity: 0.5, depthWrite: false,
      }), LAYER.marker));
      const mesh = new THREE.Mesh(ringGeometry, material);
      mesh.rotation.x = -Math.PI / 2;
      mesh.visible = false;
      group.add(mesh);
      noiseMeshes.push({ mesh, material });
    }
    return noiseMeshes[i];
  };

  /** Rebuilds a cone fan: each rim point stops at the first sight-blocking cell. */
  const updateCone = (cone: ConeEntry, guard: Guard, world: World): void => {
    const pos = cone.position.array as Float32Array;
    const span = cone.halfAngle * 2;
    pos[0] = 0; pos[1] = 0; pos[2] = 0;
    for (let i = 0; i <= CONE_SEGMENTS; i++) {
      const a = -cone.halfAngle + (span * i) / CONE_SEGMENTS;
      const ang = guard.facing + a;
      let reach = cone.range;
      for (let d = CONE_STEP; d <= cone.range; d += CONE_STEP) {
        const [c, r] = cellAt(guard.x + Math.sin(ang) * d, guard.z + Math.cos(ang) * d);
        if (blocksSight(tileAt(world, c, r))) {
          reach = Math.max(0, d - CONE_STEP);
          break;
        }
      }
      // Local space: the mesh is rotated by facing, so +z is forward.
      const k = (i + 1) * 3;
      pos[k] = Math.sin(a) * reach;
      pos[k + 1] = 0;
      pos[k + 2] = Math.cos(a) * reach;
    }
    cone.position.needsUpdate = true;
    cone.mesh.rotation.y = guard.facing;
    cone.mesh.position.set(guard.x, 0.04, guard.z);
  };

  const coneColour = (guard: Guard): { colour: number; opacity: number; visible: boolean } => {
    if (guard.mode === 'stunned') return { colour: 0xff3030, opacity: 0.35, visible: false };
    // A chasing guard's cone is red and drawn at the longer chase range and wider chase angle (see update).
    if (guard.mode === 'chase') return { colour: 0xff3030, opacity: 0.35, visible: true };
    const opacity = guard.seesPlayer ? 0.35 : 0.22;
    const colour = guard.mode === 'suspicious' ? 0xffa040 : 0xfff2a0;
    return { colour, opacity, visible: true };
  };

  const updatePlayer = (dt: number): void => {
    const p = world.player;
    if (p.dead !== playerDead) {
      playerDead = p.dead;
      playerModel.setDead(p.dead);
    }
    const crouchTarget = p.pose === 'crawl' ? 1 : 0;
    playerCrouch += Math.max(-dt / CROUCH_TIME, Math.min(dt / CROUCH_TIME, crouchTarget - playerCrouch));

    playerState.position.set(p.x, 0, p.z);
    playerState.velocity.set(p.vx, 0, p.vz);
    playerState.facing = p.facing;

    if (p.pose === 'ornament') {
      // Frozen statue: no walk cycle, one arm raised in a wave.
      playerModel.object.position.copy(playerState.position);
      playerModel.object.rotation.y = p.facing;
      playerModel.arms.left.rotation.x = -2.6;
      playerModel.arms.right.rotation.x = 0;
    } else {
      playerModel.update(playerState, dt);
    }

    // Crawl: lie forward and sink towards the ground. Applied after update, which drives the rig itself.
    playerModel.rig.rotation.x = playerCrouch * 1.25;
    playerModel.rig.position.y = -0.3 * playerCrouch;

    // Hidden under a pot: the gnome is gone and a pair of eyes peeks out, blinking every 3 s.
    const cell = p.pose === 'hidden' ? p.hideCell : null;
    // Hurt flash: blink while invulnerable.
    playerModel.object.visible = cell === null && (p.invuln > 0 ? Math.floor(clock / 0.08) % 2 === 0 : true);
    eyes.visible = cell !== null;
    if (cell) {
      eyes.position.set(cell[0] + 0.5, 0.06, cell[1] + 0.5);
      eyes.scale.y = clock % 3 < 0.12 ? 0.1 : 1;
    }
  };

  const updateTrooper = (entry: TrooperEntry, guard: Guard, dt: number): void => {
    const vx = dt > 0 ? (guard.x - entry.prevX) / dt : 0;
    const vz = dt > 0 ? (guard.z - entry.prevZ) / dt : 0;
    entry.prevX = guard.x;
    entry.prevZ = guard.z;
    const stunned = guard.mode === 'stunned';
    const state: PlayerState = {
      position: new THREE.Vector3(guard.x, 0, guard.z),
      velocity: new THREE.Vector3(vx, 0, vz),
      facing: guard.facing,
      grounded: true,
      jumpsUsed: 0,
    };
    entry.model.update(state, dt);
    entry.model.object.position.set(guard.x, 0, guard.z);
    entry.model.object.rotation.y = guard.facing;

    // Stunned: lie on the side and sink. Eased so the fall and the get-up both read.
    entry.lie += Math.max(-dt * 6, Math.min(dt * 6, (stunned ? 1 : 0) - entry.lie));
    entry.model.rig.rotation.z = entry.lie * 1.4;
    entry.model.rig.position.y = -0.3 * entry.lie;

    entry.stars.forEach((star, i) => {
      star.visible = stunned;
      if (!stunned) return;
      const a = clock * 3 + (i * Math.PI * 2) / 3;
      star.position.set(guard.x + Math.cos(a) * 0.3, HEAD_Y + 0.05, guard.z + Math.sin(a) * 0.3);
      star.rotation.y = clock * 4;
    });
  };

  const updateCamera = (entry: CameraEntry, guard: Guard): void => {
    entry.object.position.set(guard.x, 1.6, guard.z);
    entry.object.rotation.y = guard.facing;
  };

  const updateMarks = (mark: MarkEntry, guard: Guard, dt: number): void => {
    if (guard.mode === 'chase' && mark.prevMode !== 'chase') mark.bangTime = CHASE_MARK_TIME;
    mark.prevMode = guard.mode;
    if (mark.bangTime > 0) mark.bangTime = Math.max(0, mark.bangTime - dt);

    const showBang = mark.bangTime > 0;
    const showQuestion = !showBang && (guard.mode === 'suspicious' || guard.mode === 'investigate');
    mark.bang.visible = showBang;
    mark.question.visible = showQuestion;

    if (showBang) {
      const age = CHASE_MARK_TIME - mark.bangTime;
      // Pop in: overshoot to 1.2x over the first 0.15 s, then settle at 1x.
      const s = age < MARK_POP_TIME ? 1.2 * (age / MARK_POP_TIME) : 1;
      mark.bang.scale.set(0.6 * s, 0.6 * s, 1);
    }
    const y = guard.kind === 'camera' ? 2.1 : HEAD_Y;
    mark.bang.position.set(guard.x, y, guard.z);
    mark.question.position.set(guard.x, y, guard.z);
  };

  const view: ActorsView = {
    group,

    update(world: World, dt: number): void {
      clock += dt;
      updatePlayer(dt);

      world.guards.forEach((guard, i) => {
        const actor = actors[i];
        const cone = cones[i];
        const mark = marks[i];
        if (actor?.kind === 'guard') updateTrooper(actor, guard, dt);
        else if (actor?.kind === 'camera') updateCamera(actor, guard);

        const look = coneColour(guard);
        cone.material.color.setHex(look.colour);
        cone.material.opacity = look.opacity;
        cone.mesh.visible = look.visible;
        if (guard.kind === 'guard') {
          const chasing = guard.mode === 'chase';
          cone.range = GUARD.viewRange * (chasing ? GUARD.chaseRangeFactor : 1);
          cone.halfAngle = chasing ? GUARD.chaseHalfAngle : GUARD.viewHalfAngle;
        }
        if (look.visible) updateCone(cone, guard, world);

        updateMarks(mark, guard, dt);
      });

      // Pebbles in flight: a flat lerp along the ground with a parabolic arc.
      world.pebbles.forEach((peb, i) => {
        const mesh = pebbleAt(i);
        const s = peb.dur > 0 ? Math.min(1, peb.t / peb.dur) : 1;
        mesh.position.set(
          peb.x0 + (peb.tx - peb.x0) * s,
          0.4 + PEBBLE_HEIGHT * 4 * s * (1 - s),
          peb.z0 + (peb.tz - peb.z0) * s,
        );
        mesh.visible = true;
      });
      for (let i = world.pebbles.length; i < pebbleMeshes.length; i++) pebbleMeshes[i].visible = false;

      // Noise rings: expand from 0.2 to 1.2 over their life, fading out.
      world.noises.forEach((n, i) => {
        const entry = noiseAt(i);
        const life = Math.min(1, n.t / NOISE_LIFE);
        const r = 0.2 + life * 1.0;
        entry.mesh.position.set(n.x, 0.05, n.z);
        entry.mesh.scale.set(r, r, r);
        entry.material.opacity = 0.5 * (1 - life);
        entry.mesh.visible = true;
      });
      for (let i = world.noises.length; i < noiseMeshes.length; i++) noiseMeshes[i].mesh.visible = false;
    },

    setVisible(visible: boolean): void {
      group.visible = visible;
    },

    dispose(): void {
      scene.remove(group);
      for (const d of owned) d.dispose();
      owned.length = 0;
    },
  };

  return view;
}
