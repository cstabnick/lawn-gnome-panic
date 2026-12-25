// Gnome Theft Auto HUD faces and meters: the Clay and Hat Watch face art, the hat pips. Moved verbatim from hud.ts.
import { damagedDef, getPrefab, prefabIcon } from '@lawn/prefabs';
import { MAX_HEAT } from '../config';
import { Z } from '../ui/layers';
import { clamp01 } from './hudText';

/*
 * The two meters are faces, after the Doom status face: the head shows the level in five stages. Clay has a bar beside
 * it and the Hat Watch a row of hat pips, so the exact amount reads at a glance.
 *  - Clay (life): the face cracks and chunks off as health drops, down to a crumbled head.
 *  - Hat Watch (wanted): the face goes from calm to alarmed as the watch rises, and gets a cap from the second stage.
 */
/** Chunks knocked out of a life head: [shape, the stage at or below which it is gone]. */
const CHUNKS: [string, number][] = [
  ['19,4 30,5 28,13 22,10 18,8', 3],
  ['3,20 8,19 9,27 4,28', 2],
  ['3,8 9,6 8,13 4,14', 1],
  ['9,3 17,2 16,8 10,9', 0],
];
/** Cracks in a life head: [line, the stage at or below which it shows]. */
const CRACKS: [string, number][] = [
  ['17,6 15,11 18,14 16,19', 3],
  ['9,13 12,15 10,19', 2],
  ['23,15 21,19 24,22', 1],
];
const eye = (x: number, y: number, ink: string, r = 1.3) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${ink}" stroke="none"/>`;
const EYES_X = '<path d="M9.5 12.5 L13 15.5 M13 12.5 L9.5 15.5 M19 12.5 L22.5 15.5 M22.5 12.5 L19 15.5"/>';
/** Hat Watch's police cap, with its badge: it marks the wanted face as a cop-watch gnome, never a plain gnome. */
const COP_CAP = '<path d="M6.5 10.5 Q16 -1 25.5 10.5 Z" fill="#2f55d4"/>' +
  '<path d="M4.5 10.6 H27.5" stroke="#1d3aa0" stroke-width="2"/>' +
  '<circle cx="16" cy="6.8" r="1.5" fill="#ffd23f" stroke="none"/>';
/** THE HOA's obsidian-and-gold enforcement cap for heat stage 4. */
const HOA_CAP = '<path d="M6.5 10.5 Q16 -1 25.5 10.5 Z" fill="#18181f"/>' +
  '<path d="M4.5 10.6 H27.5" stroke="#d4af37" stroke-width="2"/>' +
  '<polygon points="16,4.5 18.2,7.4 16,9 13.8,7.4" fill="#d4af37" stroke="none"/>';
/** The smug gnome's pointed red hat. */
const GNOME_HAT = '<path d="M16 -1 L21.5 8.4 L10.5 8.4 Z" fill="#c8322b"/>' +
  '<rect x="9" y="7" width="14" height="2.4" rx="1.2" fill="#c8322b"/>';

/**
 * The features of a face for a stage. Life: 4 is a smug gnome (half-lidded, smirking), and it falls to a crumbled 0.
 * Wanted: 0 is a stern cop-watch gnome and 4 is furious and shouting.
 */
function featuresSvg(kind: 'life' | 'wanted', stage: number, ink: string): string {
  if (kind === 'life') {
    const smugEyes = '<path d="M9.5 14 Q12 12.2 14.5 14 M17.5 14 Q20 12.2 22.5 14"/>';
    const mouths = [
      '<path d="M10 23.5 L12 21.5 L14 23.5 L16 21.5 L18 23.5 L20 21.5 L22 23.5"/>',
      '<ellipse cx="16" cy="22.5" rx="2.2" ry="1.6"/>',
      '<path d="M11 23 Q16 20 21 23"/>',
      '<path d="M12 21.5 Q17 22.5 21.5 20"/>',
      '<path d="M12 21.5 Q17.5 24.5 21.5 19.5"/>',
    ];
    const eyes = stage <= 1 ? EYES_X : stage === 2 ? '<path d="M10 13.5 L13.5 14.5 M18.5 14.5 L22 13.5"/>' : smugEyes;
    return eyes + mouths[stage];
  }
  const eyes = eye(12, 14, ink) + eye(20, 14, ink);
  const brows = (y1: number, y2: number, w: number) =>
    `<path d="M9.5 ${y1} L13.5 ${y2} M18.5 ${y2} L22.5 ${y1}" stroke-width="${w}"/>`;
  switch (stage) {
    case 0: return eyes + brows(12, 12, 1.3) + '<path d="M11.5 22 H20.5"/>' + COP_CAP;
    case 1: return eyes + brows(11.2, 12.2, 1.4) + '<path d="M11.5 22.5 Q16 21.5 20.5 22.5"/>' + COP_CAP;
    case 2: return eyes + brows(10, 11.8, 1.4) + '<path d="M11 23 Q16 21 21 23"/>' + COP_CAP;
    case 3: return eye(12, 14, ink, 1.5) + eye(20, 14, ink, 1.5) + brows(9.8, 11.5, 1.6) + '<path d="M11 23.5 Q16 19.5 21 23.5"/>' + COP_CAP;
    default:
      return `<path d="M9.5 13.5 L14.5 14.5 M17.5 14.5 L22.5 13.5"/>` +
        `<ellipse cx="16" cy="22.5" rx="2.6" ry="2.2" fill="${ink}" stroke="none"/>` + HOA_CAP;
  }
}

let maskSeq = 0;
/**
 * A meter face: `stage` (0..4) sets its look. No ring round it (G9#16): a ring made the faces read as round buttons; the
 * amount now shows beside the face (Clay's bar, the Hat Watch's hat pips).
 */
function faceSvg(kind: 'life' | 'wanted', stage: number, color: string): string {
  const s = Math.max(0, Math.min(4, stage));
  const life = kind === 'life';
  const ink = life ? '#2b1b10' : '#ffffff';
  const headFill = life ? color : s === 4 ? '#8a2a2a' : 'rgba(255,255,255,.14)';
  const head = `<circle cx="16" cy="16" r="11.5" fill="${headFill}" stroke="rgba(255,255,255,.85)" stroke-width="1.1"/>`;
  let body = head;
  if (life) {
    const id = `gta-crumb-${++maskSeq}`;
    const gone = CHUNKS.filter(([, at]) => s <= at).map(([pts]) => `<polygon points="${pts}" fill="#000"/>`).join('');
    const cracks = CRACKS.filter(([, at]) => s <= at).map(([pts]) => `<polyline points="${pts}"/>`).join('');
    body = `<mask id="${id}"><rect width="32" height="32" fill="#fff"/>${gone}</mask>` +
      `<g mask="url(#${id})">${head}<g fill="none" stroke="rgba(40,20,10,.75)" stroke-width="0.9">${cracks}</g></g>`;
  }
  const feat = `<g fill="none" stroke="${ink}" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round">${featuresSvg(kind, s, ink)}</g>`;
  return `<svg viewBox="0 0 32 32" aria-hidden="true">${body}${life ? GNOME_HAT : ''}${feat}</svg>`;
}

/**
 * The 3D face for a meter at a damage level (gta-faces.ts), as a picture. Null without WebGL, and the SVG face is used.
 * Level 0 is the healthy or calm face; the stages are cumulative.
 */
function faceArt(kind: 'life' | 'wanted', level: number): string | null {
  const base = getPrefab(kind === 'life' ? 'gta-face-clay' : 'gta-face-wanted');
  if (!base) return null;
  try {
    return prefabIcon(damagedDef(base, level), { size: 96, yaw: 0, variant: `lv${level}` });
  } catch {
    return null;
  }
}

/** Draws a meter face: its 3D face at `level`, or the SVG face if there is no picture. */
export function drawMeter(slot: HTMLElement, kind: 'life' | 'wanted', level: number, color: string): void {
  const art = faceArt(kind, level);
  if (!art) {
    const stage = kind === 'life' ? 4 - level : level;
    slot.innerHTML = faceSvg(kind, stage, color);
    return;
  }
  const img = document.createElement('img');
  img.src = art;
  img.alt = '';
  slot.replaceChildren(img);
}

/** How many Hat Watch pips there are: one per watch level (the last is THE HOA's gold one). */
export const HEAT_PIPS = Math.max(MAX_HEAT, 4);

/**
 * The Hat Watch level as pips (G9#16, the GTA stars in gnome style): `lit` pointed hats filled, the next one part-filled
 * by the fraction. Pip i is lit when heat >= i + 1. THE HOA's pip (the last) is gold.
 */
export function heatPips(heat: number): { lit: number; part: number } {
  const h = Math.max(0, Math.min(HEAT_PIPS, heat));
  const lit = Math.floor(h + 1e-6);
  return { lit, part: lit >= HEAT_PIPS ? 0 : h - lit };
}

/** One pointed-hat pip: `fill` 0..1 is how much of it is coloured (from the brim up). */
function pipSvg(fill: number, gold: boolean): string {
  const color = gold ? '#d4af37' : '#d93636';
  const id = `gta-pip-${++maskSeq}`;
  const top = (18 - 17 * clamp01(fill)).toFixed(2);
  const hat = 'M8 1 L14.5 15 H1.5 Z';
  const cls = fill >= 1 ? 'gta-pip lit' : 'gta-pip';
  return `<svg class="${cls}" viewBox="0 0 16 18" aria-hidden="true"><defs><clipPath id="${id}"><rect x="0" y="${top}" width="16" height="18"/></clipPath></defs>` +
    `<path d="${hat}" fill="rgba(0,0,0,.45)" stroke="rgba(255,255,255,.7)" stroke-width="1.1" stroke-linejoin="round"/>` +
    `<path d="${hat}" fill="${color}" clip-path="url(#${id})"/>` +
    `<rect x="0.5" y="14.6" width="15" height="2.6" rx="1.3" fill="${fill > 0 ? color : 'rgba(255,255,255,.55)'}"/></svg>`;
}

/** The Hat Watch pips as SVG. */
export function pipsSvg(heat: number): string {
  const { lit, part } = heatPips(heat);
  let out = '';
  for (let i = 0; i < HEAT_PIPS; i++) out += pipSvg(i < lit ? 1 : i === lit ? part : 0, i === HEAT_PIPS - 1);
  return out;
}
