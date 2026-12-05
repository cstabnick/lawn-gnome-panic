// Build ghost and builder tags: the piece being placed (green or red, see-through, following the aim) and a "Built by"
// tag over shared pieces near the carrier. The preview is built by the same functions as the placed pieces.
import * as THREE from 'three';
import { LAYER, flatLayer } from '@lawn/depth';
import type { ViewCtx, ViewSystem } from './types';
import type { Ghost, Piece, PieceKind, Vec3 } from '../types';
import { PIECES } from '../config';
import { buildFixedPiece } from './pieceMeshes';
import { buildLinePiece } from './pieceLines';

// Local constants (not in config.ts).
const GREEN = 0x40d060;
const RED = 0xe04040;
const GHOST_OPACITY = 0.45;
const RING_OPACITY = 0.8;
const SNAP = 0.05;            // m: the preview is rebuilt only when its anchors move by this much; else it slides
const RING_IN = 0.35;
const RING_OUT = 0.45;
const RING_LIFT = 0.02;
const TAG_RANGE = 6;          // m from the carrier (xz)
const TAG_MAX = 4;
const TAG_LIFT = 1.6;         // m above the piece anchor
const TAG_W = 1.4;            // world size of a tag
const TAG_H = 0.35;
const LINE: ReadonlySet<PieceKind> = new Set(['rope', 'ropeBridge', 'zip']);

const snap = (v: number): number => Math.round(v / SNAP) * SNAP;
const snapV = (v: Vec3): Vec3 => [snap(v[0]), snap(v[1]), snap(v[2])];
const anchorOf = (p: Piece): Vec3 => (p.b ? [(p.a[0] + p.b[0]) / 2, (p.a[1] + p.b[1]) / 2, (p.a[2] + p.b[2]) / 2] : p.a);

interface Tag { sprite: THREE.Sprite; canvas: HTMLCanvasElement; tex: THREE.CanvasTexture; key: string }

function makeTag(): Tag {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const tex = new THREE.CanvasTexture(canvas);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  sprite.scale.set(TAG_W, TAG_H, 1);
  sprite.visible = false;
  return { sprite, canvas, tex, key: '' };
}

function drawTag(tag: Tag, name: string, tips: number): void {
  const g = tag.canvas.getContext('2d');
  if (!g) return;
  g.clearRect(0, 0, 512, 128);
  g.fillStyle = 'rgba(30, 24, 18, 0.72)';
  g.fillRect(4, 4, 504, 120);
  g.fillStyle = '#f4ecd8';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = 'bold 44px sans-serif';
  g.fillText(`Built by ${name}`, 256, 44, 480);
  g.font = '40px sans-serif';
  g.fillText(`\u{1F3A9} ${tips}`, 256, 94, 480);
  tag.tex.needsUpdate = true;
}

export function createGhost(v: ViewCtx): ViewSystem {
  const root = new THREE.Group();
  root.name = 'ghost';
  root.visible = false;
  v.scene.add(root);
  const tagRoot = new THREE.Group();
  tagRoot.name = 'builderTags';
  v.scene.add(tagRoot);

  // One shared material for every mesh of the preview; its colour follows ok/red.
  const mat = new THREE.MeshBasicMaterial({ color: GREEN, transparent: true, opacity: GHOST_OPACITY, depthWrite: false });
  const ringMat = flatLayer(
    new THREE.MeshBasicMaterial({ color: GREEN, transparent: true, opacity: RING_OPACITY, depthWrite: false }),
    LAYER.marker,
  );
  const pieceRoot = new THREE.Group();
  root.add(pieceRoot);
  const ring = new THREE.Mesh(new THREE.RingGeometry(RING_IN, RING_OUT, 40), ringMat);
  ring.rotation.x = -Math.PI / 2;
  root.add(ring);

  const tags: Tag[] = [];
  for (let i = 0; i < TAG_MAX; i++) {
    const tag = makeTag();
    tagRoot.add(tag.sprite);
    tags.push(tag);
  }

  let key = '';
  let piece: THREE.Object3D | null = null;
  let okNow: boolean | null = null;

  function rebuildPiece(g: Ghost): void {
    if (piece) pieceRoot.remove(piece);
    const a = snapV(g.a);
    const p: Piece = {
      id: 'ghost', kind: g.kind, loc: v.terrain.zoneAt(a[0], a[2]), a, rot: g.rot, msg: 0,
      wear: PIECES[g.kind].wear, builtDay: v.sim.world.day, by: v.sim.me, origin: 'mine', tips: 0,
      ...(g.b ? { b: snapV(g.b) } : {}),
    };
    const obj = LINE.has(g.kind) ? buildLinePiece(p, v.terrain, 0) : buildFixedPiece(p, v.terrain);
    obj.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).material = mat;
    });
    pieceRoot.add(obj);
    piece = obj;
  }

  function setOk(ok: boolean): void {
    if (okNow === ok) return;
    okNow = ok;
    const c = ok ? GREEN : RED;
    mat.color.setHex(c);
    ringMat.color.setHex(c);
  }

  function updateTags(): void {
    const c = v.sim.carrier.pos;
    const near: { p: Piece; d: number; an: Vec3 }[] = [];
    for (const p of v.sim.world.pieces) {
      if (p.origin !== 'shared') continue;
      const an = anchorOf(p);
      const d = Math.hypot(an[0] - c[0], an[2] - c[2]);
      if (d <= TAG_RANGE) near.push({ p, d, an });
    }
    near.sort((x, y) => x.d - y.d);
    tags.forEach((tag, i) => {
      const n = near[i];
      tag.sprite.visible = !!n;
      if (!n) return;
      const k = `${n.p.by.name}|${n.p.tips}`;
      if (tag.key !== k) {
        tag.key = k;
        drawTag(tag, n.p.by.name, n.p.tips);
      }
      tag.sprite.position.set(n.an[0], n.an[1] + TAG_LIFT, n.an[2]);
    });
  }

  return {
    update() {
      const g = v.sim.build.ghost;
      root.visible = !!g;
      updateTags();
      if (!g) {
        key = '';
        return;
      }
      const sa = snapV(g.a);
      const sb = g.b ? snapV(g.b) : null;
      const k = `${g.kind}|${g.rot}|${sa}|${sb}`;
      if (k !== key) {
        key = k;
        rebuildPiece(g);
      }
      // The piece is built at the snapped anchors; the group carries the rest of the aim so it follows every frame.
      pieceRoot.position.set(g.a[0] - sa[0], g.a[1] - sa[1], g.a[2] - sa[2]);
      ring.position.set(g.a[0], g.a[1] + RING_LIFT, g.a[2]);
      setOk(g.ok);
    },
  };
}
