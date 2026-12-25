// 26 ambient chatter gnomes scattered across Turfton and the four outer biomes with 3D pop-up speech bubbles
// that appear smoothly overhead only when the player approaches (no HUD toast spam).
import * as THREE from 'three';
import type { GnomeLook, GnomeModel } from '@lawn/gnome';
import type { VoiceSpec } from '@lawn/mutter';
import { angleDiff } from '../vehicle/collide';
import { BUBBLE, clampBubble, pickShown } from './bubbleClamp';
import { gnomeState, makeGnome } from './gnomes';
import { speakAt } from '../voice/speech';
import { voiceFor } from '../voice/voices';
import { heightAt } from '../terrain/terrain';
import { rooftopSurfaceBelow } from '../interiors/rooftops';
import { createAnimator, type Animator } from '../anim/animator';
import { pickFor } from '../anim/index';
import { WORK_IDS, type AnimId } from '../anim/types';
import { PERSONAS, idleFor, type Persona } from '../anim/persona';
import { biomeAt } from '../config';
import { animStride, newAnimClock, stepAnimClock, type AnimClock } from './animStride';
import { lazyCanvasTexture } from '../engine/canvasMemory';
import { canRespawn, hitsStanding } from './ambientRespawn';

export interface AmbientGnomeDef {
  id: string;
  name: string;
  x: number;
  z: number;
  yaw: number;
  look: Partial<GnomeLook>;
  bubble: string;
  /** More lines this gnome says in turn, one per appearance of the bubble (`bubble` is the first). */
  lines?: readonly string[];
  /** Optional voice overrides on top of voiceFor(name). None set yet. */
  voice?: Partial<VoiceSpec>;
  /** The idle loop this gnome plays while it stands about (an anim row id). Default: a stable pick by id. */
  idle?: AnimId;
  /** Absolute world y of the feet (a deck, a boat). Wins over `surface`. Default: the ground (heightAt). */
  y?: number;
  /** 'rooftop': stand on the highest walkable rooftop over (x, z) (interiors/rooftops.ts: the pier, the Queen's deck,
   *  the boardwalk), falling back to the ground where there is none. */
  surface?: 'rooftop';
}

/** The height a resident's feet stand at: `def.y`, else the rooftop under it (surface 'rooftop'), else the ground. */
export function ambientFeetY(def: Pick<AmbientGnomeDef, 'x' | 'z' | 'y' | 'surface'>): number {
  if (def.y !== undefined) return def.y;
  const ground = heightAt(def.x, def.z);
  if (def.surface === 'rooftop') {
    const roof = rooftopSurfaceBelow(def.x, def.z, Infinity, true);
    if (roof !== null && roof > ground) return roof;
  }
  return ground;
}

/** A gnome says its bubble line at most this often (seconds), however often the player walks past. */
const SPEAK_COOLDOWN = 20;
/** Speech reaches this far (world units); beyond it the line is silent. */
const SPEAK_DIST = 16;

const BASE_LOOK: GnomeLook = {
  hat: 0xd93636,
  shirt: 0x3b6ea5,
  pants: 0x2c3e50,
  skin: 0xf1c27d,
  boots: 0x222222,
  beard: 0xdddddd,
  hair: null,
  freckles: false,
  dress: false,
  glasses: false,
  bowlCut: null,
};

export const AMBIENT_GNOMES: readonly AmbientGnomeDef[] = [
  // ---- Turfton Downtown & Districts (10) ----
  {
    id: 'amb-glaze-buffer',
    idle: 'paint-wall',
    name: 'Polly Polish',
    x: 16,
    z: 36,
    yaw: -Math.PI / 2,
    look: { hat: 0x3ec9b6, shirt: 0xf4f4f8, beard: null, glasses: true },
    bubble: 'Fresh kiln glaze! Do NOT park a Two-Stroke next to me.',
  },
  {
    id: 'amb-acorn-broker',
    idle: 'cross-arms',
    name: 'Penny Pinch',
    x: 78,
    z: -16,
    yaw: Math.PI,
    look: { hat: 0xd4af37, shirt: 0x1e242b, beard: 0x555555, glasses: true },
    bubble: 'Acorn futures are up 12%. Red Caps are shorting Dandelion Fizz.',
  },
  {
    id: 'amb-park-birdwatcher',
    idle: 'look-around',
    name: 'Finch',
    x: -36,
    z: 36,
    yaw: 0.4,
    look: { hat: 0x4f7a5a, shirt: 0x8d6e4c, beard: 0xbcbcbc, glasses: true },
    bubble: 'That pigeon has been staring at the fountain for three days.',
  },
  {
    id: 'amb-claymart-clerk',
    idle: 'vendor-call',
    name: 'Milo Stack',
    x: -134,
    z: 146,
    yaw: 0.2,
    look: { hat: 0x2f64c9, shirt: 0xffd23f, beard: null, freckles: true },
    bubble: 'Everything at Clay-Mart is 0% APR until your glaze cracks.',
  },
  {
    id: 'amb-greenhouse-botanist',
    idle: 'water',
    name: 'Sprout',
    x: 72,
    z: 14,
    yaw: -1.1,
    look: { hat: 0x76b041, shirt: 0x3b4d36, beard: null, hair: { color: 0x6b3a1e, style: 'pigtails' } },
    bubble: 'Grow-lamps run 24/7. The moths pay rent in bottlecaps.',
  },
  {
    id: 'amb-thorne-intern',
    idle: 'take-notes',
    name: 'Biff Beige',
    x: 18,
    z: -24,
    yaw: Math.PI / 2,
    look: { hat: 0xc9b99b, shirt: 0x18181e, beard: null, glasses: true },
    bubble: 'Thorne Tower Rule 12: smile only at regulation lawn height.',
  },
  {
    id: 'amb-patio-gardener',
    idle: 'rake',
    name: 'Trellis',
    x: 152,
    z: -148,
    yaw: -0.6,
    look: { hat: 0xf4f4f8, shirt: 0xc9b99b, beard: 0xe5e5e5 },
    bubble: 'I trim the astroturf with nail scissors. Yes, I hate it too.',
  },
  {
    id: 'amb-amphitheater-critic',
    name: 'Critique Carl',
    x: -82,
    z: -74,
    yaw: 0.8,
    look: { hat: 0x8e44ad, shirt: 0x2b2e34, beard: 0x333333, glasses: true },
    bubble: 'Needs more papier-mache boots crashing through the orchestra.',
  },
  {
    id: 'amb-paynglaze-sweeper',
    idle: 'sweep',
    name: 'Glossy Gus',
    x: 74,
    z: 142,
    yaw: 1.2,
    look: { hat: 0xff3b9a, shirt: 0x2c3e50, beard: 0x8b5a2b },
    bubble: 'One coat of hot pink and even the Hat Watch forgets your face.',
  },
  {
    id: 'amb-sidevalve-grease',
    idle: 'wrench-fix',
    name: 'Lugnut',
    x: -136,
    z: 74,
    yaw: -0.9,
    look: { hat: 0xf08a24, shirt: 0x3a3f45, beard: 0x4a3828, freckles: true },
    bubble: 'Tansy says if a bolt is left over, the mower is lighter now.',
  },

  // ---- Mossy Wood & Compost Heap (6) ----
  {
    id: 'amb-compost-union',
    name: 'Grout Jr.',
    x: -246,
    z: -48,
    yaw: 0.5,
    look: { hat: 0xffd23f, shirt: 0x5c4a32, beard: 0x6b4423 },
    bubble: 'Local 404 says the potholes on Ring Road are heritage sites.',
  },
  {
    id: 'amb-moss-whisperer',
    idle: 'sit-ground',
    name: 'Lichen',
    x: -332,
    z: 24,
    yaw: 1.4,
    look: { hat: 0x2e6f40, shirt: 0x3b2a1a, beard: 0xd8d8d0 },
    bubble: 'Listen close. The moss remembers when there were no roads.',
  },
  {
    id: 'amb-chapel-runaway',
    idle: 'sit-ground',
    name: 'Brother Loam',
    x: -292,
    z: -24,
    yaw: -0.4,
    look: { hat: 0x4a3828, shirt: 0x3b3530, beard: 0xc8c0b4 },
    bubble: 'Our Chapel van broke down here three weeks ago. Honestly? Nicer.',
  },
  {
    id: 'amb-porch-watcher',
    idle: 'look-around',
    name: 'Bisque',
    x: -544,
    z: 52,
    yaw: Math.PI / 2,
    look: { hat: 0xf4f4f8, shirt: 0xe6e8f0, skin: 0xfafafa, beard: null, dress: true },
    bubble: 'Do not stare at the porch lantern. Just keep walking, clay-kin.',
  },
  {
    id: 'amb-mushroom-forager',
    idle: 'dig',
    name: 'Morel',
    x: -415,
    z: -45,
    yaw: 0.3,
    look: { hat: 0xc94a2f, shirt: 0x4b3522, beard: 0xbbbbbb },
    bubble: 'If a truffle starts whispering about mulch, leave it in the dirt.',
  },
  {
    id: 'amb-overlook-peeker',
    idle: 'lean-back',
    name: 'Knot-Eye Ned',
    x: -576,
    z: -98,
    yaw: -Math.PI / 2,
    look: { hat: 0x5c7344, shirt: 0x6b4a2e, beard: 0x9e9e9e, glasses: true },
    bubble: 'Beyond the fence? Grass ten feet tall and a hose like a python.',
  },

  // ---- Cloverfield Farms & Canal (4) ----
  {
    id: 'amb-pumpkin-guard',
    idle: 'guard-stand',
    name: 'Gourd Greg',
    x: -68,
    z: 332,
    yaw: 0.9,
    look: { hat: 0xe6731e, shirt: 0x4a6b3b, beard: 0x6b4423 },
    bubble: 'Touch Granny\'s prize pumpkins and you\'ll be eating rock salt.',
  },
  {
    id: 'amb-crater-surveyor',
    idle: 'measure',
    name: 'Pawprint Pete',
    x: 64,
    z: 356,
    yaw: -0.7,
    look: { hat: 0x8b5a2b, shirt: 0x3d6b99, beard: 0xd9d9d9, glasses: true },
    bubble: 'Biscuit napped here once. The seismic station is still calibrating.',
  },
  {
    id: 'amb-canal-angler',
    idle: 'fish',
    name: 'Bobber',
    x: -24,
    z: 226,
    yaw: 0,
    look: { hat: 0x4f9d92, shirt: 0xd9c79e, beard: 0xbbbbbb },
    bubble: 'Caught two bottlecaps and an HOA citation. Threw the citation back.',
  },
  {
    id: 'amb-farm-milkman',
    name: 'Clover',
    x: 24,
    z: 422,
    yaw: -1.3,
    look: { hat: 0xf08bb4, shirt: 0x8e5ea2, beard: null, dress: true },
    bubble: 'Acorn-flour cakes cool faster on a Combine hood. Fact.',
  },

  // ---- Frostbite Fells (3) ----
  {
    id: 'amb-fells-skater',
    name: 'Rime',
    x: -18,
    z: -332,
    yaw: 0.4,
    look: { hat: 0x7cf0ff, shirt: 0x284366, beard: null, glasses: true },
    bubble: 'Zero-Turns drift better on black ice than on asphalt. Try it!',
  },
  {
    id: 'amb-fells-shrine-monk',
    idle: 'think',
    name: 'Kiln-Keeper',
    x: -24,
    z: -504,
    yaw: 0.1,
    look: { hat: 0x9ec6de, shirt: 0x3c5266, beard: 0xeeeeee },
    bubble: 'Warm Kiln-Resin heals any crack. Even Father Loam\'s temper.',
  },
  {
    id: 'amb-fells-leyline',
    name: 'Aether Al',
    x: 48,
    z: -522,
    yaw: -0.8,
    look: { hat: 0x33ffd6, shirt: 0x222034, beard: 0xdddddd, glasses: true },
    bubble: 'Hit that blue ramp above 12 speed and gravity takes a coffee break.',
  },

  // ---- The Dust Flats (3) ----
  {
    id: 'amb-dust-ufologist',
    idle: 'point',
    name: 'Foil Phil',
    x: 382,
    z: 136,
    yaw: 0.7,
    look: { hat: 0xc0c6ce, shirt: 0x4b5563, beard: 0x7a5c3e, glasses: true },
    bubble: 'A faster-than-lawn cruiser scorched this circle! I saw the crew!',
  },
  {
    id: 'amb-dust-mech',
    idle: 'saw',
    name: 'Rivet',
    x: 428,
    z: -102,
    yaw: -0.4,
    look: { hat: 0xc29b61, shirt: 0x556b2f, beard: 0x4a3b2c },
    bubble: 'Crop Duster keys are in the flower pot. Don\'t tell Diggs.',
  },
  {
    id: 'amb-dust-combine-watcher',
    idle: 'look-around',
    name: 'Mirage',
    x: 340,
    z: -165,
    yaw: 1.5,
    look: { hat: 0xd99b66, shirt: 0x7c4a2d, beard: 0xe5e0d4 },
    bubble: 'Sometimes an unmanned chrome Combine rolls out there by itself...',
  },
];

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(next).width > maxW && cur) {
      lines.push(cur);
      cur = w;
    } else {
      cur = next;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

/** A speech bubble sprite (name over the line). Callers set its scale (about 3.4 x 1.18), position and visibility. Also used by outskirts/npcs.ts. */
export function makeBubbleSprite(name: string, text: string): THREE.Sprite {
  if (typeof document === 'undefined') {
    return new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true }));
  }
  // Painted when the bubble is first drawn on phones (canvasMemory.ts): a town holds hundreds of them.
  const cv = { width: 512, height: 176 };
  const bubble = lazyCanvasTexture(cv.width, cv.height, (ctx) => {
    ctx.clearRect(0, 0, cv.width, cv.height);
    // Rounded dark pill
    const x = 12, y = 8, w = 488, h = 136, r = 24;
    ctx.fillStyle = 'rgba(14, 16, 22, 0.9)';
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + w / 2 + 16, y + h);
    ctx.lineTo(x + w / 2, y + h + 22);
    ctx.lineTo(x + w / 2 - 16, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#ffd23f';
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.fillStyle = '#ffd23f';
    ctx.font = '800 24px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(name, cv.width / 2, 40);

    ctx.fillStyle = '#f5f7fa';
    ctx.font = '600 22px system-ui, sans-serif';
    const lines = wrapText(ctx, text, 444).slice(0, 3);
    lines.forEach((ln, idx) => {
      ctx.fillText(ln, cv.width / 2, 74 + idx * 28);
    });
  });
  const tex = bubble.tex;
  tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
  sprite.renderOrder = 20;
  sprite.frustumCulled = false;
  sprite.addEventListener('added', () => liveBubbles.add(sprite));
  sprite.addEventListener('removed', () => liveBubbles.delete(sprite));
  // fitBubble rewrites matrixWorld for this render only. It is put back afterwards: the scene's matrix update
  // (engine/matrixWalk.ts) recomputes only what moved, so nothing else would rebuild it from position and scale.
  const ownWorld = new THREE.Matrix4();
  sprite.onBeforeRender = (renderer, _scene, camera) => {
    ownWorld.copy(sprite.matrixWorld);
    fitBubble(sprite, renderer, camera);
  };
  sprite.onAfterRender = () => { sprite.matrixWorld.copy(ownWorld); };

  bubble.drawOn(sprite);
  return sprite;
}

/** Bubble sprites in a scene (for the "nearest two" ranking), and which of them may show this frame. */
const liveBubbles = new Set<THREE.Sprite>();
let rankedFrame = -1;
let rankedShown = new Set<THREE.Sprite>();
let insetsCache: { top: number; right: number; bottom: number; left: number } | null = null;
const _bv = new THREE.Vector2();
const _bp = new THREE.Vector3();
const _bq = new THREE.Quaternion();
const _bs = new THREE.Vector3();
const _bc = new THREE.Vector3();

/** Safe-area insets in px, read once from CSS (zeros without a DOM). */
function safeInsets(): { top: number; right: number; bottom: number; left: number } {
  if (insetsCache) return insetsCache;
  const zero = { top: 0, right: 0, bottom: 0, left: 0 };
  if (typeof document === 'undefined' || !document.body) return zero;
  try {
    const probe = document.createElement('div');
    probe.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;pointer-events:none;' +
      'padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px);';
    document.body.appendChild(probe);
    const cs = getComputedStyle(probe);
    insetsCache = {
      top: parseFloat(cs.paddingTop) || 0, right: parseFloat(cs.paddingRight) || 0,
      bottom: parseFloat(cs.paddingBottom) || 0, left: parseFloat(cs.paddingLeft) || 0,
    };
    probe.remove();
    return insetsCache;
  } catch {
    return zero;
  }
}

/** Where a bubble lands on screen after clampBubble (centre and size in px), or null behind the camera. */
function bubbleRect(s: THREE.Sprite, cam: THREE.PerspectiveCamera, W: number, H: number): { x: number; y: number; w: number; h: number } | null {
  const p = new THREE.Vector3(), q = new THREE.Quaternion(), sc = new THREE.Vector3();
  s.matrixWorld.decompose(p, q, sc);
  const v = p.applyMatrix4(cam.matrixWorldInverse);
  const d = -v.z;
  if (d < 0.1) return null;
  const t = Math.tan((cam.fov * Math.PI) / 360);
  const ppm = H / (2 * d * t);
  const cx = (v.x / (d * t * (W / H)) + 1) * 0.5 * W;
  const cy = (1 - v.y / (d * t)) * 0.5 * H;
  const r = clampBubble(cx, cy, sc.x * ppm, sc.y * ppm, { w: W, h: H, insets: safeInsets() });
  if (r.k <= 0) return null;
  return { x: r.cx, y: r.cy, w: sc.x * ppm * r.k, h: sc.y * ppm * r.k };
}

/** Per render pass: keep a bubble on screen, capped in size, clear of the HUD corners, hidden when the camera is
 *  close or the bubble is not among the nearest two. Rewrites the sprite's matrixWorld (three.js reads it right after
 *  onBeforeRender; the next render rebuilds it from position and scale). */
function fitBubble(sprite: THREE.Sprite, renderer: THREE.WebGLRenderer, camera: THREE.Camera): void {
  if (!(camera as THREE.PerspectiveCamera).isPerspectiveCamera) return;
  const cam = camera as THREE.PerspectiveCamera;
  const mw = sprite.matrixWorld;

  // Rank the live bubbles once per frame by distance to this camera.
  const frame = renderer.info.render.frame;
  if (frame !== rankedFrame) {
    rankedFrame = frame;
    const cands: { id: THREE.Sprite; dist: number }[] = [];
    for (const s of liveBubbles) {
      if (!s.visible || s.scale.x < 0.01) continue;
      cands.push({ id: s, dist: _bp.setFromMatrixPosition(s.matrixWorld).distanceTo(_bc.setFromMatrixPosition(cam.matrixWorld)) });
    }
    rankedShown = pickShown(cands);
    // Two bubbles that would overlap on screen read as one smudge (the Flock ring): keep only the nearer one.
    renderer.getSize(_bv);
    const placed: { x: number; y: number; w: number; h: number }[] = [];
    for (const c of cands.filter((q) => rankedShown.has(q.id)).sort((a, b) => a.dist - b.dist)) {
      const rect = bubbleRect(c.id, cam, _bv.x, _bv.y);
      if (!rect) continue;
      if (placed.some((p) => Math.abs(p.x - rect.x) * 2 < p.w + rect.w && Math.abs(p.y - rect.y) * 2 < p.h + rect.h)) rankedShown.delete(c.id);
      else placed.push(rect);
    }
  }

  mw.decompose(_bp, _bq, _bs);
  const sw = _bs.x, sh = _bs.y;
  const camPos = _bc.setFromMatrixPosition(cam.matrixWorld);
  const near = Math.hypot(_bp.x - camPos.x, _bp.z - camPos.z) < BUBBLE.hideNear;
  const wantShown = rankedShown.has(sprite) && !near;

  // Ease the fade (about 0.15 s) so a bubble does not pop when it is ranked in or out.
  const ud = sprite.userData as { fitFade?: number; fitT?: number };
  const now = performance.now();
  const gap = ud.fitT === undefined ? 1 : (now - ud.fitT) / 1000;
  ud.fitT = now;
  let fade = gap > 0.3 || ud.fitFade === undefined ? (wantShown ? 1 : 0) : ud.fitFade;
  const step = Math.min(gap, 0.1) / 0.15;
  fade = wantShown ? Math.min(1, fade + step) : Math.max(0, fade - step);
  ud.fitFade = fade;

  const hide = (): void => { mw.compose(_bp, _bq.identity(), _bs.set(1e-4, 1e-4, 1e-4)); };
  const v = _bp.clone().applyMatrix4(cam.matrixWorldInverse);
  const d = -v.z;
  if (fade < 0.01 || d < 0.1) return hide();

  renderer.getSize(_bv);
  const W = _bv.x, H = _bv.y;
  const t = Math.tan((cam.fov * Math.PI) / 360);
  const ppm = H / (2 * d * t);
  const cx = (v.x / (d * t * (W / H)) + 1) * 0.5 * W;
  const cy = (1 - v.y / (d * t)) * 0.5 * H;
  const r = clampBubble(cx, cy, sw * ppm, sh * ppm, { w: W, h: H, insets: safeInsets() });
  if (r.k <= 0) return hide();

  v.x = ((r.cx / W) * 2 - 1) * d * t * (W / H);
  v.y = (1 - (r.cy / H) * 2) * d * t;
  v.applyMatrix4(cam.matrixWorld);
  const k = r.k * fade;
  mw.compose(v, _bq.identity(), _bs.set(sw * k, sh * k, 1));
}

export interface AmbientGnomes {
  update(dt: number, px: number, pz: number): void;
  /** killable only: the live gnome a bullet at (x, y, z) hits, else null. */
  hitTest(x: number, y: number, z: number): { id: string; x: number; z: number; look: GnomeLook } | null;
  /** killable only: every live gnome whose spot (x, z) satisfies `pred` (vehicle run-over, barrel blast). */
  hitWhere(pred: (x: number, z: number) => boolean): { id: string; x: number; z: number; look: GnomeLook }[];
  /** killable only: the gnome dies (model and bubbles gone, silent) and returns after TALKER_RESPAWN_DELAY (ambientRespawn.ts). */
  kill(id: string): void;
  /** killable only: tells the respawn rule whether (x, z) is in the camera's view; unset counts as out of view. */
  setInView(fn: ((x: number, z: number) => boolean) | null): void;
}

/** `defs`: the gnomes to make (default the 26 of AMBIENT_GNOMES; parks/life.ts passes its park townsgnomes).
 *  `opts.killable`: the gnomes can be shot dead and respawn at their own spot later (the town's talkers). */
export function createAmbientGnomes(scene: THREE.Scene, defs: readonly AmbientGnomeDef[] = AMBIENT_GNOMES, opts: { killable?: boolean } = {}): AmbientGnomes {
  const entries: {
    def: AmbientGnomeDef;
    model: GnomeModel;
    bubble: THREE.Sprite;
    /** One bubble sprite per line (a gnome with `lines`); `bubble` is the current one. Lazily painted, so cheap. */
    bubbles: THREE.Sprite[];
    /** The line being said (index into `texts`), and every line. */
    li: number;
    texts: readonly string[];
    vis: number;
    yaw: number;
    phase: number;
    voice: VoiceSpec;
    /** The bubble was shown last frame (want > 0.5). */
    popped: boolean;
    /** This bubble appearance has already been spoken (reset when the bubble has fully hidden). */
    spoken: boolean;
    /** elapsed time of the last spoken line, for the cooldown. */
    lastSpoke: number;
    /** The idle row this gnome returns to, and the animator that plays it (and the wave). */
    idle: AnimId;
    animator: Animator;
    /** Pose level of detail (animStride.ts). */
    clock: AnimClock;
    /** Character (anim/persona.ts), and seconds until the next little bit of business (a yawn, a map, the weather). */
    persona: Persona;
    bitT: number;
    /** Works, sits or sleeps: keeps its idle (no wave, no bits). */
    keepsIdle: boolean;
    look: GnomeLook;
    /** Loop clock of the death, or null while alive (killable gnomes only). */
    diedAt: number | null;
  }[] = [];
  let inViewFn: ((x: number, z: number) => boolean) | null = null;
  let lastPx = 1e6;
  let lastPz = 1e6;

  for (let i = 0; i < defs.length; i++) {
    const def = defs[i];
    const look: GnomeLook = { ...BASE_LOOK, ...def.look };
    const model = makeGnome(scene, look);
    const feet = ambientFeetY(def);
    model.update(gnomeState(def.x, feet, def.z, def.yaw, 0), 1);

    const texts = def.lines && def.lines.length ? def.lines : [def.bubble];
    const bubbles = texts.map((t) => {
      const sprite = makeBubbleSprite(def.name, t);
      sprite.position.set(def.x, feet + 2.25, def.z);
      sprite.scale.set(0.001, 0.001, 1);
      sprite.visible = false;
      scene.add(sprite);
      return sprite;
    });
    const bubble = bubbles[0];

    const voice: VoiceSpec = { ...voiceFor(def.name), ...(def.voice ?? {}) };
    const idle: AnimId = def.idle ?? pickFor<AnimId>(def.id, ['hands-on-hips', 'look-around', 'think', 'tap-foot', 'cross-arms', 'lean-back']);
    const phase = i * 0.65;
    const animator = createAnimator();
    animator.play(idle, { loop: true, offset: phase });
    entries.push({
      def, model, bubble, bubbles, li: 0, texts, vis: 0, yaw: def.yaw, phase,
      voice, popped: false, spoken: false, lastSpoke: -Infinity, idle, animator,
      clock: newAnimClock(i),
      persona: pickFor(def.id, PERSONAS), bitT: 15 + ((i * 7.3) % 30),
      look, diedAt: null,
      keepsIdle: idle === 'sit-ground' || idle === 'sleep' || (WORK_IDS as readonly AnimId[]).includes(idle),
    });
  }

  let elapsed = 0;

  return {
    hitTest(x, y, z) {
      if (!opts.killable) return null;
      for (const e of entries) {
        if (e.diedAt !== null || !hitsStanding(x, y, z, e.def.x, e.def.z, ambientFeetY(e.def))) continue;
        return { id: e.def.id, x: e.def.x, z: e.def.z, look: e.look };
      }
      return null;
    },
    hitWhere(pred) {
      if (!opts.killable) return [];
      const out: { id: string; x: number; z: number; look: GnomeLook }[] = [];
      for (const e of entries) {
        if (e.diedAt === null && pred(e.def.x, e.def.z)) out.push({ id: e.def.id, x: e.def.x, z: e.def.z, look: e.look });
      }
      return out;
    },
    kill(id) {
      const e = opts.killable ? entries.find((q) => q.def.id === id) : undefined;
      if (!e || e.diedAt !== null) return;
      e.diedAt = elapsed;
      e.model.object.visible = false;
      for (const b of e.bubbles) b.visible = false;
      e.vis = 0;
      e.popped = false;
      e.spoken = false;
    },
    setInView(fn) {
      inViewFn = fn;
    },
    update(dt: number, px: number, pz: number) {
      elapsed += dt;
      if (px < 1e5) {
        lastPx = px;
        lastPz = pz;
      }
      for (const e of entries) {
        if (e.diedAt !== null) {
          const spot = { x: e.def.x, z: e.def.z };
          // Back at its own spot only once nobody can see it appear (long delay, 30 m away, out of the camera's view).
          if (!canRespawn({ now: elapsed, diedAt: e.diedAt, spot, player: { x: lastPx, z: lastPz }, inView: inViewFn ? inViewFn(spot.x, spot.z) : false })) continue;
          e.diedAt = null;
          e.model.object.visible = true;
        }
        const d = Math.hypot(px - e.def.x, pz - e.def.z);
        const want = d <= 10.5 ? 1 : d >= 12.0 ? 0 : e.vis > 0.5 ? 1 : 0;
        e.vis += (want - e.vis) * Math.min(1, 8 * dt);

        // The bubble pops up: say its line once, in this gnome's voice (not on the cutscene's 1e6 hide).
        const shown = want > 0.5;
        if (shown && !e.popped) {
          if (px < 1e5 && !e.spoken && elapsed - e.lastSpoke >= SPEAK_COOLDOWN) {
            speakAt(e.texts[e.li], e.voice, e.def.x, e.def.z, SPEAK_DIST);
            e.spoken = true;
            e.lastSpoke = elapsed;
          }
          // The bubble pops for the player: wave, unless the gnome is sitting, sleeping or working. Then back to idle.
          if (px < 1e5 && !e.keepsIdle) {
            const idle = e.idle;
            e.animator.play('wave', { loop: false, onEnd: () => e.animator.play(idle, { loop: true }) });
          }
        }
        e.popped = shown;
        if (e.vis < 0.03) {
          // Fully hidden: the next appearance says the next line.
          if (e.spoken && e.texts.length > 1) {
            e.bubble.visible = false;
            e.li = (e.li + 1) % e.texts.length;
            e.bubble = e.bubbles[e.li];
          }
          e.spoken = false;
        }

        // Now and then, out of the player's way, a bit of character by place and time (anim/persona.ts), then the idle.
        e.bitT -= dt;
        if (e.bitT <= 0) {
          e.bitT = 20 + Math.random() * 25;
          if (!shown && !e.keepsIdle && d < 120) {
            const idle = e.idle;
            e.animator.play(idleFor(e.persona, biomeAt(e.def.x, e.def.z)), { loop: false, onEnd: () => e.animator.play(idle, { loop: true }) });
          }
        }

        const targetYaw = want > 0.5 ? Math.atan2(px - e.def.x, pz - e.def.z) : e.def.yaw;
        e.yaw += angleDiff(targetYaw, e.yaw) * Math.min(1, 5 * dt);
        // Rooftops (decks) can be registered after the residents are made, so the feet are looked up each frame (a grid lookup).
        const gy = ambientFeetY(e.def);
        // Far gnomes are posed every few frames (animStride.ts); during a live cutscene (px 1e6) every one is posed.
        const step = stepAnimClock(e.clock, dt, px >= 1e5 ? 1 : animStride(d));
        if (step > 0) {
          e.model.update(gnomeState(e.def.x, gy, e.def.z, e.yaw, 0), step);
          // The sway would fight a pose that bends the body (lying, sitting, bowing), so it only runs without one.
          const cur = e.animator.current;
          if (!cur || !cur.parts.includes('body')) e.model.rig.rotation.z = Math.sin(elapsed * 1.5 + e.phase) * 0.025;
          e.animator.apply(e.model, step);
        }

        if (e.vis > 0.03) {
          e.bubble.visible = true;
          const s = e.vis;
          e.bubble.scale.set(3.4 * s, 1.18 * s, 1);
          e.bubble.position.y = gy + 2.25 + Math.sin(elapsed * 2.5 + e.phase) * 0.06;
        } else {
          e.bubble.visible = false;
        }
      }
    },
  };
}
