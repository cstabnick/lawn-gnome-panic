// In-game HUD in a green night-vision terminal style: life, alert/evasion banner, radar, pebbles, keycard, stage card.
import { prefabIconElement } from '@lawn/prefabs';
import { GUARD, SECURITY_CAM } from '../config';
import { blocksMove, tileAt } from '../sim/grid';
import { actContext } from '../sim/world';
import type { ActContext, World } from '../types';

export interface Hud {
  update(world: World): void;
  /** Big stage card ('The Culvert' / subtitle) for ~2.5 s. */
  stageCard(title: string, subtitle: string): void;
  setVisible(visible: boolean): void;
  dispose(): void;
}

const RADAR_CELLS = 9;
const GREEN = '#7f7';
const GLOW = '0 0 6px #3f3';
const CARD_MS = 3000;

function style(el: HTMLElement, css: Partial<CSSStyleDeclaration>): void {
  Object.assign(el.style, css);
}

function div(parent: HTMLElement, css: Partial<CSSStyleDeclaration>, text?: string): HTMLDivElement {
  const el = document.createElement('div');
  style(el, css);
  if (text !== undefined) el.textContent = text;
  parent.append(el);
  return el;
}

/** Starts a Web Animation when the browser has one; returns null otherwise. */
function play(el: HTMLElement, frames: Keyframe[], opts: KeyframeAnimationOptions): Animation | null {
  return typeof el.animate === 'function' ? el.animate(frames, opts) : null;
}

/** Radar edge length in CSS px: 132, 110 on narrow screens, 96 on short (landscape phone) screens. */
function radarSize(): number {
  if (window.innerHeight < 430) return 96;
  return window.innerWidth < 420 ? 110 : 132;
}

export function createHud(ui: HTMLElement): Hud {
  const touch = typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;

  const root = document.createElement('div');
  style(root, {
    position: 'absolute', top: '0', right: '0', bottom: '0', left: '0',
    pointerEvents: 'none', fontFamily: 'ui-monospace, Consolas, "Courier New", monospace',
    color: GREEN, textShadow: GLOW, userSelect: 'none', overflow: 'hidden',
  });
  ui.append(root);

  // Top-left: life.
  const life = div(root, {
    position: 'absolute', top: 'calc(env(safe-area-inset-top) + 10px)', left: 'calc(env(safe-area-inset-left) + 10px)',
    width: '150px',
  });
  div(life, { fontSize: '12px', letterSpacing: '0.2em' }, 'LIFE');
  const lifeTrack = div(life, {
    height: '12px', marginTop: '4px', border: '1px solid #3f3', background: 'rgba(0, 20, 0, 0.5)',
  });
  const lifeFill = div(lifeTrack, { height: '100%', width: '100%', background: '#5f5' });
  let lastHp = NaN;
  let lastMax = NaN;
  let lastLife = '';
  let blink: Animation | null = null;

  // Top-right: radar.
  const radarWrap = div(root, {
    position: 'absolute', top: 'calc(env(safe-area-inset-top) + 10px)', right: 'calc(env(safe-area-inset-right) + 10px)',
    border: '1px solid #3f3', background: '#041004', lineHeight: '0',
  });
  const canvas = document.createElement('canvas');
  canvas.style.display = 'block';
  radarWrap.append(canvas);
  let ctx: CanvasRenderingContext2D | null = canvas.getContext('2d');
  let radarPx = 0;
  function sizeRadar(): void {
    radarPx = radarSize();
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    canvas.style.width = `${radarPx}px`;
    canvas.style.height = `${radarPx}px`;
    canvas.width = Math.round(radarPx * dpr);
    canvas.height = Math.round(radarPx * dpr);
    ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  sizeRadar();
  window.addEventListener('resize', sizeRadar);

  // Top-centre: alert / evasion banner.
  const banner = div(root, {
    position: 'absolute', top: 'calc(env(safe-area-inset-top) + 10px)', left: '50%',
    transform: 'translateX(-50%)', display: 'none', padding: '2px 10px',
    border: '1px solid currentColor', fontSize: '18px', fontWeight: 'bold', letterSpacing: '0.15em',
    whiteSpace: 'nowrap',
  });
  const bannerLabel = document.createElement('span');
  const bannerTime = document.createElement('span');
  bannerTime.style.marginLeft = '12px';
  banner.append(bannerLabel, bannerTime);
  let lastBanner = '';
  let lastPhase = 'sneaking';

  // Bottom-left: pebbles, keycard, pose tag.
  const bottomRow = div(root, {
    position: 'absolute', left: 'calc(env(safe-area-inset-left) + 12px)',
    bottom: touch ? 'calc(env(safe-area-inset-bottom) + 170px)' : '16px',
    display: 'flex', alignItems: 'center', gap: '10px',
  });
  const pebbleWrap = div(bottomRow, { display: 'flex', alignItems: 'center', gap: '4px', fontSize: '18px' });
  pebbleWrap.append(prefabIconElement('hp-pebble-pouch', '🪨', 28));
  const pebbleCount = div(pebbleWrap, {}, '× 0');
  const keyWrap = div(bottomRow, { display: 'none', alignItems: 'center' });
  keyWrap.append(prefabIconElement('hp-keycard', '💳', 28));
  const poseTag = div(bottomRow, {
    display: 'none', padding: '1px 6px', border: '1px solid #3f3', fontSize: '12px', letterSpacing: '0.15em',
  });
  let lastPebbles = -1;
  let lastKey: boolean | null = null;
  let lastPose = '';

  // Desktop-only prompt: the key that does the thing in front of the player.
  const AMBER = '#ffcf5a';
  const hintEl = touch ? null : div(root, {
    position: 'absolute', left: '50%', bottom: 'calc(env(safe-area-inset-bottom) + 16px)',
    transform: 'translateX(-50%)', display: 'none', padding: '2px 10px',
    border: '1px solid #3f3', background: 'rgba(0, 20, 0, 0.5)', fontFamily: 'ui-monospace, Consolas, "Courier New", monospace',
    fontSize: '13px', letterSpacing: '0.12em', whiteSpace: 'nowrap',
  });
  let lastHint = '';
  const HINT_TEXT: Record<ActContext, string> = { bonk: '', open: 'E · OPEN', hide: 'E · HIDE', leave: 'E · LEAVE' };

  // Stage card.
  let card: HTMLElement | null = null;
  let cardAnim: Animation | null = null;
  let cardTimer: number | undefined;

  function clearCard(): void {
    if (cardTimer !== undefined) window.clearTimeout(cardTimer);
    cardTimer = undefined;
    cardAnim?.cancel();
    cardAnim = null;
    card?.remove();
    card = null;
  }

  function drawStatic(c: CanvasRenderingContext2D, size: number): void {
    for (let i = 0; i < 260; i++) {
      const v = 40 + Math.floor(Math.random() * 140);
      c.fillStyle = `rgb(${v}, ${v}, ${v})`;
      c.fillRect(Math.random() * size, Math.random() * size, 3, 3);
    }
    c.fillStyle = 'rgba(0, 0, 0, 0.7)';
    c.fillRect(size * 0.1, size / 2 - 11, size * 0.8, 22);
    c.fillStyle = GREEN;
    c.font = `bold ${Math.round(size / 11)}px ui-monospace, Consolas, "Courier New", monospace`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('JAMMED', size / 2, size / 2);
  }

  function drawRadar(world: World): void {
    const c = ctx;
    if (!c || radarPx === 0) return;
    const size = radarPx;
    const cell = size / (RADAR_CELLS * 2);
    const cx = size / 2;
    const cy = size / 2;
    const p = world.player;
    c.fillStyle = '#041004';
    c.fillRect(0, 0, size, size);
    if (world.phase !== 'sneaking') {
      drawStatic(c, size);
      return;
    }
    const toX = (x: number): number => cx + (x - p.x) * cell;
    const toY = (z: number): number => cy + (z - p.z) * cell;

    // Walls and blocking cells, dim green.
    const c0 = Math.floor(p.x) - RADAR_CELLS - 1;
    const c1 = Math.floor(p.x) + RADAR_CELLS + 1;
    const r0 = Math.floor(p.z) - RADAR_CELLS - 1;
    const r1 = Math.floor(p.z) + RADAR_CELLS + 1;
    c.fillStyle = '#1d5a1d';
    for (let r = r0; r <= r1; r++) {
      for (let col = c0; col <= c1; col++) {
        if (blocksMove(tileAt(world, col, r))) c.fillRect(toX(col), toY(r), cell, cell);
      }
    }

    // Exit: pulsing ring.
    const ex = toX(world.exit.x);
    const ey = toY(world.exit.z);
    const pulse = cell * (0.8 + 0.25 * Math.sin(world.time * 4));
    c.strokeStyle = '#d6ff7a';
    c.lineWidth = 2;
    c.beginPath();
    c.arc(ex, ey, pulse, 0, Math.PI * 2);
    c.stroke();

    // Guards and cameras: a cone wedge in their facing, then the dot or square.
    for (const g of world.guards) {
      const gx = toX(g.x);
      const gy = toY(g.z);
      if (gx < -20 || gx > size + 20 || gy < -20 || gy > size + 20) continue;
      const isCam = g.kind === 'camera';
      const range = (isCam ? SECURITY_CAM.viewRange : GUARD.viewRange) * cell;
      const half = isCam ? SECURITY_CAM.viewHalfAngle : GUARD.viewHalfAngle;
      // Facing vector (sin f, cos f) in screen space; its canvas angle is atan2(cos f, sin f).
      const a = Math.atan2(Math.cos(g.facing), Math.sin(g.facing));
      c.fillStyle = g.seesPlayer ? 'rgba(255, 90, 90, 0.25)' : 'rgba(170, 255, 170, 0.18)';
      c.beginPath();
      c.moveTo(gx, gy);
      c.arc(gx, gy, range, a - half, a + half);
      c.closePath();
      c.fill();
      c.fillStyle = g.seesPlayer ? '#ff6b6b' : '#c8ffc8';
      if (isCam) {
        c.fillRect(gx - 3, gy - 3, 6, 6);
      } else {
        c.beginPath();
        c.arc(gx, gy, 3.2, 0, Math.PI * 2);
        c.fill();
      }
    }

    // The player: a white arrow at the centre, pointing along facing.
    const dx = Math.sin(p.facing);
    const dy = Math.cos(p.facing);
    const sx = -dy;
    const sy = dx;
    c.fillStyle = '#ffffff';
    c.beginPath();
    c.moveTo(cx + dx * 7, cy + dy * 7);
    c.lineTo(cx - dx * 4 + sx * 4.5, cy - dy * 4 + sy * 4.5);
    c.lineTo(cx - dx * 4 - sx * 4.5, cy - dy * 4 - sy * 4.5);
    c.closePath();
    c.fill();
  }

  function updateLife(world: World): void {
    const p = world.player;
    if (p.hp === lastHp && p.maxHp === lastMax) return;
    lastHp = p.hp;
    lastMax = p.maxHp;
    const ratio = p.maxHp > 0 ? Math.max(0, Math.min(1, p.hp / p.maxHp)) : 0;
    lifeFill.style.width = `${Math.round(ratio * 100)}%`;
    const state = p.hp <= 1 ? 'red' : ratio < 0.5 ? 'orange' : 'green';
    if (state === lastLife) return;
    lastLife = state;
    lifeFill.style.background = state === 'red' ? '#f33' : state === 'orange' ? '#f90' : '#5f5';
    blink?.cancel();
    blink = state === 'red'
      ? play(lifeFill, [{ opacity: 1 }, { opacity: 0.15 }, { opacity: 1 }], { duration: 500, iterations: Infinity })
      : null;
  }

  function updateBanner(world: World): void {
    const phase = world.phase;
    const timerText = world.phaseTimer.toFixed(2);
    const key = `${phase}|${timerText}`;
    if (key === lastBanner) return;
    lastBanner = key;
    if (phase === 'sneaking') {
      banner.style.display = 'none';
    } else {
      const colour = phase === 'alert' ? '#ff4d4d' : '#ffb000';
      bannerLabel.textContent = phase === 'alert' ? 'ALERT' : 'EVASION';
      bannerTime.textContent = timerText;
      banner.style.color = colour;
      banner.style.textShadow = `0 0 6px ${colour}`;
      banner.style.display = 'block';
      if (phase !== lastPhase) {
        play(banner, [
          { transform: 'translateX(-50%) scale(1.25)', opacity: 0.4 },
          { transform: 'translateX(-50%) scale(1)', opacity: 1 },
        ], { duration: 350, easing: 'ease-out' });
      }
    }
    lastPhase = phase;
  }

  function updateBottom(world: World): void {
    const p = world.player;
    if (p.pebbles !== lastPebbles) {
      lastPebbles = p.pebbles;
      pebbleCount.textContent = `× ${p.pebbles}`;
    }
    if (p.hasKey !== lastKey) {
      lastKey = p.hasKey;
      keyWrap.style.display = p.hasKey ? 'flex' : 'none';
    }
    const pose = p.pose === 'crawl' ? 'CRAWL' : p.pose === 'ornament' ? 'STILL' : p.pose === 'hidden' ? 'HIDDEN' : '';
    if (pose !== lastPose) {
      lastPose = pose;
      poseTag.textContent = pose;
      poseTag.style.display = pose ? 'block' : 'none';
      const hiddenTag = pose === 'HIDDEN';
      poseTag.style.color = hiddenTag ? AMBER : '';
      poseTag.style.borderColor = hiddenTag ? AMBER : '';
    }
  }

  function updateHint(world: World): void {
    if (!hintEl) return;
    const text = HINT_TEXT[actContext(world)];
    if (text === lastHint) return;
    lastHint = text;
    hintEl.textContent = text;
    hintEl.style.display = text ? 'block' : 'none';
  }

  return {
    update(world: World): void {
      updateLife(world);
      updateBanner(world);
      updateBottom(world);
      updateHint(world);
      drawRadar(world);
    },

    stageCard(title: string, subtitle: string): void {
      clearCard();
      const el = div(root, {
        position: 'absolute', left: '0', right: '0', top: '36%', textAlign: 'center',
        padding: '0 16px', opacity: '0',
      });
      div(el, { fontSize: '26px', fontWeight: 'bold', letterSpacing: '0.3em' }, title);
      div(el, { height: '1px', width: '60%', margin: '8px auto', background: '#3f3' });
      div(el, { fontSize: '14px', letterSpacing: '0.08em', opacity: '0.85' }, subtitle);
      card = el;
      const anim = play(el, [
        { opacity: 0 },
        { opacity: 1, offset: 0.4 / 3 },
        { opacity: 1, offset: 2.4 / 3 },
        { opacity: 0 },
      ], { duration: CARD_MS, fill: 'forwards' });
      if (anim) {
        cardAnim = anim;
        anim.onfinish = () => { if (card === el) clearCard(); };
      } else {
        el.style.opacity = '1';
        cardTimer = window.setTimeout(clearCard, CARD_MS);
      }
    },

    setVisible(visible: boolean): void {
      root.style.display = visible ? '' : 'none';
    },

    dispose(): void {
      window.removeEventListener('resize', sizeRadar);
      clearCard();
      blink?.cancel();
      blink = null;
      root.remove();
    },
  };
}
