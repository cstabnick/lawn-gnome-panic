// Plays a SceneScript (cutscene): gnome and mower actors, camera shots, typewriter subtitles, letterbox,
// title cards, fades, shakes and the mask-removal moment. Tap / Enter advances a line; Esc / Skip ends the scene.
import * as THREE from 'three';
import type { VoiceSpec } from '@lawn/mutter';
import { buildGear, createGnomeModel, type GnomeModel, type PlayerState } from '@lawn/gnome';
import { CAST, castLook, castName, type CastId } from '../cast';
import type { Audio } from '../audio';
import type { InputState, World } from '../types';
import { cellCenter, yawTo } from '../sim/grid';
import { createBossView, type BossView } from '../view/bossView';
import type { Pos, SceneActor, SceneScript, Shot, Step, Subject } from './script';

export interface SceneCtx {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  ui: HTMLElement;
  /** The world of the set (for marks and the stage grid), or null for set 'none'. */
  world: World | null;
  audio: Audio;
  /** Reads input (advancePressed / skipPressed). */
  input: () => InputState;
}

const CHARS_PER_S = 45;
const WALK_SPEED = 2.2;
const GRAVITY = 9.8;
const SPLASH_LIFE = 1.2;
const SPLASH_COUNT = 8;
const MOWER_NAME = 'Metal Gnome';
const MOWER_COLOR = '#c62828';
const MOWER_VOICE: VoiceSpec = { hz: 60, speed: 0.8, wave: 'saw' };
const MOWER_HEAD = 3.8;
const GNOME_HEAD = 2.8;
const INK = '#f4f1e6';

const clamp01 = (x: number): number => Math.min(1, Math.max(0, x));
const smooth = (p: number): number => p * p * (3 - 2 * p);
/** 0 before a, 1 after b, linear in between. */
const seg = (t: number, a: number, b: number): number => clamp01((t - a) / (b - a));
/** Outward side of an arm pivot: +1 for an arm on +x, -1 for one on -x. */
const sideOf = (arm: THREE.Object3D, fallback: number): number =>
  arm.position.x === 0 ? fallback : Math.sign(arm.position.x);
/** Hat spring: 0 -> 1.15 -> 1 over the unit interval. */
const springScale = (p: number): number => (p < 0.6 ? 1.15 * (p / 0.6) : 1.15 - 0.15 * ((p - 0.6) / 0.4));

/** Resolves a Pos to [x, z] in world units. Marks are StageDef cells, read at the cell centre. */
export function resolvePos(pos: Pos, world: World | null): [number, number] {
  if (typeof pos !== 'string') return [pos[0], pos[1]];
  const name = pos.startsWith('mark:') ? pos.slice(5) : pos;
  const cell = world?.stage.marks[name];
  if (!world || !cell) {
    console.warn(`hedge-protocol director: unknown mark "${pos}"`);
    return [0, 0];
  }
  const c = cellCenter(cell);
  return [c.x, c.z];
}

/** How long a subtitle line stays up after it is typed: the voice length, or a reading time for longer text. */
export function lineHoldSeconds(text: string, voiceSeconds: number): number {
  return Math.max(voiceSeconds, 1.2 + text.length / 22);
}

/** Per-frame overrides for the arm and rig rotations, set by gestures and the unmask. Cleared when they end. */
interface Pose {
  rigX?: number;
  lx?: number;
  lz?: number;
  rx?: number;
  rz?: number;
}

interface Actor {
  id: string;
  cast: CastId | 'mower';
  name: string;
  voice: VoiceSpec;
  color: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  vx: number;
  vz: number;
  visible: boolean;
  /** Height of the head above the feet, for marks. */
  top: number;
  state: PlayerState;
  model?: GnomeModel;
  boss?: BossView;
  masked: boolean;
  hat?: THREE.Object3D;
  mask?: THREE.Object3D;
  maskBaseY: number;
  maskMats: THREE.Material[];
  pose: Pose;
  sprite?: THREE.Sprite;
}

interface Task {
  dur: number;
  t: number;
  fn: (t: number, p: number) => void;
  done: () => void;
}

interface Waiter {
  test: (dt: number) => boolean;
  done: () => void;
}

interface Particle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
}

function el(tag: string, css: string, text?: string): HTMLElement {
  const node = document.createElement(tag);
  node.style.cssText = css;
  if (text !== undefined) node.textContent = text;
  return node;
}

function markSprite(symbol: '!' | '?'): THREE.Sprite | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const g = canvas.getContext('2d');
  if (!g) return null;
  g.fillStyle = symbol === '!' ? '#e53935' : '#ff9800';
  g.beginPath();
  g.arc(64, 64, 58, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#ffffff';
  g.font = 'bold 92px sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(symbol, 64, 70);
  const map = new THREE.CanvasTexture(canvas);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthTest: false }));
  sprite.scale.set(0.9, 0.9, 1);
  sprite.renderOrder = 10;
  return sprite;
}

class Director {
  private readonly ctx: SceneCtx;
  private readonly script: SceneScript;
  private readonly root: HTMLElement;
  private readonly fadeEl: HTMLElement;
  private readonly actors = new Map<string, Actor>();
  private readonly tasks = new Set<Task>();
  private readonly whens = new Set<Waiter>();
  private readonly particles: Particle[] = [];
  private readonly splashGeo = new THREE.SphereGeometry(0.08, 6, 4);
  private readonly splashMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  private shot: Shot | null = null;
  private shotT = 0;
  private shakeT = 0;
  private shakeDur = 0;
  private shakeAmp = 0;
  private fadeOpacity = 0;
  private advance = false;
  private ended = false;
  private finished = false;
  private rafId = 0;
  private last = 0;

  constructor(ctx: SceneCtx, script: SceneScript) {
    this.ctx = ctx;
    this.script = script;
    this.root = el('div',
      'position:fixed;inset:0;pointer-events:none;overflow:hidden;z-index:60;font-family:ui-monospace,Menlo,Consolas,monospace;');
    this.fadeEl = el('div', 'position:absolute;inset:0;background:#000;opacity:0;pointer-events:none;');
    this.root.appendChild(this.fadeEl);
    ctx.ui.appendChild(this.root);
  }

  async play(): Promise<void> {
    if (wantsLetterbox(this.script)) this.buildLetterbox();
    if (!this.ctx.ui.querySelector('[data-hedge-input]')) this.buildSkipButton();
    for (const def of this.script.actors) this.actors.set(def.id, this.makeActor(def));
    if (typeof requestAnimationFrame === 'function') this.rafId = requestAnimationFrame(this.loop);
    else this.flush();
    try {
      for (const step of this.script.steps) {
        if (this.ended) break;
        await this.run(step);
      }
    } finally {
      this.finish();
    }
  }

  // -------------------------------------------------------------------------------------------------------------------
  // Set-up

  private buildLetterbox(): void {
    const top = el('div', 'position:absolute;left:0;right:0;top:0;height:12vh;background:#000;transform:translateY(-100%);');
    const bottom = el('div', 'position:absolute;left:0;right:0;bottom:0;height:12vh;background:#000;transform:translateY(100%);');
    this.root.append(top, bottom);
    void this.anim(0.4, (_t, p) => {
      top.style.transform = `translateY(${-(1 - p) * 100}%)`;
      bottom.style.transform = `translateY(${(1 - p) * 100}%)`;
    });
  }

  private buildSkipButton(): void {
    const btn = el('button',
      'position:absolute;top:calc(env(safe-area-inset-top) + 12px);right:calc(env(safe-area-inset-right) + 12px);' +
      'height:44px;min-width:44px;padding:0 14px;pointer-events:auto;border:1px solid #f4f1e6;border-radius:6px;' +
      'background:rgba(0,0,0,0.6);color:#f4f1e6;font:600 14px ui-monospace,Menlo,Consolas,monospace;cursor:pointer;',
      'Skip ▶▶');
    btn.setAttribute('type', 'button');
    btn.addEventListener('pointerdown', (e) => e.stopPropagation());
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.skipNow();
    });
    this.root.appendChild(btn);
  }

  private makeActor(def: SceneActor): Actor {
    const isMower = def.cast === 'mower';
    const [x, z] = resolvePos(def.at, this.ctx.world);
    const a: Actor = {
      id: def.id,
      cast: def.cast,
      name: isMower ? MOWER_NAME : castName(def.cast as CastId),
      voice: isMower ? MOWER_VOICE : CAST[def.cast as CastId].voice,
      color: isMower ? MOWER_COLOR : CAST[def.cast as CastId].color,
      x, y: 0, z,
      yaw: def.yaw ?? 0,
      vx: 0, vz: 0,
      visible: !def.hidden,
      top: isMower ? MOWER_HEAD : GNOME_HEAD,
      state: { position: new THREE.Vector3(), velocity: new THREE.Vector3(), facing: 0, grounded: true, jumpsUsed: 0 },
      masked: false,
      maskBaseY: 0,
      maskMats: [],
      pose: {},
    };

    if (isMower) {
      a.boss = createBossView(this.ctx.scene);
      a.boss.object.visible = a.visible;
      return a;
    }

    const cast = def.cast as CastId;
    const model = createGnomeModel(castLook(cast));
    a.model = model;
    this.ctx.scene.add(model.object);
    const box = new THREE.Box3().setFromObject(model.object);
    if (!box.isEmpty()) a.top = box.max.y;
    a.hat = model.hat;

    if (def.masked) {
      a.masked = true;
      if (model.hat) model.hat.visible = false;
      let mask: THREE.Object3D | undefined;
      try {
        mask = buildGear('head', 'hp-balaclava');
        model.rig.add(mask);
      } catch (err) {
        console.warn('hedge-protocol director: hp-balaclava missing, using a plain cap', err);
        mask = undefined;
      }
      if (!mask) {
        const cap = new THREE.Mesh(
          new THREE.SphereGeometry(0.34, 14, 10),
          new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 0.9 }),
        );
        cap.position.set(0, a.top - 0.35, 0);
        model.object.add(cap);
        mask = cap;
      }
      a.mask = mask;
      a.maskBaseY = mask.position.y;
    } else {
      const gear = CAST[cast].gear ?? {};
      if (gear.head) {
        try {
          model.rig.add(buildGear('head', gear.head));
          if (model.hat) model.hat.visible = false;
        } catch (err) {
          console.warn(`hedge-protocol director: gear ${gear.head} failed`, err);
        }
      }
    }
    const hand = CAST[cast].gear?.hand;
    if (hand) {
      try {
        model.arms.right.add(buildGear('hand', hand));
      } catch (err) {
        console.warn(`hedge-protocol director: gear ${hand} failed`, err);
      }
    }
    model.object.visible = a.visible;
    return a;
  }

  // -------------------------------------------------------------------------------------------------------------------
  // Timing primitives. Every wait is a task or a waiter that the frame loop drives; flush() ends them all.

  private anim(dur: number, fn: (t: number, p: number) => void): Promise<void> {
    if (this.ended) return Promise.resolve();
    return new Promise<void>((resolve) => {
      this.tasks.add({ dur, t: 0, fn, done: () => resolve() });
    });
  }

  private wait(s: number): Promise<void> {
    return this.anim(s, () => {});
  }

  private when(test: (dt: number) => boolean): Promise<void> {
    if (this.ended) return Promise.resolve();
    return new Promise<void>((resolve) => {
      this.whens.add({ test, done: () => resolve() });
    });
  }

  /** Ends every wait at once, with each animation at its final value. */
  private flush(): void {
    if (this.ended) return;
    this.ended = true;
    for (const task of [...this.tasks]) {
      task.fn(task.dur, 1);
      task.done();
    }
    this.tasks.clear();
    for (const w of [...this.whens]) w.done();
    this.whens.clear();
  }

  private skipNow(): void {
    this.flush();
  }

  private readonly loop = (now: number): void => {
    this.rafId = 0;
    if (this.finished) return;
    const dt = this.last ? Math.min(0.1, (now - this.last) / 1000) : 0.016;
    this.last = now;

    const input = this.ctx.input();
    this.advance = input.advancePressed;
    if (input.skipPressed) this.skipNow();

    for (const task of [...this.tasks]) {
      task.t += dt;
      const p = task.dur <= 0 ? 1 : Math.min(1, task.t / task.dur);
      task.fn(Math.min(task.t, task.dur), p);
      if (p >= 1) {
        this.tasks.delete(task);
        task.done();
      }
    }
    for (const w of [...this.whens]) {
      if (w.test(dt)) {
        this.whens.delete(w);
        w.done();
      }
    }

    this.updateActors(dt);
    this.updateParticles(dt);
    this.updateCamera(dt);
    this.rafId = requestAnimationFrame(this.loop);
  };

  private finish(): void {
    this.flush();
    this.finished = true;
    if (this.rafId && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(this.rafId);
    this.rafId = 0;
    this.ctx.audio.stopVoice();
    for (const a of this.actors.values()) {
      if (a.model) this.ctx.scene.remove(a.model.object);
      a.boss?.dispose();
      if (a.sprite) {
        this.ctx.scene.remove(a.sprite);
        a.sprite.material.map?.dispose();
        a.sprite.material.dispose();
      }
      for (const m of a.maskMats) m.dispose();
    }
    this.actors.clear();
    for (const p of this.particles) this.ctx.scene.remove(p.mesh);
    this.particles.length = 0;
    this.splashGeo.dispose();
    this.splashMat.dispose();
    this.root.remove();
  }

  // -------------------------------------------------------------------------------------------------------------------
  // Per-frame updates

  private updateActors(dt: number): void {
    for (const a of this.actors.values()) {
      if (a.model) {
        a.state.position.set(a.x, a.y, a.z);
        a.state.velocity.set(a.vx, 0, a.vz);
        a.state.facing = a.yaw;
        a.model.update(a.state, dt);
        this.applyPose(a);
        a.model.object.visible = a.visible;
      } else if (a.boss) {
        a.boss.object.position.set(a.x, 0, a.z);
        a.boss.object.rotation.y = a.yaw;
        a.boss.object.visible = a.visible;
      }
      if (a.sprite) a.sprite.position.set(a.x, a.y + a.top + 0.5, a.z);
    }
  }

  private applyPose(a: Actor): void {
    const m = a.model;
    if (!m) return;
    const p = a.pose;
    if (p.rigX !== undefined) m.rig.rotation.x = p.rigX;
    if (p.lx !== undefined) m.arms.left.rotation.x = p.lx;
    if (p.lz !== undefined) m.arms.left.rotation.z = p.lz;
    if (p.rx !== undefined) m.arms.right.rotation.x = p.rx;
    if (p.rz !== undefined) m.arms.right.rotation.z = p.rz;
  }

  /** Drops the overrides and zeroes the joints they touched, so the model's own animation takes over. */
  private clearPose(a: Actor): void {
    const m = a.model;
    if (m) {
      m.rig.rotation.x = 0;
      m.arms.left.rotation.x = 0;
      m.arms.left.rotation.z = 0;
      m.arms.right.rotation.x = 0;
      m.arms.right.rotation.z = 0;
    }
    a.pose = {};
  }

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      p.vy -= GRAVITY * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      if (p.life >= SPLASH_LIFE) {
        this.ctx.scene.remove(p.mesh);
        this.particles.splice(i, 1);
      }
    }
  }

  private updateCamera(dt: number): void {
    const shot = this.shot;
    if (!shot) return;
    this.shotT += dt;
    const cam = this.ctx.camera;
    let px = 0, py = 0, pz = 0, lx = 0, ly = 0, lz = 0;

    if (shot.kind === 'game') {
      const p = this.playerPos();
      px = p.x; py = p.y + 12; pz = p.z + 6.5;
      lx = p.x; ly = p.y + 0.6; lz = p.z;
    } else {
      const base = this.subjectPos(shot.at);
      const lookH = shot.lookHeight ?? 0.6;
      lx = base.x; ly = base.y + lookH; lz = base.z;
      if (shot.kind === 'cut') {
        px = base.x + shot.offset[0]; py = base.y + shot.offset[1]; pz = base.z + shot.offset[2];
      } else if (shot.kind === 'dolly') {
        const e = smooth(clamp01(this.shotT / shot.s));
        px = base.x + shot.from[0] + (shot.to[0] - shot.from[0]) * e;
        py = base.y + shot.from[1] + (shot.to[1] - shot.from[1]) * e;
        pz = base.z + shot.from[2] + (shot.to[2] - shot.from[2]) * e;
      } else {
        const yaw = shot.fromYaw + (shot.toYaw - shot.fromYaw) * smooth(clamp01(this.shotT / shot.s));
        px = base.x + Math.sin(yaw) * shot.radius;
        py = base.y + shot.height;
        pz = base.z + Math.cos(yaw) * shot.radius;
      }
    }

    if (this.shakeT < this.shakeDur) {
      this.shakeT += dt;
      const k = this.shakeAmp * (1 - this.shakeT / this.shakeDur);
      px += (Math.random() * 2 - 1) * k;
      py += (Math.random() * 2 - 1) * k;
      pz += (Math.random() * 2 - 1) * k;
    }
    cam.position.set(px, py, pz);
    cam.lookAt(lx, ly, lz);
  }

  private startShake(s: number, amp: number): void {
    this.shakeT = 0;
    this.shakeDur = s;
    this.shakeAmp = amp;
  }

  // -------------------------------------------------------------------------------------------------------------------
  // Lookups

  private find(id: string): Actor | undefined {
    const a = this.actors.get(id);
    if (!a) console.warn(`hedge-protocol director: no actor "${id}" in scene "${this.script.id}"`);
    return a;
  }

  private subjectPos(sub: Subject): { x: number; y: number; z: number } {
    if (typeof sub === 'string' && !sub.startsWith('mark:')) {
      const a = this.actors.get(sub);
      if (a) return { x: a.x, y: a.y, z: a.z };
    }
    const [x, z] = resolvePos(sub as Pos, this.ctx.world);
    return { x, y: 0, z };
  }

  private playerPos(): { x: number; y: number; z: number } {
    for (const a of this.actors.values()) {
      if (a.id === 'player' || a.cast === 'player') return { x: a.x, y: a.y, z: a.z };
    }
    const p = this.ctx.world?.player;
    return p ? { x: p.x, y: 0, z: p.z } : { x: 0, y: 0, z: 0 };
  }

  // -------------------------------------------------------------------------------------------------------------------
  // Steps

  private async run(step: Step): Promise<void> {
    switch (step.do) {
      case 'cam': {
        this.shot = step.shot;
        this.shotT = 0;
        if (step.shot.kind === 'dolly' || step.shot.kind === 'orbit') await this.wait(step.shot.s);
        return;
      }
      case 'say':
        await this.say(step.who, step.text, step.radio);
        return;
      case 'walk': {
        const a = this.find(step.who);
        if (!a) return;
        const job = this.walk(a, step.path, step.speed ?? WALK_SPEED);
        if (step.async) void job;
        else await job;
        return;
      }
      case 'face': {
        const a = this.find(step.who);
        if (a) a.yaw = step.yaw;
        return;
      }
      case 'look': {
        const a = this.find(step.who);
        if (!a) return;
        const p = this.subjectPos(step.at);
        a.yaw = yawTo(a.x, a.z, p.x, p.z);
        return;
      }
      case 'spawn': {
        const a = this.find(step.who);
        if (a) a.visible = true;
        return;
      }
      case 'hide': {
        const a = this.find(step.who);
        if (a) a.visible = false;
        return;
      }
      case 'unmask': {
        const a = this.find(step.who);
        if (a) await this.unmask(a);
        return;
      }
      case 'emerge': {
        const a = this.find(step.who);
        if (a) await this.emerge(a, step.s);
        return;
      }
      case 'gesture': {
        const a = this.find(step.who);
        if (!a) return;
        const job = this.gesture(a, step.name);
        if (step.async) void job;
        else await job;
        return;
      }
      case 'mower': {
        const a = this.find(step.who);
        if (!a?.boss) return;
        a.boss.play(step.action);
        if (step.action === 'stomp') this.startShake(0.4, 0.25);
        await this.wait(1.2);
        return;
      }
      case 'wait':
        await this.wait(step.s);
        return;
      case 'title':
        await this.title(step.text, step.sub, step.s);
        return;
      case 'fade': {
        const from = this.fadeOpacity;
        const to = step.to === 'black' ? 1 : 0;
        await this.anim(step.s, (_t, p) => this.setFade(from + (to - from) * p));
        return;
      }
      case 'sfx':
        this.ctx.audio.sfx(step.name);
        return;
      case 'music':
        this.ctx.audio.music(step.name);
        return;
      case 'shake':
        this.startShake(step.s, step.amp);
        await this.wait(step.s);
        return;
      case 'mark':
        await this.mark(step.who, step.symbol);
        return;
    }
  }

  private setFade(v: number): void {
    this.fadeOpacity = v;
    this.fadeEl.style.opacity = String(v);
  }

  private async walk(a: Actor, path: Pos[], speed: number): Promise<void> {
    for (const pos of path) {
      const [tx, tz] = resolvePos(pos, this.ctx.world);
      const fx = a.x;
      const fz = a.z;
      const dx = tx - fx;
      const dz = tz - fz;
      const len = Math.hypot(dx, dz);
      if (len < 1e-4) continue;
      a.yaw = yawTo(fx, fz, tx, tz);
      a.vx = (dx / len) * speed;
      a.vz = (dz / len) * speed;
      await this.anim(len / speed, (_t, p) => {
        a.x = fx + dx * p;
        a.z = fz + dz * p;
      });
    }
    a.vx = 0;
    a.vz = 0;
  }

  private async say(who: string, text: string, radio?: boolean): Promise<void> {
    const a = this.actors.get(who);
    const name = a?.name ?? who;
    const color = a?.color ?? INK;
    const voice = a?.voice ?? CAST.trooper.voice;

    const card = el('div', 'position:absolute;left:50%;transform:translateX(-50%);' +
      'bottom:max(calc(12vh + 10px),calc(env(safe-area-inset-bottom) + 72px));width:min(760px,calc(100vw - 24px));box-sizing:border-box;' +
      'padding:12px 16px;border-radius:6px;border-left:4px solid ' + color + ';color:' + INK + ';font-size:16px;line-height:1.4;' +
      (radio
        ? 'background-color:rgba(0,30,12,0.85);background-image:repeating-linear-gradient(0deg,rgba(120,255,160,0.07) 0 2px,transparent 2px 4px);'
        : 'background:rgba(0,0,0,0.78);'));
    if (radio) {
      card.appendChild(el('span',
        'display:inline-block;margin-bottom:6px;padding:1px 6px;border:1px solid #7cff9b;border-radius:3px;' +
        'color:#7cff9b;font-size:11px;letter-spacing:0.12em;', 'RADIO'));
    }
    card.appendChild(el('div', `font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:${color};`, name));
    const body = el('div', 'margin-top:4px;min-height:1.4em;white-space:pre-wrap;');
    card.appendChild(body);
    this.root.appendChild(card);

    const secs = this.ctx.audio.say(text, voice, { phone: !!radio });
    const hold = lineHoldSeconds(text, secs);
    const total = text.length;
    let shown = 0;
    let t = 0;
    await this.when((dt) => {
      t += dt;
      if (this.advance) {
        if (shown < total) {
          shown = total;
        } else {
          return true;
        }
      } else if (shown < total) {
        shown = Math.min(total, Math.floor(t * CHARS_PER_S));
      } else if (t >= hold) {
        return true;
      }
      body.textContent = text.slice(0, shown);
      return false;
    });
    this.ctx.audio.stopVoice();
    card.remove();
  }

  private async title(text: string, sub: string | undefined, hold: number): Promise<void> {
    const box = el('div', 'position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;' +
      'justify-content:center;text-align:center;padding:0 12px;box-sizing:border-box;opacity:0;');
    box.appendChild(el('div', 'font-size:clamp(28px,7vw,64px);font-weight:800;letter-spacing:0.18em;color:' + INK +
      ';text-shadow:0 2px 12px #000;', text));
    if (sub) {
      box.appendChild(el('div', 'margin-top:12px;font-size:clamp(12px,3vw,18px);letter-spacing:0.3em;text-transform:uppercase;' +
        'color:#b8c49a;text-shadow:0 1px 6px #000;', sub));
    }
    this.root.appendChild(box);
    await this.anim(0.5, (_t, p) => { box.style.opacity = String(p); });
    await this.wait(hold);
    await this.anim(0.5, (_t, p) => { box.style.opacity = String(1 - p); });
    box.remove();
  }

  private async mark(who: string, symbol: '!' | '?'): Promise<void> {
    const a = this.find(who);
    if (!a) return;
    this.ctx.audio.sfx(symbol === '!' ? 'alert' : 'suspicious');
    const sprite = markSprite(symbol);
    if (sprite) {
      a.sprite = sprite;
      this.ctx.scene.add(sprite);
    }
    await this.wait(1);
    if (sprite) {
      this.ctx.scene.remove(sprite);
      sprite.material.map?.dispose();
      sprite.material.dispose();
      if (a.sprite === sprite) a.sprite = undefined;
    }
  }

  private async emerge(a: Actor, s: number): Promise<void> {
    a.visible = true;
    a.y = -1;
    this.ctx.audio.sfx('splash');
    this.splash(a);
    await this.anim(s, (t, p) => {
      a.y = -1 + p + 0.05 * Math.sin(t * 9) * (1 - p);
    });
    a.y = 0;
  }

  private splash(a: Actor): void {
    for (let i = 0; i < SPLASH_COUNT; i++) {
      const mesh = new THREE.Mesh(this.splashGeo, this.splashMat);
      mesh.position.set(a.x, 0, a.z);
      this.ctx.scene.add(mesh);
      const ang = (i / SPLASH_COUNT) * Math.PI * 2 + Math.random() * 0.4;
      const speed = 1.2 + Math.random() * 0.8;
      this.particles.push({
        mesh,
        vx: Math.cos(ang) * speed,
        vy: 2.4 + Math.random() * 1.2,
        vz: Math.sin(ang) * speed,
        life: 0,
      });
    }
  }

  private async gesture(a: Actor, name: 'nod' | 'shrug' | 'point' | 'salute' | 'wave'): Promise<void> {
    const m = a.model;
    if (!m) return;
    const sL = sideOf(m.arms.left, -1);
    const sR = sideOf(m.arms.right, 1);
    await this.anim(0.8, (_t, p) => {
      const env = Math.min(1, p * 4) * Math.min(1, (1 - p) * 4);
      const pose = a.pose;
      switch (name) {
        case 'nod':
          pose.rigX = -0.25 * Math.abs(Math.sin(p * Math.PI * 2));
          break;
        case 'shrug':
          pose.lz = sL * 1.2 * env;
          pose.rz = sR * 1.2 * env;
          break;
        case 'point':
          pose.rx = -1.4 * env;
          break;
        case 'salute':
          pose.rx = -2.3 * env;
          pose.rz = sR * 0.4 * env;
          break;
        case 'wave':
          pose.lz = sL * (2.6 + 0.35 * Math.sin(p * Math.PI * 6)) * env;
          break;
      }
    });
    this.clearPose(a);
  }

  /** Mask-off: the hand rises, the mask lifts away, the hat springs back (1.6 s). */
  private async unmask(a: Actor): Promise<void> {
    const m = a.model;
    if (!m) return;
    this.ctx.audio.sfx('unmask');
    const mask = a.mask;
    if (mask && a.maskMats.length === 0) {
      mask.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        const mat = (mesh.material as THREE.Material).clone();
        mat.transparent = true;
        mesh.material = mat;
        a.maskMats.push(mat);
      });
    }
    const hat = a.hat;
    const armSide = sideOf(m.arms.right, 1);
    await this.anim(1.6, (t) => {
      const k = seg(t, 0, 0.4) - seg(t, 1.2, 1.6);
      a.pose.rx = -2.2 * k;
      a.pose.rz = armSide * 0.3 * k;
      if (mask && mask.parent) {
        mask.position.y = a.maskBaseY + 0.6 * seg(t, 0.4, 1.0);
        const f = seg(t, 1.0, 1.5);
        mask.scale.setScalar(1 - 0.7 * f);
        for (const mat of a.maskMats) mat.opacity = 1 - f;
        if (t >= 1.5) {
          mask.removeFromParent();
          a.mask = undefined;
        }
      }
      if (hat && a.masked) {
        hat.visible = t >= 1.1;
        hat.scale.setScalar(t < 1.1 ? 0 : springScale(seg(t, 1.1, 1.5)));
      }
    });
    a.masked = false;
    if (hat) hat.scale.setScalar(1);
    this.clearPose(a);
  }
}

/** Letterbox bars unless the script turns them off. */
function wantsLetterbox(script: SceneScript): boolean {
  return script.letterbox !== false;
}

/** Plays the scene to the end (or until skipped), then removes everything it added. */
export async function playScene(ctx: SceneCtx, script: SceneScript): Promise<void> {
  await new Director(ctx, script).play();
}
