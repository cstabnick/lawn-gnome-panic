// The 3D play loop (E4.8): session, view modules, kernel clock at 1 Hz, free-fly debug camera (or ?cam=chase avatar).
// Scene space is window-local metres (X = localTileX * 2, Z = localTileY * 2). E5 replaces the debug camera with the player.
import * as THREE from 'three';
import { createGnomeModel, getMyGnome, GNORMAN_LOOK, loadMyGnome } from '@lawn/gnome';
import { WORLD3D } from '../config';
import type { InputFrame, ShapePreset, Vec3 } from '../game/types';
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
  interface Window { __gz3?: { session: unknown; scene: THREE.Scene; camera: THREE.PerspectiveCamera; renderer: THREE.WebGLRenderer } }
}

const SHAPES: ShapePreset[] = ['peninsula', 'fenced-basin', 'island', 'coast-and-fence'];
const BTN = 'width:56px;height:56px;border-radius:28px;border:2px solid rgba(255,255,255,.7);background:rgba(0,0,0,.4);color:#fff;font:600 13px ui-sans-serif,system-ui,sans-serif;touch-action:none;user-select:none;-webkit-user-select:none;';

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
  const chase = q.get('cam') === 'chase';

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

  const terrain = createTerrain(scene);
  const heightAt = (x: number, z: number): number => terrain.heightAt(x, z);
  const buildings = createBuildings(scene, heightAt);
  const nature = createNature(scene, heightAt);
  const agents = createAgentsView(scene, heightAt);
  const sky = createSky(scene, renderer);
  const chaseCam = createChaseCamera(camera);
  const snapper = createSnapper(5);

  // Debug camera state, scene-local metres.
  const s0 = startScene(session);
  const pos = new THREE.Vector3(s0.x, 0, s0.z);
  let yaw = 0, pitch = -0.15;
  pos.y = heightAt(pos.x, pos.z) + 3;
  let origin = sessionOrigin(session);
  let avatar: THREE.Object3D | null = null;
  if (chase) {
    const m = createGnomeModel(getMyGnome()?.look ?? GNORMAN_LOOK);
    avatar = m.object;
    avatar.position.set(pos.x, heightAt(pos.x, pos.z), pos.z);
    scene.add(avatar);
  }

  // Input.
  const keys = new Set<string>();
  const held = { fwd: false, back: false, up: false, down: false };
  const onKey = (down: boolean) => (e: KeyboardEvent): void => {
    if (down) keys.add(e.code); else keys.delete(e.code);
  };
  const kd = onKey(true), ku = onKey(false);
  addEventListener('keydown', kd);
  addEventListener('keyup', ku);
  addEventListener('blur', () => keys.clear());
  let dragId = -1, lastX = 0, lastY = 0, lookDX = 0, lookDY = 0;
  const cv = renderer.domElement;
  cv.addEventListener('pointerdown', (e) => {
    if (dragId !== -1) return;
    dragId = e.pointerId; lastX = e.clientX; lastY = e.clientY;
    cv.setPointerCapture(e.pointerId);
  });
  cv.addEventListener('pointermove', (e) => {
    if (e.pointerId !== dragId) return;
    lookDX += e.clientX - lastX; lookDY += e.clientY - lastY;
    lastX = e.clientX; lastY = e.clientY;
  });
  const endDrag = (e: PointerEvent): void => { if (e.pointerId === dragId) dragId = -1; };
  cv.addEventListener('pointerup', endDrag);
  cv.addEventListener('pointercancel', endDrag);

  const pad = document.createElement('div');
  pad.style.cssText = 'position:fixed;left:0;right:0;bottom:0;height:0;pointer-events:none;';
  const mkBtn = (label: string, key: keyof typeof held, side: 'left' | 'right', row: number): void => {
    const b = document.createElement('button');
    b.textContent = label;
    b.style.cssText = BTN + `position:fixed;pointer-events:auto;${side}:calc(16px + env(safe-area-inset-${side},0px));bottom:calc(${16 + row * 66}px + env(safe-area-inset-bottom,0px));`;
    b.addEventListener('pointerdown', (e) => { held[key] = true; b.setPointerCapture(e.pointerId); e.preventDefault(); });
    const up = (): void => { held[key] = false; };
    b.addEventListener('pointerup', up);
    b.addEventListener('pointercancel', up);
    pad.appendChild(b);
  };
  mkBtn('Fwd', 'fwd', 'left', 1); mkBtn('Back', 'back', 'left', 0);
  mkBtn('Up', 'up', 'right', 1); mkBtn('Down', 'down', 'right', 0);
  ui.appendChild(pad);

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
  const zeroInput: InputFrame = {
    moveX: 0, moveY: 0, lookX: 0, lookY: 0, sprint: false, crouch: false, jumpVault: false, use: false, attack: false, aim: false,
    map: false, board: false, enterExit: false, steer: 0, throttle: 0, brake: 0, handbrake: false, source: 'keyboard',
  };
  const fwdV = new THREE.Vector3(), rightV = new THREE.Vector3();

  const frame = (): void => {
    const now = performance.now();
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;

    // Kernel clock, 1 Hz.
    acc += dt * speed;
    let steps = 0;
    while (acc >= 1 && steps < 3) {
      acc -= 1; steps++;
      guard('kernel', () => { sim.step(1); streamer.onTicks(sim.readStats().tick); });
    }
    if (acc > 3) acc = 0;

    // Look.
    const sens = 0.0045;
    yaw -= lookDX * sens; pitch = Math.max(-1.5, Math.min(1.5, pitch - lookDY * sens));
    lookDX = 0; lookDY = 0;
    const kx = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
    const kf = (keys.has('KeyW') || keys.has('ArrowUp') || held.fwd ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') || held.back ? 1 : 0);
    const shift = keys.has('ShiftLeft') || keys.has('ShiftRight');
    if (avatar) {
      const sp = 3 * (shift ? 2 : 1);
      fwdV.set(-Math.sin(yaw), 0, -Math.cos(yaw)); rightV.set(Math.cos(yaw), 0, -Math.sin(yaw));
      pos.addScaledVector(fwdV, kf * sp * dt).addScaledVector(rightV, kx * sp * dt);
      pos.y = heightAt(pos.x, pos.z);
      avatar.position.copy(pos);
      if (kf !== 0 || kx !== 0) avatar.rotation.y = Math.atan2(fwdV.x * kf + rightV.x * kx, fwdV.z * kf + rightV.z * kx);
    } else {
      const sp = 25 * (shift ? 4 : 1);
      const ky = (keys.has('KeyE') || held.up ? 1 : 0) - (keys.has('KeyQ') || held.down ? 1 : 0);
      const cp = Math.cos(pitch);
      fwdV.set(-Math.sin(yaw) * cp, Math.sin(pitch), -Math.cos(yaw) * cp);
      rightV.set(Math.cos(yaw), 0, -Math.sin(yaw));
      pos.addScaledVector(fwdV, kf * sp * dt).addScaledVector(rightV, kx * sp * dt);
      pos.y += ky * sp * dt;
      guard('terrain-clamp', () => { pos.y = Math.max(pos.y, heightAt(pos.x, pos.z) + 1.5); });
    }

    // Stream the window around the focus; rebase scene positions when it shifts.
    const wtx = origin.x + pos.x / 2, wty = origin.y + pos.z / 2;
    guard('streamer', () => {
      if (streamer.update(wtx, wty) === 'shifted') {
        const o = sessionOrigin(session);
        pos.x += (origin.x - o.x) * 2; pos.z += (origin.y - o.y) * 2;
        if (avatar) avatar.position.copy(pos);
        origin = o;
        lotsAt = -Infinity;
        snapper.force();
      }
    });

    const views: KernelViews = sim.stream.views;
    const center: Vec3 = { x: pos.x, y: pos.y, z: pos.z };
    guard('terrain', () => terrain.update(center, views, origin.x, origin.y));
    guard('lots', () => {
      const key = origin.x + ',' + origin.y;
      if (key !== lotsOrigin || now - lotsAt > 3000) {
        lots = streamer.windowView().lots; lotsAt = now; lotsOrigin = key;
      }
    });
    guard('buildings', () => buildings.update(center, lots, origin.x, origin.y));
    guard('nature', () => nature.update(center, views, origin.x, origin.y));

    if (chase) {
      guard('chase-camera', () => {
        zeroInput.lookX = 0; zeroInput.lookY = 0;
        chaseCam.update({ x: pos.x, y: pos.y, z: pos.z }, yaw, zeroInput, dt, buildings.colliders(), heightAt);
      });
    } else {
      camera.position.copy(pos);
      camera.rotation.set(pitch, yaw, 0, 'YXZ');
    }

    guard('agents', () => {
      const snaps = snapper.get(now / 1000, views, sim.stream.activeAgents, pos.x, pos.z, WORLD3D.viewM);
      agents.update(snaps, dt, camera);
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

  window.__gz3 = { session, scene, camera, renderer };
  renderer.setAnimationLoop(frame);
  addEventListener('pagehide', () => {
    renderer.setAnimationLoop(null);
    removeEventListener('resize', resize);
    removeEventListener('keydown', kd);
    removeEventListener('keyup', ku);
    for (const m of [terrain, buildings, nature, agents]) guard('dispose', () => m.dispose());
    renderer.dispose();
  });
}
