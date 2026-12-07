// Rumours shrink the fuzzy circles round sites and ink areas of the crude map. E1 stub; E9.5 fills hearRumour.
import type { PlacedSite, SiteId } from '../game/types';

export interface MapKnowledge {
  /** Per chunk: 0 unknown, higher = better inked. */
  inked: Uint8Array;
  sites: { id: SiteId; x: number; y: number; radius: number }[];
}

export function hearRumour(k: MapKnowledge, site: PlacedSite, quality: number, rng: () => number): void {
  void k; void site; void quality; void rng;
  throw new Error('hearRumour: not implemented (E9.5)');
}
