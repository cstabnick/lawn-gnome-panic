// Round trip: the Lock-Up save text (key gta-lockup-v1) is the same shape after the registry store took over.
import { describe, expect, it } from 'vitest';
import { createLockupStore } from './store';
import type { LockupStorage, StorageKind, VehicleSnapshot } from './types';

class MemStorage implements LockupStorage {
  data = new Map<string, string>();
  getItem(k: string): string | null { return this.data.get(k) ?? null; }
  setItem(k: string, v: string): void { this.data.set(k, v); }
}

const CAP: Record<StorageKind, number> = { ground: 5, air: 0, water: 0 };
// The old hand-rolled shape: record fields in the order validRecord() writes them.
const OLD = '{"v":1,"slots":{"ground":[{"uid":"lk-a-0001","kind":"push-bike","variant":null,"name":"Bike","tint":3359641,"look":null,"hp":1,"enginePitch":null,"storedAt":1000}],"air":[],"water":[]}}';

describe('lockup store (registry)', () => {
  it('keeps the stored text the same across a load and an add-then-remove', () => {
    const st = new MemStorage();
    st.setItem('gta-lockup-v1', OLD);
    const s = createLockupStore(st, CAP, () => 2000, () => 0);
    expect(s.list('ground')).toHaveLength(1);
    const snap: VehicleSnapshot = { kind: 'push-bike' as VehicleSnapshot['kind'], variant: null, name: 'Bike', tint: 3359641, look: null, hp: 1, enginePitch: null };
    const added = s.add(snap, 'ground');
    expect(added).not.toBeNull();
    s.remove(added!.uid);
    expect(st.getItem('gta-lockup-v1')).toBe(OLD);
  });
});
