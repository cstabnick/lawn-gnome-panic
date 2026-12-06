import Phaser from 'phaser';
import { COLORS, DRIFTERS, MAP_H, MAP_W, PATH_POINTS, PATH_WIDTH, SCENES, TEX, TOWERS, TOWER_KINDS, TOWER_RADIUS, type TowerKind } from '../config';
import { pointAt, distanceToPath } from '../sim/path';
import { canPlace, createWorld, placeTower, sellTower, startWave, step, upgradeTower } from '../sim/sim';
import type { SimEvent, World } from '../sim/types';
import { createHud, type Hud, type HudCallbacks } from '../hud';
import { playEvents, playUi } from '../audio';
import { createGameAchievements, type GameAchievements } from '../achievements';

/** One achievements tracker per page: scene restarts reuse it. */
let ach: GameAchievements | null = null;

const FLOWER_COLORS = [0xffeb3b, 0xf48fb1, 0xffffff];
const SHED_X = 250;
const SHED_Y = 680;

export class GameScene extends Phaser.Scene {
  constructor() { super(SCENES.game); }

  private world!: World;
  private buildKind: TowerKind | null = null;
  private selectedId: number | null = null;
  private fast = false;
  private pending: SimEvent[] = [];
  private hud!: Hud;
  private achievements!: GameAchievements;

  private drifterSprites = new Map<number, Phaser.GameObjects.Image>();
  private towerSprites = new Map<number, Phaser.GameObjects.Image>();
  private projectileSprites = new Map<number, Phaser.GameObjects.Image>();

  private rangeGfx!: Phaser.GameObjects.Graphics;
  private ghost!: Phaser.GameObjects.Image;
  /** Pointer position on the map, or null until the pointer has been seen. */
  private ghostX: number | null = null;
  private ghostY: number | null = null;

  private popEmitter!: Phaser.GameObjects.Particles.ParticleEmitter;

  create(): void {
    this.world = createWorld();
    this.buildKind = null;
    this.selectedId = null;
    this.fast = false;
    this.pending = [];
    this.drifterSprites = new Map();
    this.towerSprites = new Map();
    this.projectileSprites = new Map();
    this.ghostX = null;
    this.ghostY = null;

    this.drawBackground();

    this.rangeGfx = this.add.graphics().setDepth(5);
    this.ghost = this.add.image(0, 0, TEX.tower('flicker')).setDepth(6).setAlpha(0.6).setVisible(false);
    this.popEmitter = this.add.particles(0, 0, TEX.spark, {
      speed: { min: 60, max: 200 },
      lifespan: 350,
      scale: { start: 1, end: 0 },
      emitting: false,
    });

    const ui = document.getElementById('ui')!;
    const callbacks: HudCallbacks = {
      selectBuild: (kind) => { playUi(); this.buildKind = kind; this.selectedId = null; },
      startWave: () => { playUi(); this.pending.push(...startWave(this.world)); },
      toggleSpeed: () => { playUi(); this.fast = !this.fast; },
      upgradeSelected: () => { playUi(); this.upgradeSelected(); },
      sellSelected: () => { playUi(); this.sellSelected(); },
      deselect: () => { playUi(); this.selectedId = null; },
      restart: () => { playUi(); this.scene.restart(); },
    };
    this.hud = createHud(ui, callbacks);
    ach ??= createGameAchievements(ui);
    this.achievements = ach;

    const onMove = (p: Phaser.Input.Pointer): void => {
      this.ghostX = p.worldX;
      this.ghostY = p.worldY;
    };
    const onDown = (p: Phaser.Input.Pointer): void => this.onPointerDown(p);
    const onKey = (e: KeyboardEvent): void => this.onKey(e);
    this.input.on('pointermove', onMove);
    this.input.on('pointerdown', onDown);
    this.input.keyboard?.on('keydown', onKey);

    this.events.once('shutdown', () => {
      this.input.off('pointermove', onMove);
      this.input.off('pointerdown', onDown);
      this.input.keyboard?.off('keydown', onKey);
      this.hud.destroy();
    });
  }

  update(time: number, delta: number): void {
    const dt = Math.min(delta, 100);
    const events = [...this.pending, ...step(this.world, this.fast ? dt * 2 : dt)];
    this.pending = [];

    playEvents(events);
    this.achievements.handle(events, this.world);
    this.spawnEffects(events);
    this.syncSprites(time);

    if (this.selectedId !== null && !this.world.towers.some((t) => t.id === this.selectedId)) {
      this.selectedId = null;
    }
    this.drawRanges();
    this.hud.update({
      world: this.world,
      buildKind: this.buildKind,
      selectedTowerId: this.selectedId,
      fast: this.fast,
    });
  }

  // ---------- Background ----------

  private drawBackground(): void {
    const g = this.add.graphics().setDepth(0);
    for (let x = 0; x < MAP_W; x += 40) {
      g.fillStyle((x / 40) % 2 === 0 ? COLORS.grassA : COLORS.grassB, 1);
      g.fillRect(x, 0, 40, MAP_H);
    }
    for (let i = 0; i < 60; i++) {
      const x = Math.random() * MAP_W;
      const y = Math.random() * MAP_H;
      if (distanceToPath(x, y) < PATH_WIDTH / 2 + 8) continue;
      g.fillStyle(FLOWER_COLORS[i % FLOWER_COLORS.length], 1);
      g.fillCircle(x, y, 2.5);
    }

    // Path: edges first, then the path itself, so joins never show the edge through the path.
    const strokes: Array<[number, number]> = [[PATH_WIDTH + 6, COLORS.pathEdge], [PATH_WIDTH, COLORS.path]];
    for (const [width, color] of strokes) {
      g.lineStyle(width, color, 1);
      for (let i = 0; i < PATH_POINTS.length - 1; i++) {
        const a = PATH_POINTS[i];
        const b = PATH_POINTS[i + 1];
        g.lineBetween(a.x, a.y, b.x, b.y);
      }
      g.fillStyle(color, 1);
      for (const p of PATH_POINTS) g.fillCircle(p.x, p.y, width / 2);
    }

    this.add.image(SHED_X, SHED_Y, TEX.shed).setDepth(1);
  }

  // ---------- Effects ----------

  private spawnEffects(events: readonly SimEvent[]): void {
    for (const e of events) {
      if (e.type === 'pop') {
        this.popEmitter.setParticleTint(DRIFTERS[e.tier].color);
        this.popEmitter.explode(6, e.x, e.y);
      } else if (e.type === 'splash') {
        this.ring(e.x, e.y, e.radius, 0xffcc80, 0.35, 4, 320);
      } else if (e.type === 'soak') {
        this.ring(e.x, e.y, e.radius, 0x64b5f6, 0.15, 2, 400);
      }
    }
  }

  /** An expanding, fading circle that destroys itself. */
  private ring(x: number, y: number, radius: number, color: number, fillAlpha: number, lineWidth: number, duration: number): void {
    const g = this.add.graphics({ x, y }).setDepth(4);
    g.fillStyle(color, fillAlpha);
    g.fillCircle(0, 0, radius);
    g.lineStyle(lineWidth, color, 0.9);
    g.strokeCircle(0, 0, radius);
    g.setScale(0.3);
    this.tweens.add({
      targets: g,
      scale: 1,
      alpha: 0,
      duration,
      onComplete: () => g.destroy(),
    });
  }

  // ---------- Sprites ----------

  private syncSprites(time: number): void {
    const w = this.world;

    const seenD = new Set<number>();
    for (const d of w.drifters) {
      seenD.add(d.id);
      const key = TEX.drifter(d.tier);
      let img = this.drifterSprites.get(d.id);
      if (!img) {
        img = this.add.image(0, 0, key).setDepth(2);
        this.drifterSprites.set(d.id, img);
      } else if (img.texture.key !== key) {
        img.setTexture(key);
      }
      const p = pointAt(d.dist);
      img.setPosition(p.x, p.y + Math.sin(time / 200 + d.id) * 2);
      if (w.timeMs < d.slowUntilMs) img.setTint(0x99ddff);
      else img.clearTint();
    }
    this.removeMissing(this.drifterSprites, seenD);

    const seenT = new Set<number>();
    for (const t of w.towers) {
      seenT.add(t.id);
      let img = this.towerSprites.get(t.id);
      if (!img) {
        img = this.add.image(t.x, t.y, TEX.tower(t.kind)).setDepth(3);
        this.towerSprites.set(t.id, img);
      }
      img.setPosition(t.x, t.y);
      img.setRotation(t.angle + Math.PI / 2);
      img.setScale(1 + t.level * 0.1);
    }
    this.removeMissing(this.towerSprites, seenT);

    const seenP = new Set<number>();
    for (const p of w.projectiles) {
      seenP.add(p.id);
      let img = this.projectileSprites.get(p.id);
      if (!img) {
        img = this.add.image(p.x, p.y, TEX[p.kind]).setDepth(4);
        this.projectileSprites.set(p.id, img);
      }
      img.setPosition(p.x, p.y);
      img.setRotation(Math.atan2(p.vy, p.vx));
    }
    this.removeMissing(this.projectileSprites, seenP);
  }

  private removeMissing(map: Map<number, Phaser.GameObjects.Image>, seen: Set<number>): void {
    for (const [id, img] of map) {
      if (!seen.has(id)) {
        img.destroy();
        map.delete(id);
      }
    }
  }

  // ---------- Range rings and placement ghost ----------

  private drawRanges(): void {
    const g = this.rangeGfx;
    g.clear();

    if (this.selectedId !== null) {
      const t = this.world.towers.find((x) => x.id === this.selectedId);
      if (t) {
        const range = TOWERS[t.kind].levels[t.level].range;
        g.fillStyle(COLORS.rangeOk, 0.25);
        g.fillCircle(t.x, t.y, range);
        g.lineStyle(2, COLORS.rangeOk, 0.7);
        g.strokeCircle(t.x, t.y, range);
      }
    }

    if (this.buildKind && this.ghostX !== null && this.ghostY !== null) {
      const kind = this.buildKind;
      const x = this.ghostX;
      const y = this.ghostY;
      const ok = canPlace(this.world, kind, x, y);
      const color = ok ? COLORS.rangeOk : COLORS.rangeBad;
      const range = TOWERS[kind].levels[0].range;
      g.fillStyle(color, 0.2);
      g.fillCircle(x, y, range);
      g.lineStyle(2, color, 0.8);
      g.strokeCircle(x, y, range);

      if (this.ghost.texture.key !== TEX.tower(kind)) this.ghost.setTexture(TEX.tower(kind));
      this.ghost.setPosition(x, y).setRotation(0).setScale(1).setVisible(true);
    } else {
      this.ghost.setVisible(false);
    }
  }

  // ---------- Input ----------

  private towerAt(x: number, y: number): { id: number } | undefined {
    let best: { id: number } | undefined;
    let bestD = TOWER_RADIUS;
    for (const t of this.world.towers) {
      const d = Math.hypot(t.x - x, t.y - y);
      if (d <= bestD) {
        bestD = d;
        best = t;
      }
    }
    return best;
  }

  private onPointerDown(p: Phaser.Input.Pointer): void {
    const x = p.worldX;
    const y = p.worldY;

    if (this.buildKind) {
      // Touch has no hover: a tap both moves the ghost and tries to place.
      this.ghostX = x;
      this.ghostY = y;
      const kind = this.buildKind;
      if (canPlace(this.world, kind, x, y)) {
        this.pending.push(...placeTower(this.world, kind, x, y));
        const shift = (p.event as MouseEvent | undefined)?.shiftKey ?? false;
        if (!shift) this.buildKind = null;
      }
      return;
    }

    const hit = this.towerAt(x, y);
    this.selectedId = hit ? hit.id : null;
  }

  private onKey(e: KeyboardEvent): void {
    const key = e.key;
    if (key >= '1' && key <= '4') {
      const kind = TOWER_KINDS[Number(key) - 1];
      if (kind) {
        this.buildKind = kind;
        this.selectedId = null;
      }
    } else if (key === ' ' || e.code === 'Space') {
      e.preventDefault();
      this.pending.push(...startWave(this.world));
    } else if (key === 'Escape') {
      if (this.buildKind) this.buildKind = null;
      else this.selectedId = null;
    } else if (key === 'u' || key === 'U') {
      this.upgradeSelected();
    } else if (key === 's' || key === 'S') {
      this.sellSelected();
    }
  }

  private upgradeSelected(): void {
    if (this.selectedId !== null) this.pending.push(...upgradeTower(this.world, this.selectedId));
  }

  private sellSelected(): void {
    if (this.selectedId === null) return;
    this.pending.push(...sellTower(this.world, this.selectedId));
    this.selectedId = null;
  }
}
