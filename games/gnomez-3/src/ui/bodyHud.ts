// Body HUD: a small paper-doll of the player's body parts, with bleeding, ailments and losses, plus a sight vignette.
// One root (#gz3-body) is appended to the shared #ui element; #ui itself is never restyled or hidden.
// The doll sits on the right edge below the bag button (the left column holds the needs bars and the radio).
// Tap the doll (44 px target) to list the injuries. bodyLines is pure and touches no DOM.
import {
  AIL_TOOTHACHE, PART_ARM_L, PART_ARM_R, PART_EAR_L, PART_EAR_R, PART_EYE_L, PART_EYE_R, PART_HAND_L, PART_HAND_R,
  PART_HEAD, PART_LEG_L, PART_LEG_R, PART_LOST, PART_MOUTH, PART_NAMES, PART_TORSO, PLANE_AILMENT, PLANE_BLEED,
  SPECIAL_PARTS,
} from '../game/bodyParts';
import { hearOf, moveOf, sightOf, speakOf } from '../game/body';

export interface BodyHud {
  update(vals: ArrayLike<number> | null): void;
  dispose(): void;
}

const BLEED_BADLY = 48;
const SIGHT_HALF = 0.6;
const MOVE_LIMP = 0.8;
const LIMBS = [PART_ARM_L, PART_ARM_R, PART_LEG_L, PART_LEG_R] as const;

const ROOT_CSS = 'position:fixed;left:0;top:0;width:0;height:0;pointer-events:none;font:600 12px ui-sans-serif,system-ui,sans-serif;color:#fff;text-shadow:0 1px 3px rgba(0,0,0,.8)';

const CSS = `
#gz3-body .gz3-sight{position:fixed;inset:0;pointer-events:none;z-index:2;opacity:0;
  background:radial-gradient(ellipse at center,rgba(0,0,0,0) 35%,rgba(0,0,0,.85) 100%);}
#gz3-body .gz3-doll{position:fixed;right:calc(12px + env(safe-area-inset-right,0px));top:calc(170px + env(safe-area-inset-top,0px));
  min-width:44px;min-height:44px;width:50px;height:74px;padding:2px;box-sizing:border-box;border:0;border-radius:8px;
  background:rgba(0,0,0,.4);pointer-events:auto;cursor:pointer;touch-action:manipulation;z-index:3;}
#gz3-body .gz3-doll svg{display:block;width:46px;height:70px;margin:0 auto;}
#gz3-body .gz3-drop.gz3-pulse{animation:gz3-body-pulse 0.8s ease-in-out infinite;}
@keyframes gz3-body-pulse{0%,100%{opacity:1}50%{opacity:.35}}
@media (prefers-reduced-motion:reduce){#gz3-body .gz3-drop.gz3-pulse{animation:none;}}
#gz3-body .gz3-list{position:fixed;right:calc(70px + env(safe-area-inset-right,0px));top:calc(170px + env(safe-area-inset-top,0px));
  min-width:140px;max-width:min(60vw,220px);padding:6px 10px;border-radius:8px;box-sizing:border-box;
  background:rgba(14,18,16,.9);color:#e8efe4;pointer-events:none;z-index:3;}
#gz3-body .gz3-list div{padding:2px 0;}
`;

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function svgEl(tag: string, attrs: Record<string, string>): SVGElement {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const k of Object.keys(attrs)) node.setAttribute(k, attrs[k]);
  return node;
}

/** Health colour: green at 100, amber at 50, red at 0; grey when lost. */
export function partColor(v: number): string {
  if (v >= PART_LOST) return 'rgb(107,107,107)';
  const f = clamp(v, 0, 100) / 100;
  const RED = [217, 83, 79];
  const AMBER = [240, 173, 78];
  const GREEN = [92, 184, 92];
  const [a, b, t] = f >= 0.5 ? [AMBER, GREEN, (f - 0.5) * 2] : [RED, AMBER, f * 2];
  const c = [0, 1, 2].map((k) => Math.round(a[k] + (b[k] - a[k]) * t));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

/** Human-readable injuries for the 16 plane values of one agent. Empty when healthy. */
export function bodyLines(vals: ArrayLike<number>): string[] {
  const lines: string[] = [];
  const bleed = vals[PLANE_BLEED];
  if (bleed >= BLEED_BADLY) lines.push('Crumbling');
  else if (bleed > 0) lines.push('Shedding dust');
  if (!hearOf(vals)) lines.push('Deaf');
  else if (!speakOf(vals)) lines.push('Cannot speak');
  if ((vals[PLANE_AILMENT] & AIL_TOOTHACHE) !== 0) lines.push('Toothache');
  for (const p of SPECIAL_PARTS) {
    if (vals[p] >= PART_LOST) lines.push(`${PART_NAMES[p]} gone`);
  }
  if (sightOf(vals) < SIGHT_HALF) lines.push('Half blind');
  if (moveOf(vals) < MOVE_LIMP) lines.push('Limping');
  for (const p of LIMBS) {
    if (vals[p] <= 0) lines.push(`Broken ${PART_NAMES[p].toLowerCase()}`);
  }
  return lines;
}

interface ShapeDef {
  part: number;
  tag: 'rect' | 'circle';
  attrs: Record<string, string>;
  /** Centre of the small x drawn over a lost part. */
  mx: number;
  my: number;
}

// Silhouette in a 56 x 84 box. Left and right are the gnome's own sides as drawn (left on the left).
const SHAPES: ShapeDef[] = [
  { part: PART_HEAD, tag: 'circle', attrs: { cx: '28', cy: '12', r: '9' }, mx: 28, my: 12 },
  { part: PART_EAR_L, tag: 'circle', attrs: { cx: '18.5', cy: '12', r: '2.2' }, mx: 18.5, my: 12 },
  { part: PART_EAR_R, tag: 'circle', attrs: { cx: '37.5', cy: '12', r: '2.2' }, mx: 37.5, my: 12 },
  { part: PART_EYE_L, tag: 'circle', attrs: { cx: '24.5', cy: '10.5', r: '1.7' }, mx: 24.5, my: 10.5 },
  { part: PART_EYE_R, tag: 'circle', attrs: { cx: '31.5', cy: '10.5', r: '1.7' }, mx: 31.5, my: 10.5 },
  { part: PART_MOUTH, tag: 'rect', attrs: { x: '25', y: '16', width: '6', height: '2', rx: '1' }, mx: 28, my: 17 },
  { part: PART_TORSO, tag: 'rect', attrs: { x: '20', y: '23', width: '16', height: '22', rx: '4' }, mx: 28, my: 34 },
  { part: PART_ARM_L, tag: 'rect', attrs: { x: '11', y: '24', width: '6.5', height: '22', rx: '3' }, mx: 14, my: 35 },
  { part: PART_ARM_R, tag: 'rect', attrs: { x: '38.5', y: '24', width: '6.5', height: '22', rx: '3' }, mx: 42, my: 35 },
  { part: PART_HAND_L, tag: 'circle', attrs: { cx: '14', cy: '49', r: '3.2' }, mx: 14, my: 49 },
  { part: PART_HAND_R, tag: 'circle', attrs: { cx: '42', cy: '49', r: '3.2' }, mx: 42, my: 49 },
  { part: PART_LEG_L, tag: 'rect', attrs: { x: '20', y: '46', width: '7', height: '33', rx: '3' }, mx: 23.5, my: 62 },
  { part: PART_LEG_R, tag: 'rect', attrs: { x: '29', y: '46', width: '7', height: '33', rx: '3' }, mx: 32.5, my: 62 },
];

const DROP_PATH = 'M50 26 Q55 33 55 37 A5 5 0 0 1 45 37 Q45 33 50 26 Z';

interface ShapeView {
  part: number;
  shape: SVGElement;
  mark: SVGElement;
  fill: string;
  lost: boolean;
}

export function createBodyHud(ui: HTMLElement): BodyHud {
  const root = document.createElement('div');
  root.id = 'gz3-body';
  root.style.cssText = ROOT_CSS;
  const style = document.createElement('style');
  style.textContent = CSS;

  const sight = document.createElement('div');
  sight.className = 'gz3-sight';

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'gz3-doll';
  btn.setAttribute('aria-label', 'Body: tap to list injuries');
  btn.setAttribute('aria-expanded', 'false');

  const svg = svgEl('svg', { viewBox: '0 0 56 84', width: '46', height: '70', role: 'img' });
  const views: ShapeView[] = SHAPES.map((def) => {
    const fill = partColor(100);
    const shape = svgEl(def.tag, { ...def.attrs, fill });
    const mark = svgEl('path', {
      d: `M${def.mx - 3} ${def.my - 3} L${def.mx + 3} ${def.my + 3} M${def.mx + 3} ${def.my - 3} L${def.mx - 3} ${def.my + 3}`,
      stroke: '#ff3b3b', 'stroke-width': '1.6', 'stroke-linecap': 'round', fill: 'none', display: 'none',
    });
    svg.append(shape, mark);
    return { part: def.part, shape, mark, fill, lost: false };
  });
  const drop = svgEl('path', { d: DROP_PATH, class: 'gz3-drop', fill: '#c9a27a', stroke: '#6b4a2e', 'stroke-width': '0.8', display: 'none' });
  svg.append(drop);
  btn.append(svg);

  const list = document.createElement('div');
  list.className = 'gz3-list';
  list.style.display = 'none';

  let open = false;
  let lastLines = '';
  let lastOpacity = '';
  let dropOn = false;
  let dropPulse = false;

  // Stop taps on the doll from reaching the game's look / fire controls underneath.
  for (const type of ['pointerdown', 'touchstart', 'mousedown']) {
    btn.addEventListener(type, (e) => e.stopPropagation());
  }
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    open = !open;
    list.style.display = open ? 'block' : 'none';
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
  });

  root.append(style, sight, btn, list);
  ui.append(root);

  return {
    update(vals: ArrayLike<number> | null): void {
      if (!vals) {
        root.style.display = 'none';
        return;
      }
      root.style.display = '';

      for (const v of views) {
        const value = vals[v.part];
        const lost = value >= PART_LOST;
        const fill = partColor(value);
        if (fill !== v.fill) {
          v.fill = fill;
          v.shape.setAttribute('fill', fill);
        }
        if (lost !== v.lost) {
          v.lost = lost;
          v.mark.setAttribute('display', lost ? 'inline' : 'none');
        }
      }

      const bleed = vals[PLANE_BLEED];
      const show = bleed > 0;
      if (show !== dropOn) {
        dropOn = show;
        drop.setAttribute('display', show ? 'inline' : 'none');
      }
      const pulse = bleed >= BLEED_BADLY;
      if (pulse !== dropPulse) {
        dropPulse = pulse;
        drop.setAttribute('class', pulse ? 'gz3-drop gz3-pulse' : 'gz3-drop');
      }

      const opacity = String(clamp(1 - sightOf(vals), 0, 1));
      if (opacity !== lastOpacity) {
        lastOpacity = opacity;
        sight.style.opacity = opacity;
      }

      const lines = bodyLines(vals);
      const key = lines.join('|');
      if (key !== lastLines) {
        lastLines = key;
        list.replaceChildren();
        if (lines.length === 0) {
          const ok = document.createElement('div');
          ok.textContent = 'No injuries';
          list.append(ok);
        }
        for (const line of lines) {
          const row = document.createElement('div');
          row.textContent = line;
          list.append(row);
        }
      }
    },
    dispose(): void {
      root.remove();
    },
  };
}
