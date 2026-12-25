// Gnome Theft Auto HUD text helpers: region card, evade label, rich text, dry colour. Moved verbatim from hud.ts.
import { WatchSearch } from '../types';
import { el } from '../core/dom';

const DRY_DARK = [120, 40, 20];
const DRY_LIGHT = [214, 140, 80];

/**
 * The region card's text (G9#31): the biome and the district, without the biome twice when the district already names
 * it ("Downtown Turfton", not "Turfton · Downtown Turfton").
 */
export function regionCardText(biome: string, district: string | null | undefined): string {
  if (!district) return biome;
  return district.toLowerCase().includes(biome.toLowerCase()) ? district : `${biome} · ${district}`;
}

/** E23: the one-line EVADE label under the hats. */
export function evadeLabel(s: WatchSearch): string {
  if (s.dispatchIn > 0) return `Units en route ${Math.ceil(s.dispatchIn)}s`;
  if (s.seen) return 'SEEN \u2014 break line of sight';
  if (!s.inside) return `Lying low ${Math.round(Math.max(0, Math.min(1, s.evade)) * 100)}%`;
  return 'Leave the circle';
}

/** Text where `{{Name}}` is drawn as a gold name. The only markup a quest line or a toast uses. */
export function richNodes(text: string): Node[] {
  return text.split(/\{\{(.+?)\}\}/).map((part, i) => (i % 2 === 1 ? el('span', 'gta-name', part) : document.createTextNode(part)));
}

export const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

export function dryColor(v: number): string {
  const t = clamp01(v);
  const c = (i: number) => Math.round(DRY_DARK[i] + (DRY_LIGHT[i] - DRY_DARK[i]) * t);
  return `rgb(${c(0)},${c(1)},${c(2)})`;
}
