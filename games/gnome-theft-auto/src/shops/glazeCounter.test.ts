import { describe, expect, it, vi } from 'vitest';
import { openGlazeAtCounter } from './glazeCounter';
import type { Vehicle } from '../types';

// node:fs is loaded untyped: the game's tsconfig has no node types.
const NODE_FS = 'node:fs';
const fs = (await import(/* @vite-ignore */ NODE_FS)) as { readFileSync(p: URL, enc: 'utf8'): string };
const src = (p: string): string => fs.readFileSync(new URL(p, import.meta.url), 'utf8');

describe('glaze counter', () => {
  it('opens the sheet for the vehicle', () => {
    const v = {} as Vehicle; const open = vi.fn(); const say = vi.fn();
    expect(openGlazeAtCounter({ vehicle: () => v, open, say })).toBe('opened');
    expect(open).toHaveBeenCalledTimes(1);
    expect(open).toHaveBeenCalledWith(v);
    expect(say).not.toHaveBeenCalled();
  });
  it('says a line with no vehicle', () => {
    const open = vi.fn(); const say = vi.fn();
    expect(openGlazeAtCounter({ vehicle: () => null, open, say })).toBe('no-vehicle');
    expect(say.mock.calls[0][0].length).toBeGreaterThan(0);
    expect(open).not.toHaveBeenCalled();
  });
  it('interiors.ts has the counter spot and no old note', () => {
    const s = src('./interiors.ts');
    expect(s).not.toContain('glaze-bay-note');
    expect(s).toContain('export function setGlazeCounter');
    expect(s).toContain("id: 'glaze-counter'");
  });
  it('app/install/shops.ts routes the counter through garages.openGlaze, like the bay', () => {
    const s = src('../app/install/shops.ts');
    expect(s).toMatch(/setGlazeCounter\(\(\) => openGlazeAtCounter\(\{[^\n]*garages\.openGlaze\(v, true\)/);
    // The ?debug glaze.open hook moved to app/debugApi.ts (epic 4B).
    expect(src('../app/debugApi.ts')).toContain('garages.openGlaze(player.vehicle)');
  });
});
