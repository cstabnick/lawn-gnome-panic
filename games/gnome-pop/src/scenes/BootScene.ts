import Phaser from 'phaser';
import { getMyGnome } from '@lawn/gnome';
import { DRIFTERS, SCENES, TEX, TOWERS, TOWER_KINDS, type DrifterTier, type TowerKind } from '../config';

const FALLBACK = { hat: 0xd93636, coat: 0x2f64c9, skin: 0xf1c27d, beard: 0xf4f4f4 };

/** Multiply a 0xRRGGBB colour by f (0..1). */
function shade(color: number, f: number): number {
  const r = Math.round(((color >> 16) & 0xff) * f);
  const g = Math.round(((color >> 8) & 0xff) * f);
  const b = Math.round((color & 0xff) * f);
  return (r << 16) | (g << 8) | b;
}

/** A balloon body with a highlight dot and a knot below. Centre (cx, cy), radius r. */
function balloon(g: Phaser.GameObjects.Graphics, cx: number, cy: number, r: number, color: number): void {
  const ry = r * 1.15;
  g.fillStyle(color, 1);
  g.fillEllipse(cx, cy, r * 2, r * 2.3);
  g.fillStyle(shade(color, 0.7), 1);
  g.fillTriangle(cx - r * 0.2, cy + ry - 1, cx + r * 0.2, cy + ry - 1, cx, cy + ry + Math.max(3, r * 0.3));
  g.fillStyle(0xffffff, 0.8);
  g.fillCircle(cx - r * 0.4, cy - r * 0.5, Math.max(1.5, r * 0.2));
}

function drawDrifter(g: Phaser.GameObjects.Graphics, tier: DrifterTier): void {
  if (tier === 5) {
    // Drifter Bunch: five small balloons of different tier colours.
    const spots: Array<[number, number, DrifterTier]> = [
      [16, 17, 0], [40, 17, 1], [28, 29, 2], [16, 41, 3], [40, 41, 4],
    ];
    for (const [x, y, t] of spots) balloon(g, x, y, 9, DRIFTERS[t].color);
    return;
  }
  if (tier === 6) {
    // The Big Float: a big silver-grey balloon with darker stripes.
    const cx = 46;
    const cy = 46;
    const rx = 40;
    const ry = 44;
    g.fillStyle(DRIFTERS[6].color, 1);
    g.fillEllipse(cx, cy, rx * 2, ry * 2);
    g.fillStyle(shade(DRIFTERS[6].color, 0.6), 0.55);
    for (const dx of [-24, -8, 8, 24]) {
      const h = 2 * ry * Math.sqrt(1 - (dx / rx) ** 2) * 0.9;
      g.fillEllipse(cx + dx, cy, 5, h);
    }
    g.fillStyle(shade(DRIFTERS[6].color, 0.7), 1);
    g.fillTriangle(cx - 4, cy + ry - 1, cx + 4, cy + ry - 1, cx, cy + ry + 7);
    g.fillStyle(0xffffff, 0.8);
    g.fillCircle(cx - 16, cy - 20, 4);
    return;
  }
  const r = DRIFTERS[tier].radius;
  balloon(g, r + 2, 4 + 1.15 * r, r, DRIFTERS[tier].color);
}

function drawTower(g: Phaser.GameObjects.Graphics, kind: TowerKind): void {
  const isFlicker = kind === 'flicker';
  const look = isFlicker ? getMyGnome()?.look : undefined;
  const hat = look ? look.hat : TOWERS[kind].color;
  const coat = look ? look.shirt : isFlicker ? FALLBACK.coat : shade(TOWERS[kind].color, 0.6);
  const skin = look ? look.skin : FALLBACK.skin;
  const beard = look ? look.beard : FALLBACK.beard;
  const cx = 22;
  const cy = 22;

  // Tool marks first, so the coat sits over their base.
  if (kind === 'thorn') {
    g.fillStyle(0x2e7d32, 1);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const bx = cx + Math.cos(a) * 14;
      const by = cy + Math.sin(a) * 14;
      const tx = cx + Math.cos(a) * 20;
      const ty = cy + Math.sin(a) * 20;
      const px = -Math.sin(a) * 2.5;
      const py = Math.cos(a) * 2.5;
      g.fillTriangle(bx + px, by + py, bx - px, by - py, tx, ty);
    }
  }
  if (kind === 'sprinkler') {
    g.fillStyle(0x0277bd, 1);
    g.fillRoundedRect(cx + 10, cy - 5, 12, 10, 3);
    g.fillStyle(0x81d4fa, 1);
    g.fillCircle(cx + 21, cy, 2.5);
  }

  g.fillStyle(coat, 1);
  g.fillCircle(cx, cy, 15);
  if (beard !== null) {
    g.fillStyle(beard, 1);
    g.fillCircle(cx, cy + 1, 7);
  }
  g.fillStyle(skin, 1);
  g.fillCircle(cx, cy - 3, 6);
  g.fillStyle(hat, 1);
  g.fillTriangle(cx, 1, cx - 11, 13, cx + 11, 13);

  if (kind === 'lobber') {
    // Acorn held in the hand, at the right of the coat.
    g.fillStyle(0x8d5a2b, 1);
    g.fillEllipse(cx + 16, cy + 2, 6, 7);
    g.fillStyle(0x5d4037, 1);
    g.fillEllipse(cx + 16, cy - 1, 7, 3);
  }
}

function drawPebble(g: Phaser.GameObjects.Graphics): void {
  g.fillStyle(0x9e9e9e, 1);
  g.fillCircle(4, 4, 3.5);
  g.fillStyle(0xe0e0e0, 1);
  g.fillCircle(3, 3, 1);
}

function drawThorn(g: Phaser.GameObjects.Graphics): void {
  g.fillStyle(0x2e5e1e, 1);
  g.fillTriangle(0, 0, 12, 2, 0, 4);
}

function drawAcorn(g: Phaser.GameObjects.Graphics): void {
  g.fillStyle(0x8d5a2b, 1);
  g.fillEllipse(7, 10, 10, 12);
  g.fillStyle(0x5d4037, 1);
  g.fillEllipse(7, 4, 12, 6);
}

function drawShed(g: Phaser.GameObjects.Graphics): void {
  g.fillStyle(0x8d6e4b, 1);
  g.fillRect(6, 24, 58, 36);
  g.fillStyle(0x6b5238, 1);
  for (let y = 30; y < 60; y += 8) g.fillRect(6, y, 58, 2);
  g.fillStyle(0x6b3f2a, 1);
  g.fillTriangle(0, 26, 35, 2, 70, 26);
  g.fillStyle(0x4e342e, 1);
  g.fillRect(29, 40, 12, 20);
}

/** STUB (filled by the view issue): generates every TEX texture, then starts the game. */
export class BootScene extends Phaser.Scene {
  constructor() { super(SCENES.boot); }

  create(): void {
    const g = this.add.graphics();
    const make = (key: string, w: number, h: number, draw: (g: Phaser.GameObjects.Graphics) => void): void => {
      if (this.textures.exists(key)) return;
      g.clear();
      draw(g);
      g.generateTexture(key, w, h);
    };

    for (let tier = 0; tier <= 6; tier++) {
      const t = tier as DrifterTier;
      if (t === 5) make(TEX.drifter(t), 56, 60, (d) => drawDrifter(d, t));
      else if (t === 6) make(TEX.drifter(t), 92, 100, (d) => drawDrifter(d, t));
      else {
        const r = DRIFTERS[t].radius;
        make(TEX.drifter(t), 2 * r + 4, 2.6 * r + 8, (d) => drawDrifter(d, t));
      }
    }
    for (const kind of TOWER_KINDS) make(TEX.tower(kind), 44, 44, (d) => drawTower(d, kind));
    make(TEX.pebble, 8, 8, drawPebble);
    make(TEX.thorn, 12, 4, drawThorn);
    make(TEX.acorn, 14, 16, drawAcorn);
    make(TEX.spark, 6, 6, (d) => { d.fillStyle(0xffffff, 1); d.fillRect(0, 0, 6, 6); });
    make(TEX.shed, 70, 60, drawShed);

    g.destroy();
    this.scene.start(SCENES.game);
  }
}
