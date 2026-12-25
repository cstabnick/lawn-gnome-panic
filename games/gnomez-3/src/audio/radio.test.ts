import { describe, expect, it } from 'vitest';
import { RADIO_STATIONS } from './radio';

const SITES = ['glasshouse', 'shed', 'water-butt', 'kiln', 'mast', 'fence-gate', 'grey-garden'];

describe('radio stations', () => {
  it('has unique ids and id 0 is Off with no broadcasts', () => {
    expect(new Set(RADIO_STATIONS.map((s) => s.id)).size).toBe(RADIO_STATIONS.length);
    expect(RADIO_STATIONS[0]).toMatchObject({ id: 0, name: 'Off' });
    expect(RADIO_STATIONS[0].broadcasts).toHaveLength(0);
  });
  it('carries valid rumours, at least 6', () => {
    const rumours = RADIO_STATIONS.flatMap((s) => s.broadcasts.flatMap((b) => (b.rumour ? [b.rumour] : [])));
    expect(rumours.length).toBeGreaterThanOrEqual(6);
    for (const r of rumours) {
      expect(SITES).toContain(r.site);
      expect(r.quality).toBeGreaterThanOrEqual(0.3);
      expect(r.quality).toBeLessThanOrEqual(0.9);
    }
  });
});
