// The 3D play loop (E4.8, E5 on foot): session, view modules, kernel clock at 1 Hz, the player on foot (input, weighted
// movement, collisions, chase camera), the near tier and the HUD.
// Scene space is window-local metres (X = localTileX * 2, Z = localTileY * 2); PlayerState.pos is in that space.
import * as THREE from 'three';
import { createGnomeModel, createLocomotion, getMyGnome, GNORMAN_LOOK, loadMyGnome } from '@lawn/gnome';
import { MOVE, WORLD3D } from '../config';
import { createInput } from '../game/input';
import { stepMove } from '../game/move';
import { createTileBlocked, resolve } from '../game/collide';
import { bindPlayer, findPlayerAgent, playerSlot, readNeeds, writePlayer, type Needs } from '../game/playerAgent';
import { newPlayer, type AgentSnap, type PlayerState, type ShapePreset, type Vec3 } from '../game/types';
import { createNearTier } from '../near/near';
import { createHud } from '../ui/hud3d';
import type { KernelViews } from '../sim/kernelStream';
import type { Lot } from '../world/types';
import { createAgentsView } from '../view/agents';
import { createBuildings } from '../view/buildings';
import { createChaseCamera } from '../view/camera';
import { createNature } from '../view/nature';
import { createSky } from '../view/sky';
import { createTerrain } from '../view/terrainMesh';
import { createSession, sessionOrigin, startScene } from './session';
import { createSnapper } from './snaps';

declare global {
  interface Window { __gz3?: { session: unknown; scene: THREE.Scene; camera: THREE.PerspectiveCamera; renderer: THREE.WebGLRenderer; player: PlayerState; input: unknown; near: unknown; views: () => KernelViews; colliders: () => unknown[]; heightAt: (x: number, z: number) => number } }
}

const SHAPES: ShapePreset[] = ['peninsula', 'fenced-basin', 'island', 'coast-and-fence'];

export async function startPlay(): Promise<void> {
  const app = document.getElementById('app');
  const ui = document.getElementById('ui');
  if (!app || !ui) throw new Error('Missing #app or #ui element');
  const watchCanvas = document.getElementById('game');
  if (watchCanvas) watchCanvas.style.display = 'none';
  try { await loadMyGnome(); } catch { /* no custom gnome: fall back */ }

  const q = new URLSearchParams(location.search);
  const seed = Number(q.get('seed') ?? 1337) || 1337;
  const shapeParam = q.get('shape') as ShapePreset | null;
  const preset: ShapePreset = shapeParam && SHAPES.includes(shapeParam) ? shapeParam : 'fenced-basin';
  const speed = Math.max(0, Number(q.get('speed') ?? 1)) || 1;

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  app.appendChild(renderer.domElement);
  renderer.domElement.style.cssText = 'display:block;width:100vw;height:100vh;touch-action:none';
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x9ab4c8);
  const camera = new THREE.PerspectiveCamera(62, 1, 0.3, 1500);
  const resize = (): void => {
    renderer.setSize(innerWidth, innerHeight);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
  };
  addEventListener('resize', resize);
  resize();

  const loading = document.createElement('div');
  loading.id = 'play-loading';
  loading.textContent = 'Building the Fencelands...';
  loading.style.cssText = 'position:fixed;left:50%;top:45%;transform:translate(-50%,-50%);font:600 18px ui-sans-serif,system-ui,sans-serif;color:#fff;text-shadow:0 1px 4px #000';
  ui.appendChild(loading);
  await new Promise<void>((r) => requestAnimationFrame(() => r()));

  let session;
  try {
    session = await createSession(seed, preset);
  } catch (e) {
    loading.textContent = 'Could not build the world: ' + String(e);
    throw e;
  }
  loading.remove();
  const { sim, streamer } = session;
  streamer.prefetchWindow(); // start generating the window's chunks (lots, buildings) in the background

  const terrain = createTerrain(scene);
  const heightAt = (x: number, z: number): number => terrain.heightAt(x, z);
  const buildings = createBuildings(scene, heightAt);
  const nature = createNature(scene, heightAt);
  const agents = createAgentsView(scene, heightAt);
  const sky = createSky(scene, renderer);
  const chaseCam = createChaseCamera(camera);
  const snapper = createSnapper(5);
  const near = createNearTier();
  const input = createInput(renderer.domElement, ui);
  const hud = createHud(ui);
  const ground = {
    heightAt,
    slopeAt: (x: number, z: number): number => Math.hypot(heightAt(x + 0.5, z) - heightAt(x - 0.5, z), heightAt(x, z + 0.5) - heightAt(x, z - 0.5)),
  };
  // On foot the kernel's visits (full-sim of far chunks) would evict the window: off in play mode.
  streamer.setVisitsEnabled(false);

  // The player: the human nearest the start tile becomes ours (control byte 2); the gnome stands where it stood.
  let origin = sessionOrigin(session);
  const s0 = startScene(session);
  const views0: KernelViews = sim.stream.views;
  const uid0 = findPlayerAgent(views0, sim.stream.activeAgents, s0.x, s0.z);
  const player: PlayerState = newPlayer(uid0, s0.x, s0.z, 0);
  if (uid0 >= 0) {
    const slot = playerSlot(views0, uid0);
    if (slot >= 0) { player.pos.x = views0.agX[slot] * 2; player.pos.z = views0.agY[slot] * 2; }
    bindPlayer(views0, uid0);
  } else {
    console.warn('[play] no human near the start to bind to; walking unbound');
  }
  player.pos.y = heightAt(player.pos.x, player.pos.z);
  session.player = player;

  const look = getMyGnome()?.look ?? GNORMAN_LOOK;
  const model = createGnomeModel(look);
  const loco = createLocomotion(model, { strideM: 0.7, heightAt });
  scene.add(model.object);
  const gPose = { position: new THREE.Vector3(), velocity: new THREE.Vector3(), facing: 0, grounded: true, jumpsUsed: 0 };

  // Per-module guard: one warning per module, then silence.
  const warned = new Set<string>();
  const guard = (name: string, fn: () => void): void => {
    try { fn(); } catch (e) {
      if (!warned.has(name)) { warned.add(name); console.warn(`[play] ${name} failed:`, e); }
    }
  };

  let lots: Lot[] = [];
  let lotsAt = -Infinity;
  let lotsOrigin = '';
  let acc = 0;
  let last = performance.now();
  let frames = 0;
  let camYaw = 0;
  let needs: Needs = uid0 >= 0 ? readNeeds(views0, uid0) : { hp: 100, hunger: 100, thirst: 100, energy: 100, infection: 0, serum: 0 };
  let needsAt = -Infinity;
  const merged: AgentSnap[] = [];
  const nearUids = new Set<number>();
  const camPos = new THREE.Vector3();
  const tileBlocked = createTileBlocked(views0);

  const frame = (): void => {
    const now = performance.now();
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    const views: KernelViews = sim.stream.views;

    const inp = input.frame();

    // Walk: weighted movement, then collisions, then the kernel sees where we are.
    guard('move', () => {
      stepMove(player, inp, dt, ground, camYaw);
      resolve(player, buildings.colliders(), tileBlocked);
    });
    guard('player-agent', () => { if (player.uid >= 0) writePlayer(views, player, origin.x, origin.y); });

    // Kernel clock, 1 Hz.
    acc += dt * speed;
    let steps = 0;
    while (acc >= 1 && steps < 3) {
      acc -= 1; steps++;
      guard('kernel', () => { sim.step(1); streamer.onTicks(sim.readStats().tick); });
    }
    if (acc > 3) acc = 0;

    // Stream the window around the player; rebase scene positions when it shifts.
    guard('streamer', () => {
      const wtx = origin.x + player.pos.x / 2, wty = origin.y + player.pos.z / 2;
      if (streamer.update(wtx, wty) === 'shifted') {
        const o = sessionOrigin(session);
        player.pos.x += (origin.x - o.x) * 2; player.pos.z += (origin.y - o.y) * 2;
        origin = o;
        lotsAt = -Infinity;
        near.flush(sim.stream.views);
        snapper.force();
      }
    });

    const center: Vec3 = { x: player.pos.x, y: player.pos.y, z: player.pos.z };
    guard('terrain', () => terrain.update(center, views, origin.x, origin.y));
    guard('lots', () => {
      const key = origin.x + ',' + origin.y;
      if (key !== lotsOrigin || now - lotsAt > 3000) {
        streamer.prefetchWindow(); // the start window has no cached chunks (and so no lots) until asked for
        lots = streamer.windowView().lots; lotsAt = now; lotsOrigin = key;
      }
    });
    guard('buildings', () => buildings.update(center, lots, origin.x, origin.y));
    guard('nature', () => nature.update(center, views, origin.x, origin.y));

    // Near tier: agents around us are steered at 30 Hz.
    let nearSnaps: AgentSnap[] = [];
    guard('near', () => {
      nearSnaps = near.step(dt, [player], views, origin.x, origin.y, { boxes: buildings.colliders(), tileBlocked, activeCount: sim.stream.activeAgents });
    });

    // The player's own gnome.
    guard('avatar', () => {
      gPose.position.set(player.pos.x, player.pos.y, player.pos.z);
      gPose.velocity.set(player.vel.x, 0, player.vel.z);
      gPose.facing = player.yaw;
      model.update(gPose, dt);
      const fx = Math.sin(player.yaw), fz = Math.cos(player.yaw);
      const slope = (heightAt(player.pos.x + fx * 0.6, player.pos.z + fz * 0.6) - heightAt(player.pos.x, player.pos.z)) / 0.6;
      loco.update({ speed: player.speed, load01: Math.min(1, player.loadKg / MOVE.loadKgMax), slope, turnRate: player.turnRate, groundY: heightAt(player.pos.x, player.pos.z) }, dt);
      if (player.stumbleT > 0 && !loco.stumbling) loco.stumble();
      model.object.scale.y = player.stance === 'crouch' ? 0.82 : 1;
    });

    guard('chase-camera', () => {
      chaseCam.update(center, player.yaw, inp, dt, buildings.colliders(), heightAt);
      // Stick directions are relative to where the camera looks (horizontal part of its view direction).
      camera.getWorldDirection(camPos);
      if (camPos.x * camPos.x + camPos.z * camPos.z > 1e-4) camYaw = Math.atan2(camPos.x, camPos.z);
    });

    guard('agents', () => {
      const far = snapper.get(now / 1000, views, sim.stream.activeAgents, player.pos.x, player.pos.z, WORLD3D.viewM);
      nearUids.clear();
      for (const s of nearSnaps) nearUids.add(s.uid);
      merged.length = 0;
      for (const s of far) if (s.uid !== player.uid && !nearUids.has(s.uid) && s.ctrl !== 2) merged.push(s);
      for (const s of nearSnaps) merged.push(s);
      agents.update(merged, dt, camera);
    });
    guard('hud', () => {
      if (now - needsAt > 250 && player.uid >= 0) { needs = readNeeds(views, player.uid); needsAt = now; }
      hud.update(needs, session.clock(), camYaw);
    });
    guard('sky', () => sky.update(session.clock(), 'clear'));
    guard('render', () => renderer.render(scene, camera));

    if (++frames === 1) {
      const marker = document.createElement('div');
      marker.id = 'play-ready';
      marker.textContent = 'GnomeZ 3 play-ready';
      marker.style.cssText = 'position:fixed;left:calc(12px + env(safe-area-inset-left,0px));top:calc(12px + env(safe-area-inset-top,0px));font:600 13px ui-sans-serif,system-ui,sans-serif;color:#fff;opacity:.8;pointer-events:none';
      ui.appendChild(marker);
    }
  };

  window.__gz3 = { session, scene, camera, renderer, player, input, near, views: () => sim.stream.views, colliders: () => buildings.colliders(), heightAt };
  renderer.setAnimationLoop(frame);
  addEventListener('pagehide', () => {
    renderer.setAnimationLoop(null);
    removeEventListener('resize', resize);
    input.dispose();
    hud.dispose();
    for (const m of [terrain, buildings, nature, agents]) guard('dispose', () => m.dispose());
    renderer.dispose();
  });
}
