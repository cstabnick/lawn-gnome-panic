// R2-FX03: the minimap's pin cap (G9#15): the nearest few living pins stay full, objectives and players are never capped.
import { describe, expect, it } from 'vitest';
import { capMinimapPins } from './hud';

interface Pin { id: string; x: number; z: number; quest?: string; player?: boolean }
const pin = (id: string, x: number, z: number, extra: Partial<Pin> = {}): Pin => ({ id, x, z, ...extra });

describe('capMinimapPins', () => {
  it('keeps the nearest three non-objective, non-player pins', () => {
    const pins = [pin('a', 50, 0), pin('b', 10, 0), pin('c', 30, 0), pin('d', 20, 0), pin('e', 40, 0)];
    const kept = capMinimapPins(pins, 0, 0);
    expect([...kept].map((p) => p.id).sort()).toEqual(['b', 'c', 'd']);
  });

  it('never counts or caps objectives and players', () => {
    const quest = pin('q', 1, 1, { quest: 'Find it' });
    const other = pin('p', 2, 2, { player: true });
    const pins = [quest, other, pin('a', 10, 0), pin('b', 20, 0), pin('c', 30, 0), pin('d', 40, 0)];
    const kept = capMinimapPins(pins, 0, 0);
    expect(kept.has(quest)).toBe(false);
    expect(kept.has(other)).toBe(false);
    expect(kept.size).toBe(3);
  });

  it('honours the max argument', () => {
    const pins = [pin('a', 10, 0), pin('b', 20, 0)];
    expect(capMinimapPins(pins, 0, 0, 1).size).toBe(1);
    expect(capMinimapPins(pins, 0, 0, 0).size).toBe(0);
  });
});
