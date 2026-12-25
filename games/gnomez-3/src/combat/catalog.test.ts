import { describe, expect, it } from 'vitest';
import { ATTACHMENTS, WEAPONS } from './catalog';
import type { WeaponId } from './types';

const weaponIds = Object.keys(WEAPONS) as WeaponId[];

describe('weapon catalog', () => {
  for (const id of weaponIds) {
    describe(id, () => {
      const w = WEAPONS[id];

      it('has a matching id', () => {
        expect(w.id).toBe(id);
      });

      it('has unique move ids', () => {
        const ids = w.moves.map((m) => m.id);
        expect(new Set(ids).size).toBe(ids.length);
      });

      it('picker names only existing moves with positive weights', () => {
        const ids = new Set(w.moves.map((m) => m.id));
        const p = w.picker;
        if (p.kind === 'random') {
          for (const e of p.pool) {
            expect(ids.has(e.move)).toBe(true);
            expect(e.weight).toBeGreaterThan(0);
          }
        } else if (p.kind === 'shuffle') {
          for (const name of p.pool) expect(ids.has(name)).toBe(true);
        } else {
          for (const step of p.steps) {
            for (const e of step) {
              expect(ids.has(e.move)).toBe(true);
              expect(e.weight).toBeGreaterThan(0);
            }
          }
        }
      });
    });
  }
});

describe('attachment catalog', () => {
  const weaponMoveIds = new Set(weaponIds.flatMap((id) => WEAPONS[id].moves.map((m) => m.id)));

  for (const id of Object.keys(ATTACHMENTS) as (keyof typeof ATTACHMENTS)[]) {
    describe(id, () => {
      const a = ATTACHMENTS[id];

      it('has a matching id', () => {
        expect(a.id).toBe(id);
      });

      it('addPool moves exist in addMoves', () => {
        const added = new Set((a.addMoves ?? []).map((m) => m.id));
        for (const p of a.addPool ?? []) {
          expect(added.has(p.entry.move)).toBe(true);
        }
      });

      it('addMoves ids do not clash with any weapon move id', () => {
        for (const m of a.addMoves ?? []) {
          expect(weaponMoveIds.has(m.id)).toBe(false);
        }
      });

      it('fits names only weapons with a socket of its slot', () => {
        for (const wid of a.fits ?? []) {
          expect(WEAPONS[wid].sockets).toContain(a.slot);
        }
      });
    });
  }
});
