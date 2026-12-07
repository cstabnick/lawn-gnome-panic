// Shop street fronts (W4-5): a real sign, a window display that changes by time of day, and street life.
// Local frame of a front: the door is at the origin, the street lies toward +z; the group is placed at the site and turned by yaw.
import * as THREE from 'three';
import { LAYER, flatLayer } from '@lawn/depth';
import { buildPrefab, getPrefab } from '@lawn/prefabs';
import { TEXT_CANVAS_SCALE, releaseCanvasAfterUpload } from '../engine/canvasMemory';
import { SHOP_IDS, type ShopFront, type ShopId } from './types';

export const SHOP_FRONTS: Record<ShopId, ShopFront> = {
  'ammu-gnation': {
    shop: 'ammu-gnation',
    signText: 'AMMU-GNATION\nTHE GUN IS FREE',
    windowDay: 'FORT SANDPIT SURPLUS\nBOLT-ONS BY THE ACORN',
    windowNight: 'CLOSED TO THE HAT WATCH\n(NEVER CLOSED TO YOU)',
    streetLifePrefabs: ['bench', 'crate', 'barrel'],
  },
  'pay-n-glaze': {
    shop: 'pay-n-glaze',
    signText: "PAY 'N' GLAZE\nNEW COAT, WHO DIS?",
    windowDay: 'COAT 5 SECONDS\nPAY 5 MINUTES AGO',
    windowNight: 'NEON SPRAY BAY\nOPEN ALL NIGHT',
    streetLifePrefabs: ['bench', 'barrel', 'street-lamp'],
  },
};

export interface ShopFrontsHandle {
  /** Call every frame with 0 = noon .. 1 = deep night: swaps the window display (only redraws on a change). */
  update(night: number): void;
  /** One sign object per shop (null only when the shop's site was not given). The street-presence test checks these. */
  readonly signs: Record<ShopId, THREE.Object3D | null>;
  /** Street-life objects per shop (queue, loiterer, van): at least one each. */
  readonly life: Record<ShopId, THREE.Object3D[]>;
}

/** World anchor of each front: a point on the pavement in front of the door, yaw facing the street. */
export type ShopFrontSites = Record<ShopId, { x: number; z: number; yaw: number; y: number }>;

/** Sign board size (metres) and window card size. */
const SIGN_W = 1.9;
const SIGN_H = 0.5;
const CARD_W = 1.4;
const CARD_H = 0.8;
/** The sign stands this far to the side of the door (local +x). */
const SIGN_SIDE = 1.2;
/** The window card stands this far to the other side (local -x), on a crate stand. */
const WINDOW_SIDE = -1.2;

/** A canvas for a sign or card, or null without a DOM (the meshes are still built, just untextured). */
function makeCanvas(w: number, h: number): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  // paint() sizes everything from the canvas, so a phone's half-scale canvas (canvasMemory.ts) paints the same picture.
  c.width = Math.max(1, Math.round(w * TEXT_CANVAS_SCALE));
  c.height = Math.max(1, Math.round(h * TEXT_CANVAS_SCALE));
  return c;
}

/** Paint `lines` centred on `canvas` over a dark board, each line shrunk to fit. */
function paint(canvas: HTMLCanvasElement | null, lines: readonly string[]): void {
  const ctx = canvas?.getContext('2d');
  if (!canvas || !ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  ctx.fillStyle = '#1a1008';
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const step = h / (lines.length + 0.6);
  lines.forEach((line, i) => {
    let size = Math.floor(step * (i === 0 ? 0.8 : 0.5));
    ctx.font = `bold ${size}px system-ui, sans-serif`;
    while (ctx.measureText(line).width > w * 0.92 && size > 12) {
      size -= 4;
      ctx.font = `bold ${size}px system-ui, sans-serif`;
    }
    const y = h * ((i + 0.5) / lines.length);
    ctx.lineWidth = Math.max(4, size * 0.14);
    ctx.strokeStyle = '#000000';
    ctx.strokeText(line, w / 2, y);
    ctx.fillStyle = i === 0 ? '#ffe08a' : '#ffffff';
    ctx.fillText(line, w / 2, y);
  });
}

/** Split a two-line display string ('A\nB') into its lines. */
function lines(text: string): string[] {
  return text.split('\n');
}

/** A flat, decal-layered text plane (dark board, painted lines). Untextured without a DOM. */
function textPlane(canvas: HTMLCanvasElement | null, w: number, h: number): { mesh: THREE.Mesh; tex: THREE.CanvasTexture | null } {
  const tex = canvas ? new THREE.CanvasTexture(canvas) : null;
  if (tex) tex.colorSpace = THREE.SRGBColorSpace;
  const mat = flatLayer(
    new THREE.MeshBasicMaterial(tex ? { map: tex, transparent: true, depthWrite: false } : { color: 0x1a1008 }),
    LAYER.decal,
  );
  return { mesh: new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat), tex };
}

/** A prefab instance, or null when the id does not resolve (the caller skips it). */
function prefab(id: string): THREE.Group | null {
  if (!getPrefab(id)) return null;
  const g = buildPrefab(id);
  g.traverse((o) => {
    if (o instanceof THREE.Mesh) { o.castShadow = true; o.receiveShadow = true; }
  });
  return g;
}

interface WindowCard {
  front: ShopFront;
  canvas: HTMLCanvasElement | null;
  tex: THREE.CanvasTexture | null;
  state: 'day' | 'night';
}

export function buildShopFronts(scene: THREE.Scene, sites: ShopFrontSites): ShopFrontsHandle {
  const root = new THREE.Group();
  root.name = 'shop-fronts';
  scene.add(root);

  const signs = {} as Record<ShopId, THREE.Object3D | null>;
  const life = {} as Record<ShopId, THREE.Object3D[]>;
  const cards: WindowCard[] = [];

  for (const id of SHOP_IDS) {
    const front = SHOP_FRONTS[id];
    const site = sites[id];
    signs[id] = null;
    life[id] = [];
    if (!site) continue;

    const group = new THREE.Group();
    group.name = `shop-front-${id}`;
    group.position.set(site.x, site.y, site.z);
    group.rotation.y = site.yaw;
    root.add(group);

    // The sign: a board prefab (wooden wall sign, else the neon sign) with the painted sign text on its face.
    const sign = new THREE.Group();
    sign.name = `shop-sign-${id}`;
    sign.position.set(SIGN_SIDE, 0, 0);
    const board = prefab('wooden-wall-sign') ?? prefab('neon-sign');
    if (board) sign.add(board);
    const signCanvas = makeCanvas(1024, 280);
    paint(signCanvas, lines(front.signText));
    const signTex = signCanvas ? new THREE.CanvasTexture(signCanvas) : null;
    if (signTex) { signTex.colorSpace = THREE.SRGBColorSpace; releaseCanvasAfterUpload(signTex); } // painted once; the window cards are repainted, so they keep theirs
    const signMat = flatLayer(
      new THREE.MeshBasicMaterial(signTex ? { map: signTex, transparent: true, depthWrite: false } : { color: 0x1a1008 }),
      LAYER.decal,
    );
    const signPlane = new THREE.Mesh(new THREE.PlaneGeometry(SIGN_W, SIGN_H), signMat);
    signPlane.position.set(0, 2.3, 0.12);
    sign.add(signPlane);
    group.add(sign);
    signs[id] = sign;

    // The window card: a crate stand at the window, the card standing on its lid.
    const stand = prefab('crate');
    if (stand) {
      stand.position.set(WINDOW_SIDE, 0, 0);
      group.add(stand);
    }
    const cardCanvas = makeCanvas(700, 400);
    const { mesh: cardPlane, tex: cardTex } = textPlane(cardCanvas, CARD_W, CARD_H);
    cardPlane.position.set(WINDOW_SIDE, 0.8 + CARD_H / 2, 0.12);
    group.add(cardPlane);
    const card: WindowCard = { front, canvas: cardCanvas, tex: cardTex, state: 'day' };
    paint(cardCanvas, lines(front.windowDay));
    if (cardTex) cardTex.needsUpdate = true;
    cards.push(card);

    // Street life: up to two prefabs from the front's list, set on the pavement near the door.
    const spots: [number, number][] = [[-0.9, 1.6], [0.9, 1.9]];
    front.streetLifePrefabs.slice(0, spots.length).forEach((pid, i) => {
      const obj = prefab(pid);
      if (!obj) return;
      const [sx, sz] = spots[i];
      obj.position.set(sx, 0, sz);
      obj.rotation.y = i * 0.7;
      group.add(obj);
      life[id].push(obj);
    });
  }

  return {
    update(night: number): void {
      const state = night > 0.5 ? 'night' : 'day';
      for (const card of cards) {
        if (card.state === state) continue;
        card.state = state;
        paint(card.canvas, lines(state === 'night' ? card.front.windowNight : card.front.windowDay));
        if (card.tex) card.tex.needsUpdate = true;
      }
    },
    signs,
    life,
  };
}
