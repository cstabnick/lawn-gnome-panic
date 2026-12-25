// Round trip: the estates save text (key gta-estates-v1) keeps its shape after the registry store took over.
import { describe, expect, it } from 'vitest';
import { createDeedStore } from './deeds';
import type { LockupStorage } from './types';

class MemStorage implements LockupStorage {
  data = new Map<string, string>();
  getItem(k: string): string | null { return this.data.get(k) ?? null; }
  setItem(k: string, v: string): void { this.data.set(k, v); }
}

const OLD = '{"v":1,"owned":{"air":false,"water":true}}';

describe('deeds store (registry)', () => {
  it('grant then revoke gives back the old text', () => {
    const st = new MemStorage();
    st.setItem('gta-estates-v1', OLD);
    const s = createDeedStore(st);
    expect(s.owns('water')).toBe(true);
    s.grant('air');
    expect(st.getItem('gta-estates-v1')).toBe('{"v":1,"owned":{"air":true,"water":true}}');
    s.revoke('air');
    expect(st.getItem('gta-estates-v1')).toBe(OLD);
  });
});
