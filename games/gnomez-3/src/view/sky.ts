// Sun, moon, ambient, fog, sky dome and stars by hour and weather. The maths is in skyCurves.ts (pure, tested).
// E7.3 extends this file for night and fog events. Scene space is metres, Y up.
import * as THREE from 'three';
import type { WorldClock } from '../game/types';
import { skyState, type SkyState, type SkyWeather } from './skyCurves';

const DOME_R = 1200;          // camera far plane is ~1500 m
const DISC_DIST = 1000;       // sun and moon discs sit inside the dome
const DISC_R = 40;
const SUN_LIGHT_DIST = 400;   // only a direction matters for a directional light
const STAR_COUNT = 600;

export function createSky(scene: THREE.Scene, renderer: THREE.WebGLRenderer): {
  update(clock: WorldClock, weather: SkyWeather, fog01?: number): void;
} {
  // One-time renderer setup: filmic tone mapping, only if the game has none yet.
  if (renderer && renderer.toneMapping === THREE.NoToneMapping) {
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
  }

  if (!(scene.background instanceof THREE.Color)) scene.background = new THREE.Color(0x3f7fc0);
  if (!(scene.fog instanceof THREE.Fog)) scene.fog = new THREE.Fog(0xc8dcea, 180, 560);
  const bg = scene.background;
  const fog = scene.fog as THREE.Fog;

  const hemi = new THREE.HemisphereLight(0xb8d4ea, 0x4a5a3a, 0.7);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xfff6e6, 1.6);
  sun.castShadow = false;
  sun.target.position.set(0, 0, 0);
  scene.add(sun, sun.target);

  // Current state, read by the onBeforeRender callbacks of the sky objects.
  let cur: SkyState = skyState(12, 'clear', 1);
  const camPos = new THREE.Vector3();

  // Dome: vertex colours from horizon (fog colour) to zenith (background). Follows the camera.
  const domeGeo = new THREE.SphereGeometry(DOME_R, 32, 16);
  const domeCount = domeGeo.attributes.position.count;
  const domeW = new Float32Array(domeCount); // blend weight to zenith per vertex
  for (let i = 0; i < domeCount; i++) {
    const y = domeGeo.attributes.position.getY(i) / DOME_R;
    domeW[i] = Math.sqrt(Math.min(1, Math.max(0, y)));
  }
  const domeCols = new Float32Array(domeCount * 3);
  domeGeo.setAttribute('color', new THREE.BufferAttribute(domeCols, 3));
  const dome = new THREE.Mesh(domeGeo, new THREE.MeshBasicMaterial({
    vertexColors: true, side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
  }));
  dome.renderOrder = -10;
  dome.frustumCulled = false;
  dome.onBeforeRender = (_r, _s, cam) => {
    cam.getWorldPosition(camPos);
    dome.position.copy(camPos);
    dome.updateMatrixWorld();
  };
  scene.add(dome);

  const discMat = (): THREE.MeshBasicMaterial =>
    new THREE.MeshBasicMaterial({ color: 0xffffff, depthWrite: false, depthTest: false, fog: false });
  const followDisc = (mesh: THREE.Mesh, dirOf: () => { x: number; y: number; z: number }): void => {
    mesh.renderOrder = -9;
    mesh.frustumCulled = false;
    mesh.onBeforeRender = (_r, _s, cam) => {
      cam.getWorldPosition(camPos);
      const d = dirOf();
      mesh.position.set(camPos.x + d.x * DISC_DIST, camPos.y + d.y * DISC_DIST, camPos.z + d.z * DISC_DIST);
      mesh.lookAt(camPos);
      mesh.updateMatrixWorld();
    };
    scene.add(mesh);
  };

  const sunDisc = new THREE.Mesh(new THREE.CircleGeometry(DISC_R, 32), discMat());
  followDisc(sunDisc, () => cur.sunDir);
  const moonDisc = new THREE.Mesh(new THREE.CircleGeometry(DISC_R * 0.7, 32), discMat());
  followDisc(moonDisc, () => cur.moonDir);

  // Stars: random points on the upper dome, fixed in sky space.
  const starPos = new Float32Array(STAR_COUNT * 3);
  for (let i = 0; i < STAR_COUNT; i++) {
    const u = Math.random() * 2 - 1;           // cos(polar)
    const phi = Math.random() * Math.PI * 2;
    const s = Math.sqrt(1 - u * u);
    starPos[i * 3] = s * Math.cos(phi) * (DOME_R - 2);
    starPos[i * 3 + 1] = Math.abs(u) * (DOME_R - 2);
    starPos[i * 3 + 2] = s * Math.sin(phi) * (DOME_R - 2);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({
    color: 0xffffff, size: 2, sizeAttenuation: false, transparent: true, opacity: 0,
    depthWrite: false, depthTest: false, fog: false,
  });
  const stars = new THREE.Points(starGeo, starMat);
  stars.renderOrder = -8;
  stars.frustumCulled = false;
  stars.onBeforeRender = (_r, _s, cam) => {
    cam.getWorldPosition(camPos);
    stars.position.copy(camPos);
    stars.updateMatrixWorld();
  };
  scene.add(stars);

  const horizon = new THREE.Color();
  const zenith = new THREE.Color();
  const tmp = new THREE.Color();

  function apply(st: SkyState): void {
    // Lights.
    // At night the one directional light is the moon, so shapes and the player read as blue-lit.
    const moonLit = st.sunIntensity < 0.05 && st.moonIntensity > 0;
    const ld = moonLit ? st.moonDir : st.sunDir;
    sun.position.set(ld.x * SUN_LIGHT_DIST, ld.y * SUN_LIGHT_DIST, ld.z * SUN_LIGHT_DIST);
    sun.color.setHex(moonLit ? 0xa8bce8 : st.sunColor);
    sun.intensity = moonLit ? st.moonIntensity * 3 : st.sunIntensity;
    sun.updateMatrixWorld();
    hemi.color.setHex(st.ambientSky);
    hemi.groundColor.setHex(st.ambientGround);
    hemi.intensity = st.ambientIntensity;

    // Fog and background, in place.
    bg.setHex(st.background);
    fog.color.setHex(st.fogColor);
    fog.near = st.fogNear;
    fog.far = st.fogFar;

    // Dome gradient.
    horizon.setHex(st.fogColor);
    zenith.setHex(st.background);
    for (let i = 0; i < domeCount; i++) {
      tmp.copy(horizon).lerp(zenith, domeW[i]);
      domeCols[i * 3] = tmp.r;
      domeCols[i * 3 + 1] = tmp.g;
      domeCols[i * 3 + 2] = tmp.b;
    }
    (domeGeo.attributes.color as THREE.BufferAttribute).needsUpdate = true;

    // Discs and stars.
    sunDisc.visible = st.sunDir.y > -0.03;
    (sunDisc.material as THREE.MeshBasicMaterial).color.setHex(st.sunColor);
    moonDisc.visible = st.moonDir.y > -0.03;
    (moonDisc.material as THREE.MeshBasicMaterial).color.setHex(0xc8d4f0).multiplyScalar(Math.min(1, st.moonIntensity / 0.25));
    stars.visible = st.starsOpacity > 0.01;
    starMat.opacity = st.starsOpacity;
  }

  return {
    update(clock: WorldClock, weather: SkyWeather, fog01 = 0): void {
      cur = skyState(clock.hour, weather, clock.season, fog01);
      apply(cur);
    },
  };
}
