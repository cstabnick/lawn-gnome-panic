// Gnome dialogue lines keyed by line key. Stub until L3 (docs/roadmaps/homeward-gnome/E1-areas.md).
import type { GnomeId } from '../types';

export const LINES: Record<string, { who: GnomeId; text: string }[]> = {};

export function lineFor(key: string, n: number): { who: GnomeId; text: string } | null {
  const l = LINES[key];
  return l && l.length ? l[n % l.length] : null;
}
