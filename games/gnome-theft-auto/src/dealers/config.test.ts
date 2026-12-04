import { describe, expect, it } from 'vitest';
import { VEHICLES } from '../config';
import { DEALERS, DEALER_IDS } from './config';

describe('dealer stock', () => {
  for (const id of DEALER_IDS) {
    const stock = DEALERS[id].stock;

    it(`${id} stock is in price order`, () => {
      for (let i = 1; i < stock.length; i++) {
        expect(stock[i].price, `${stock[i].id} after ${stock[i - 1].id}`).toBeGreaterThanOrEqual(stock[i - 1].price);
      }
    });

    it(`${id} stock ids are unique`, () => {
      const ids = stock.map((s) => s.id);
      expect(new Set(ids).size).toBe(ids.length);
    });

    it(`${id} stock kinds exist in VEHICLES`, () => {
      for (const s of stock) expect(VEHICLES[s.kind], s.id).toBeDefined();
    });
  }

  it('the Forecourt sells the three E31 rides', () => {
    const ids = DEALERS.forecourt.stock.map((s) => s.id);
    expect(ids).toContain('ranger-buggy');
    expect(ids).toContain('shell-camper');
    expect(ids).toContain('cone-van');
  });

  it('the Pot Rod costs 600 and is honest about its speed', () => {
    const row = DEALERS.forecourt.stock.find((s) => s.id === 'pot-rod');
    expect(row?.price).toBe(600);
    expect(row?.blurb).toBe('All flame decals, no engine. No regrets.');
  });
});
