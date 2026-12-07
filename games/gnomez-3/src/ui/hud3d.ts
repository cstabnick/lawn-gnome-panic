// Needs bars, hat icon, compass and clock for the 3D play view (E5.6).
// One container (#gz3-hud) is appended to the shared #ui element; #ui itself is never restyled.
// The pure helpers at the top are exported for tests and touch no DOM.
import type { Needs } from '../game/playerAgent';
import type { WorldClock } from '../game/types';

const TAU = Math.PI * 2;
const HAT_RED = [192, 57, 43] as const;   // #c0392b, healthy hat
const HAT_MOSS = [111, 127, 90] as const; // #6f7f5a, grey-green moss
const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'] as const;
const LETTERS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'] as const;

const ROOT_CSS = 'position:fixed;inset:0;pointer-events:none;font:600 13px ui-sans-serif,system-ui,sans-serif;color:#fff;text-shadow:0 1px 3px rgba(0,0,0,.8)';

const CSS = `
#gz3-hud .gz3-col{position:absolute;top:calc(40px + env(safe-area-inset-top,0px));left:calc(12px + env(safe-area-inset-left,0px));display:flex;flex-direction:column;gap:6px;}
#gz3-hud .gz3-hat{width:24px;height:24px;}
#gz3-hud .gz3-hat svg{display:block;width:24px;height:24px;}
#gz3-hud .gz3-bar{display:flex;align-items:center;gap:6px;height:16px;}
#gz3-hud .gz3-label{width:44px;height:16px;line-height:16px;font-size:13px;}
#gz3-hud .gz3-track{width:110px;height:10px;border-radius:5px;background:rgba(0,0,0,.45);overflow:hidden;}
#gz3-hud .gz3-fill{height:100%;width:0;border-radius:5px;}
#gz3-hud .gz3-low .gz3-fill{animation:gz3-hud-pulse 1s ease-in-out infinite;}
#gz3-hud .gz3-crit .gz3-fill{background:#ff1a1a !important;}
@keyframes gz3-hud-pulse{0%,100%{opacity:1}50%{opacity:.4}}
@media (max-width:420px){#gz3-hud .gz3-track{width:96px;}}
@media (prefers-reduced-motion:reduce){#gz3-hud .gz3-low .gz3-fill{animation:none;}}
#gz3-hud .gz3-compass{position:absolute;top:calc(12px + env(safe-area-inset-top,0px));left:50%;transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;}
#gz3-hud .gz3-strip{position:relative;height:30px;overflow:hidden;border-radius:8px;background:rgba(0,0,0,.35);}
#gz3-hud .gz3-ruler{position:absolute;top:0;left:0;height:100%;}
#gz3-hud .gz3-tick{position:absolute;bottom:0;width:1px;height:6px;background:#fff;transform:translateX(-50%);}
#gz3-hud .gz3-card{position:absolute;top:2px;transform:translateX(-50%);font-size:12px;line-height:14px;}
#gz3-hud .gz3-pointer{position:absolute;left:50%;top:0;width:2px;height:30px;margin-left:-1px;background:#ffd54a;}
#gz3-hud .gz3-heading{font-size:13px;line-height:16px;margin-top:2px;}
#gz3-hud .gz3-clock{position:absolute;top:calc(12px + env(safe-area-inset-top,0px));right:calc(12px + env(safe-area-inset-right,0px));text-align:right;white-space:nowrap;}
#gz3-hud .gz3-season{font-size:11px;font-weight:500;opacity:.9;}
@media (max-width:420px){#gz3-hud .gz3-clock{font-size:12px;}}
`;

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function mod(x: number, m: number): number {
  return ((x % m) + m) % m;
}

/** Clockwise bearing from north in [0, 2pi). Yaw pi faces -Z, which is north. */
function bearingOf(compassYaw: number): number {
  return mod(Math.PI - compassYaw, TAU);
}

function pad2(n: number): string {
  return n < 10 ? `0${n}` : `${n}`;
}

function mossWords(moss: number): string {
  if (moss >= 0.9) return 'Hat: nearly lost';
  if (moss > 0.5) return 'Hat: mossing';
  return 'Hat: healthy';
}

/** Compass strip width: narrower on phones. Matches the CSS needs; keep the two in step. */
function compassWidth(): number {
  return typeof window !== 'undefined' && window.innerWidth <= 420 ? 150 : 200;
}

/** CSS colour for the hat at moss 0 (healthy red) to 1 (grey-green). */
export function mossColor(moss: number): string {
  const m = clamp(moss, 0, 1);
  const r = Math.round(HAT_RED[0] + (HAT_MOSS[0] - HAT_RED[0]) * m);
  const g = Math.round(HAT_RED[1] + (HAT_MOSS[1] - HAT_RED[1]) * m);
  const b = Math.round(HAT_RED[2] + (HAT_MOSS[2] - HAT_RED[2]) * m);
  return `rgb(${r},${g},${b})`;
}

/**
 * Horizontal translation (px) for the compass ruler so the heading sits under the centre pointer.
 * The strip shows a 90 degree window; the ruler runs from bearing -90 to 450 degrees (3 pi, six strip widths).
 */
export function compassOffset(compassYaw: number, stripWidthPx: number): number {
  const pxPerRad = stripWidthPx / (Math.PI / 2);
  return stripWidthPx / 2 - (bearingOf(compassYaw) + Math.PI / 2) * pxPerRad;
}

/** Compass point name (N, NE, ... NW) for the heading. */
export function bearingLetter(compassYaw: number): string {
  const i = Math.round(bearingOf(compassYaw) / (Math.PI / 4)) % 8;
  return LETTERS[i];
}

/** `Day 3  14:05` from the world clock (24 h, minutes rounded). */
export function formatClock(clock: WorldClock): string {
  const total = mod(Math.round(clock.hour * 60), 1440);
  const hh = Math.floor(total / 60);
  const mm = total % 60;
  return `Day ${clock.day + 1}  ${pad2(hh)}:${pad2(mm)}`;
}

function svgEl(tag: string, attrs: Record<string, string>): SVGElement {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const k of Object.keys(attrs)) node.setAttribute(k, attrs[k]);
  return node;
}

const BARS = [
  { key: 'hp', label: 'HP', color: '#e74c3c' },
  { key: 'hunger', label: 'Food', color: '#e67e22' },
  { key: 'thirst', label: 'Water', color: '#3498db' },
  { key: 'energy', label: 'Rest', color: '#9acd32' },
] as const;

interface BarView {
  key: 'hp' | 'hunger' | 'thirst' | 'energy';
  row: HTMLElement;
  fill: HTMLElement;
  pct: number;
  low: boolean;
  crit: boolean;
}

interface HatView {
  wrap: HTMLElement;
  svg: SVGElement;
  group: SVGElement;
  shapes: SVGElement[];
  tuft: SVGElement;
  dot: SVGElement;
  lastKey: number;
  serum: boolean;
}

interface CompassView {
  wrap: HTMLElement;
  strip: HTMLElement;
  ruler: HTMLElement;
  heading: HTMLElement;
  width: number;
  lastX: number;
  letter: string;
}

interface ClockView {
  wrap: HTMLElement;
  glyph: HTMLElement;
  text: HTMLElement;
  season: HTMLElement;
  lastText: string;
  lastGlyph: string;
  lastSeason: string;
}

function makeBar(def: (typeof BARS)[number]): BarView {
  const row = document.createElement('div');
  row.className = 'gz3-bar';
  const label = document.createElement('span');
  label.className = 'gz3-label';
  label.textContent = def.label;
  const track = document.createElement('div');
  track.className = 'gz3-track';
  const fill = document.createElement('div');
  fill.className = 'gz3-fill';
  fill.style.background = def.color;
  track.append(fill);
  row.append(label, track);
  return { key: def.key, row, fill, pct: -1, low: false, crit: false };
}

function makeHat(): HatView {
  const wrap = document.createElement('div');
  wrap.className = 'gz3-hat';
  const svg = svgEl('svg', { width: '24', height: '24', viewBox: '0 0 24 24', role: 'img' });
  const fill = mossColor(0);
  const group = svgEl('g', { transform: 'rotate(0 12 18)' });
  const body = svgEl('path', { d: 'M12 1.5 L19.5 18 Q12 22 4.5 18 Z', fill });
  const brim = svgEl('ellipse', { cx: '12', cy: '18.5', rx: '9.5', ry: '2.5', fill });
  const tuft = svgEl('circle', { cx: '8', cy: '17.5', r: '2.6', fill: '#4f6b35', display: 'none' });
  group.append(body, brim, tuft);
  const dot = svgEl('circle', {
    cx: '19', cy: '5', r: '2.4', fill: '#3ea0ff', stroke: '#0b2a4a', 'stroke-width': '0.6', display: 'none',
  });
  svg.append(group, dot);
  wrap.append(svg);
  return { wrap, svg, group, shapes: [body, brim], tuft, dot, lastKey: -1, serum: false };
}

function makeCompass(): CompassView {
  const wrap = document.createElement('div');
  wrap.className = 'gz3-compass';
  const strip = document.createElement('div');
  strip.className = 'gz3-strip';
  const ruler = document.createElement('div');
  ruler.className = 'gz3-ruler';
  // Ruler spans bearings -90..450 degrees (k in eighths of pi), positioned as percentages so a width change needs no rebuild.
  for (let k = -4; k <= 20; k++) {
    const a = (k * Math.PI) / 8;
    const pct = ((a + Math.PI / 2) / (3 * Math.PI)) * 100;
    const tick = document.createElement('span');
    tick.className = 'gz3-tick';
    tick.style.left = `${pct}%`;
    ruler.append(tick);
    if (k % 4 === 0) {
      const card = document.createElement('span');
      card.className = 'gz3-card';
      card.style.left = `${pct}%`;
      card.textContent = ['N', 'E', 'S', 'W'][mod(k / 4, 4)];
      ruler.append(card);
    }
  }
  const pointer = document.createElement('div');
  pointer.className = 'gz3-pointer';
  strip.append(ruler, pointer);
  const heading = document.createElement('div');
  heading.className = 'gz3-heading';
  wrap.append(strip, heading);
  return { wrap, strip, ruler, heading, width: 0, lastX: NaN, letter: '' };
}

function makeClock(): ClockView {
  const wrap = document.createElement('div');
  wrap.className = 'gz3-clock';
  const line = document.createElement('div');
  const glyph = document.createElement('span');
  const text = document.createElement('span');
  text.style.marginLeft = '4px';
  line.append(glyph, text);
  const season = document.createElement('div');
  season.className = 'gz3-season';
  wrap.append(line, season);
  return { wrap, glyph, text, season, lastText: '', lastGlyph: '', lastSeason: '' };
}

export function createHud(ui: HTMLElement): { update(n: Needs, clock: WorldClock, compassYaw: number): void; dispose(): void } {
  const root = document.createElement('div');
  root.id = 'gz3-hud';
  root.style.cssText = ROOT_CSS;
  const style = document.createElement('style');
  style.textContent = CSS;

  const col = document.createElement('div');
  col.className = 'gz3-col';
  const hat = makeHat();
  col.append(hat.wrap);
  const bars = BARS.map(makeBar);
  for (const b of bars) col.append(b.row);

  const compass = makeCompass();
  const clockView = makeClock();

  root.append(style, col, compass.wrap, clockView.wrap);
  ui.append(root);

  return {
    update(n: Needs, clock: WorldClock, compassYaw: number): void {
      // Needs bars: value 0..100, 100 = fine.
      for (const b of bars) {
        const v = clamp(n[b.key], 0, 100);
        const pct = Math.round(v);
        if (pct !== b.pct) {
          b.pct = pct;
          b.fill.style.width = `${pct}%`;
        }
        const low = v < 25;
        const crit = v < 10;
        if (low !== b.low) {
          b.low = low;
          b.row.classList.toggle('gz3-low', low);
        }
        if (crit !== b.crit) {
          b.crit = crit;
          b.row.classList.toggle('gz3-crit', crit);
        }
      }

      // Hat: moss = infection / 255.
      const moss = clamp(n.infection / 255, 0, 1);
      const mossKey = Math.round(moss * 100);
      if (mossKey !== hat.lastKey) {
        hat.lastKey = mossKey;
        const fill = mossColor(moss);
        for (const shape of hat.shapes) shape.setAttribute('fill', fill);
        hat.group.setAttribute('transform', moss > 0.5 ? 'rotate(14 12 18)' : 'rotate(0 12 18)');
        hat.tuft.setAttribute('display', moss >= 0.9 ? 'inline' : 'none');
        hat.svg.style.filter = moss >= 0.9 ? 'grayscale(0.7)' : 'none';
        const words = mossWords(moss);
        hat.wrap.title = words;
        hat.svg.setAttribute('aria-label', words);
      }
      const serum = n.serum > 0;
      if (serum !== hat.serum) {
        hat.serum = serum;
        hat.dot.setAttribute('display', serum ? 'inline' : 'none');
      }

      // Compass: ruler translates; the heading letter changes rarely.
      const W = compassWidth();
      if (W !== compass.width) {
        compass.width = W;
        compass.wrap.style.width = `${W}px`;
        compass.strip.style.width = `${W}px`;
        compass.ruler.style.width = `${6 * W}px`;
        compass.lastX = NaN;
      }
      const x = Math.round(compassOffset(compassYaw, W));
      if (x !== compass.lastX) {
        compass.lastX = x;
        compass.ruler.style.transform = `translateX(${x}px)`;
      }
      const letter = bearingLetter(compassYaw);
      if (letter !== compass.letter) {
        compass.letter = letter;
        compass.heading.textContent = letter;
      }

      // Clock.
      const text = formatClock(clock);
      if (text !== clockView.lastText) {
        clockView.lastText = text;
        clockView.text.textContent = text;
      }
      const glyph = clock.hour >= 6 && clock.hour < 18 ? '☀' : '☾';
      if (glyph !== clockView.lastGlyph) {
        clockView.lastGlyph = glyph;
        clockView.glyph.textContent = glyph;
      }
      const season = SEASONS[Math.min(3, Math.max(0, Math.floor(clock.season)))];
      if (season !== clockView.lastSeason) {
        clockView.lastSeason = season;
        clockView.season.textContent = season;
      }
    },
    dispose(): void {
      root.remove();
    },
  };
}
