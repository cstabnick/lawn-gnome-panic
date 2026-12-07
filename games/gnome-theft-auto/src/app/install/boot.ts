// Boot (epic 4 wave D, app/install/*): the player's gnome, the #game canvas and #ui, the UI pass's shared pieces (dock,
// Gnomlet, Guide app), the renderer, scene and camera. Moved verbatim out of app.ts; runs first, before any await.
import * as THREE from 'three';
import { getMyGnome } from '@lawn/gnome';
import { play } from '../../engine/audio';
import { DEFAULT_LOOK, VIEW } from '../../config';
import { installInputSource, currentInputSource } from '../../ui/inputSource';
import { registerGuideApp, type GuideDeps } from '../../guide/guideApp';
import { withGuideDone } from '../../guide/flow';
import { notifySaveChanged } from '../../save/saveHook';
import { ensureButtonStyle, getTouchLayout } from '../../ui/style';
import { ensureGlyphStyle } from '../../ui/glyphs';
import { createDock } from '../../ui/dock';
import { createGnomlet, setGnomletSound } from '../../gnomlet/gnomlet';
import { playUiSound } from '../../sound/ui';
import { registerGnomeyBird } from '../../gnomlet/apps/gnomeyBird';
import { provide, type GameCtx } from '../ctx';

/** Big Dog's guide: its 'done' flag is the second value ('2') of the existing intro-seen key, not a new save key. */
export const GUIDE_SEEN_KEY = 'gta-intro-seen-v1';

export function installBoot(ctx: GameCtx) {
  const me = getMyGnome();
  const myLook = me?.look ?? DEFAULT_LOOK;

  const canvas = document.getElementById('game') as HTMLCanvasElement;
  const ui = document.getElementById('ui') as HTMLElement;
  // UI pass: before any module builds a button (they dock into it / register with the More menu).
  installInputSource();
  ensureButtonStyle();
  ensureGlyphStyle();
  document.body.dataset.touchLayout = getTouchLayout();
  createDock(ui);
  createGnomlet(ui);
  // The tablet's clay tok, close and tap tick (D40).
  setGnomletSound((k) => playUiSound(k === 'open' ? 'tablet-open' : k === 'close' ? 'tablet-close' : 'tap'));
  // `achievements` is installed later (app/install/player.ts); the game is only played after that.
  registerGnomeyBird({ unlock: (id) => void ctx.achievements.unlock(id) });
  // Big Dog's guide (guide/): the Guide app, and the first-start walk-through after the intro tour (GUIDE_SEEN_KEY above).
  const guideDeps: GuideDeps = {
    currentSet: () => currentInputSource(),
    markDone() {
      try { localStorage.setItem(GUIDE_SEEN_KEY, withGuideDone(localStorage.getItem(GUIDE_SEEN_KEY))); } catch { /* storage blocked */ }
      notifySaveChanged();
    },
  };
  registerGuideApp(guideDeps);

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.shadowMap.enabled = true;
  // Reading the shader logs after every link makes each compile synchronous; only worth it while developing.
  renderer.debug.checkShaderErrors = location.hostname === 'localhost' || location.hostname === '127.0.0.1';
  // PCFShadowMap, not PCFSoftShadowMap: three r187 removed the soft type and swaps it for PCF on the first shadow render,
  // so the load-time renderer.compile built every program for the wrong type and each material compiled again in play.
  renderer.shadowMap.type = THREE.PCFShadowMap;
  // The quality tier decides how often the sun's shadow map is re-rendered (QUALITY[tier].shadowEvery, preRender).
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(62, 1, 0.1, VIEW.cameraFar);

  function resize(): void {
    const w = window.innerWidth;
    const h = window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  resize();
  return provide(ctx, { me, myLook, canvas, ui, guideDeps, renderer, scene, camera, resize, play });
}
