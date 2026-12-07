// The 3D play loop. E1 stub: a three.js renderer in #app, a ground plane and a #play-ready marker so smoke can see it.
// E4.8 replaces the body with the real loop (session, terrain, agents, camera); E5-E11 wire in their parts.
import * as THREE from 'three';

export async function startPlay(): Promise<void> {
  const app = document.getElementById('app');
  const ui = document.getElementById('ui');
  if (!app || !ui) throw new Error('Missing #app or #ui element');
  // The Dead Grid canvas belongs to the watch view.
  const watchCanvas = document.getElementById('game');
  if (watchCanvas) watchCanvas.style.display = 'none';

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  app.appendChild(renderer.domElement);
  renderer.domElement.style.cssText = 'display:block;width:100vw;height:100vh;touch-action:none';

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x9ab4c8);
  scene.fog = new THREE.Fog(0x9ab4c8, 60, 400);
  const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 1000);
  camera.position.set(0, 6, 12);
  camera.lookAt(0, 1, 0);

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(2000, 2000).rotateX(-Math.PI / 2),
    new THREE.MeshLambertMaterial({ color: 0x4f7a3a }),
  );
  scene.add(ground);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x445533, 1.1));
  const sun = new THREE.DirectionalLight(0xffffff, 1.4);
  sun.position.set(30, 60, 20);
  scene.add(sun);

  const resize = (): void => {
    renderer.setSize(innerWidth, innerHeight);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
  };
  addEventListener('resize', resize);
  resize();

  const marker = document.createElement('div');
  marker.id = 'play-ready';
  marker.textContent = 'GnomeZ 3 (play stub)';
  marker.style.cssText = 'position:fixed;left:12px;top:calc(12px + env(safe-area-inset-top,0px));font:600 13px ui-sans-serif,system-ui,sans-serif;color:#fff;opacity:.8';
  ui.appendChild(marker);

  renderer.setAnimationLoop(() => renderer.render(scene, camera));
}
