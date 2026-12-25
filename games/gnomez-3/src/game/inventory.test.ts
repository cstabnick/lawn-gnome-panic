import { describe, expect, it, vi } from 'vitest';
import type { KernelViews } from '../sim/kernelStream';
import { MOVE, REPEL, SERUM } from '../config';
import { add, count, createInventory, drinkFromWater, remove, tickCarried, use, weightKg, type UseCtx } from './inventory';
import { bleedOf, bodyBlast, bodyInit, hasToothache, partValue } from './body';
import { AIL_TOOTHACHE, PART_ARM_L, PLANE_AILMENT, PLANE_BLEED, bodyIndex } from './bodyParts';

const UID = 7;

// body.ts is a stub until the TS body worker lands: the tests that need the real rules skip while it is one.
const bodyImplemented = bodyBlast(new Uint8Array(16 * 262144), 0, 100, () => 0.5).hpDamage > 0;
const itIfBody = bodyImplemented ? it : it.skip;

function makeViews(slotUid = UID): KernelViews {
  const u8 = () => new Uint8Array(4);
  const views = {
    agUid: new Uint32Array([0, slotUid, 0, 0]),
    agInvFood: u8(), agInvWater: u8(), agInvMeds: u8(), agInvMats: u8(), agInvGear: u8(),
    agHunger: u8(), agThirst: u8(), agHp: u8(), agInfection: u8(), serum: u8(),
    body: new Uint8Array(16 * 262144),
  };
  views.agHunger[1] = 20;
  views.agThirst[1] = 20;
  views.agHp[1] = 80;
  bodyInit(views.body, 1);
  return views as unknown as KernelViews;
}

function makeKernel() {
  return { setSerum: vi.fn(), placeRepel: vi.fn() };
}

function makeCtx(views = makeViews(), kernel = makeKernel()): UseCtx {
  return { views, kernel, uid: UID, tileX: 100, tileY: 200 };
}

describe('inventory', () => {
  it('eat raises hunger and lowers invFood', () => {
    const views = makeViews();
    const ctx = makeCtx(views);
    const inv = createInventory();
    add(inv, 'food', 2, ctx);
    const r = use(inv, 'food', ctx);
    expect(r.ok).toBe(true);
    expect(views.agHunger[1]).toBe(66);
    expect(views.agInvFood[1]).toBe(1);
  });

  it('eat caps hunger at 100', () => {
    const views = makeViews();
    views.agHunger[1] = 90;
    const ctx = makeCtx(views);
    const inv = createInventory();
    add(inv, 'food', 1, ctx);
    use(inv, 'food', ctx);
    expect(views.agHunger[1]).toBe(100);
  });

  it('drink raises thirst and lowers invWater', () => {
    const views = makeViews();
    const ctx = makeCtx(views);
    const inv = createInventory();
    add(inv, 'water', 1, ctx);
    expect(use(inv, 'water', ctx).ok).toBe(true);
    expect(views.agThirst[1]).toBe(68);
    expect(views.agInvWater[1]).toBe(0);
  });

  it('drinkFromWater raises thirst', () => {
    const views = makeViews();
    expect(drinkFromWater(views, UID).ok).toBe(true);
    expect(views.agThirst[1]).toBe(68);
  });

  it('meds cures infection 100 and refuses at 200', () => {
    const views = makeViews();
    const ctx = makeCtx(views);
    const inv = createInventory();
    add(inv, 'meds', 2, ctx);

    views.agInfection[1] = 100;
    expect(use(inv, 'meds', ctx).ok).toBe(true);
    expect(views.agInfection[1]).toBe(0);
    expect(views.agInvMeds[1]).toBe(1);

    views.agInfection[1] = 200;
    const r = use(inv, 'meds', ctx);
    expect(r.ok).toBe(false);
    expect(r.message).toBe('too late for meds');
    expect(views.agInvMeds[1]).toBe(1);
  });

  it('meds refuse with nothing to treat (no infection, no wounds)', () => {
    const ctx = makeCtx();
    const inv = createInventory();
    add(inv, 'meds', 1, ctx);
    expect(use(inv, 'meds', ctx).message).toBe('nothing to treat');
    expect(count(inv, 'meds', ctx)).toBe(1);
  });

  itIfBody('meds on wounds lower the bleed, heal main parts and are used up', () => {
    const views = makeViews();
    const ctx = makeCtx(views);
    const inv = createInventory();
    add(inv, 'meds', 1, ctx);
    views.body[bodyIndex(PLANE_BLEED, 1)] = 60;
    views.body[bodyIndex(PART_ARM_L, 1)] = 50;
    const r = use(inv, 'meds', ctx);
    expect(r).toEqual({ ok: true, message: 'The meds dull the pain. Cracks close a little.' });
    expect(count(inv, 'meds', ctx)).toBe(0);
    expect(bleedOf(views.body, 1)).toBeLessThan(60);
    expect(partValue(views.body, 1, PART_ARM_L)).toBeGreaterThan(50);
  });

  it('bandage refuses with no crack shedding dust', () => {
    const ctx = makeCtx();
    const inv = createInventory();
    add(inv, 'bandage', 2, ctx);
    expect(use(inv, 'bandage', ctx)).toEqual({ ok: false, message: 'no crack to bind' });
    expect(count(inv, 'bandage', ctx)).toBe(2);
  });

  itIfBody('bandage stops the bleeding and is used up', () => {
    const views = makeViews();
    const ctx = makeCtx(views);
    const inv = createInventory();
    add(inv, 'bandage', 2, ctx);
    views.body[bodyIndex(PLANE_BLEED, 1)] = 40;
    expect(use(inv, 'bandage', ctx)).toEqual({ ok: true, message: 'You bind the crack. The dust stops.' });
    expect(bleedOf(views.body, 1)).toBe(0);
    expect(count(inv, 'bandage', ctx)).toBe(1);
  });

  it('pliers refuse without a bad tooth and are kept', () => {
    const ctx = makeCtx();
    const inv = createInventory();
    add(inv, 'pliers', 1, ctx);
    expect(use(inv, 'pliers', ctx)).toEqual({ ok: false, message: 'no bad tooth' });
    expect(count(inv, 'pliers', ctx)).toBe(1);
  });

  itIfBody('pliers pull a bad tooth, numb the mouth and are not used up', () => {
    const views = makeViews();
    const ctx = makeCtx(views);
    const inv = createInventory();
    add(inv, 'pliers', 1, ctx);
    views.body[bodyIndex(PLANE_AILMENT, 1)] = AIL_TOOTHACHE;
    expect(hasToothache(views.body, 1)).toBe(true);
    const r = use(inv, 'pliers', ctx);
    expect(r).toEqual({ ok: true, message: 'You pull the bad tooth. Your mouth is numb: no talking for a while.' });
    expect(hasToothache(views.body, 1)).toBe(false);
    expect(count(inv, 'pliers', ctx)).toBe(1);
  });

  it('serum calls setSerum with 45 once', () => {
    const kernel = makeKernel();
    const ctx = makeCtx(makeViews(), kernel);
    const inv = createInventory();
    add(inv, 'serum', 1, ctx);
    expect(use(inv, 'serum', ctx).ok).toBe(true);
    expect(SERUM.freezeTicks / 8).toBe(45);
    expect(kernel.setSerum).toHaveBeenCalledTimes(1);
    expect(kernel.setSerum).toHaveBeenCalledWith(1, 45);
  });

  it('torch lights, then tickCarried stamps and counts down', () => {
    const kernel = makeKernel();
    const ctx = makeCtx(makeViews(), kernel);
    const inv = createInventory();
    add(inv, 'torch', 1, ctx);
    expect(use(inv, 'torch', ctx).ok).toBe(true);
    expect(inv.torchLit).toBe(REPEL.torchBurnTicks);
    expect(count(inv, 'torch')).toBe(0);

    expect(use(inv, 'torch', ctx).ok).toBe(false);

    tickCarried(inv, ctx);
    expect(inv.torchLit).toBe(REPEL.torchBurnTicks - 1);
    expect(kernel.placeRepel).toHaveBeenLastCalledWith(100, 200, REPEL.torchRadiusTiles, 255);

    inv.torchLit = 1;
    kernel.placeRepel.mockClear();
    tickCarried(inv, ctx);
    expect(inv.torchLit).toBe(0);
    expect(kernel.placeRepel).not.toHaveBeenCalled();

    tickCarried(inv, ctx);
    expect(inv.torchLit).toBe(0);
  });

  it('sourgrass lights the torch from a bundle', () => {
    const ctx = makeCtx();
    const inv = createInventory();
    add(inv, 'sourgrass', 2, ctx);
    expect(use(inv, 'sourgrass', ctx).ok).toBe(true);
    expect(inv.torchLit).toBe(REPEL.torchBurnTicks);
    expect(count(inv, 'sourgrass')).toBe(1);
    expect(use(inv, 'sourgrass', ctx).message).toBe('already lit');
  });

  it('candle and brazier call placeRepel with their radii', () => {
    const kernel = makeKernel();
    const ctx = makeCtx(makeViews(), kernel);
    const inv = createInventory();
    add(inv, 'candle', 1, ctx);
    add(inv, 'brazier', 1, ctx);
    expect(use(inv, 'candle', ctx).ok).toBe(true);
    expect(kernel.placeRepel).toHaveBeenLastCalledWith(100, 200, 2, 255);
    expect(use(inv, 'brazier', ctx).ok).toBe(true);
    expect(kernel.placeRepel).toHaveBeenLastCalledWith(100, 200, REPEL.brazierRadiusTiles, 255);
    expect(kernel.placeRepel).toHaveBeenCalledTimes(2);
  });

  it('add respects max', () => {
    const ctx = makeCtx();
    const inv = createInventory();
    expect(add(inv, 'brazier', 5, ctx)).toBe(1);
    expect(add(inv, 'brazier', 1, ctx)).toBe(0);
    expect(add(inv, 'food', 20, ctx)).toBe(12);
    expect(count(inv, 'food', ctx)).toBe(12);
  });

  it('add respects the carry weight', () => {
    const ctx = makeCtx();
    const inv = createInventory();
    expect(MOVE.loadKgMax).toBe(30);
    // 26.6 kg carried: black dew 4, scrap 4.8, gear 3, food 6, water 6, serum 1.6, meds 1.2.
    expect(add(inv, 'black-dew', 4, ctx)).toBe(4);
    expect(add(inv, 'mats', 12, ctx)).toBe(12);
    expect(add(inv, 'gear', 10, ctx)).toBe(10);
    expect(add(inv, 'food', 12, ctx)).toBe(12);
    expect(add(inv, 'water', 12, ctx)).toBe(12);
    expect(add(inv, 'serum', 4, ctx)).toBe(4);
    expect(add(inv, 'meds', 6, ctx)).toBe(6);
    expect(weightKg(inv, ctx)).toBeCloseTo(26.6);
    // Brazier is 3 kg: 3.4 kg spare, so it fits. Then 0.4 kg spare fits two candles at 0.2 kg.
    expect(add(inv, 'brazier', 1, ctx)).toBe(1);
    expect(add(inv, 'candle', 6, ctx)).toBe(2);
    expect(weightKg(inv, ctx)).toBeLessThanOrEqual(MOVE.loadKgMax + 1e-6);
  });

  it('remove returns the amount removed', () => {
    const ctx = makeCtx();
    const inv = createInventory();
    add(inv, 'water', 3, ctx);
    expect(remove(inv, 'water', 5, ctx)).toBe(3);
    expect(count(inv, 'water', ctx)).toBe(0);
    expect(remove(inv, 'water', 1, ctx)).toBe(0);
  });

  it('use with no item fails', () => {
    const ctx = makeCtx();
    const inv = createInventory();
    const r = use(inv, 'food', ctx);
    expect(r.ok).toBe(false);
    expect(r.message).toBe('You are not carrying food.');
  });

  it('use fails when uid has no agent', () => {
    const ctx = { ...makeCtx(), uid: 999 };
    const inv = createInventory();
    inv.items.candle = 1;
    expect(use(inv, 'candle', ctx).ok).toBe(false);
    expect(inv.items.candle).toBe(1);
  });

  it('no-use items refuse', () => {
    const ctx = makeCtx();
    const inv = createInventory();
    add(inv, 'mats', 1, ctx);
    add(inv, 'black-dew', 1, ctx);
    expect(use(inv, 'mats', ctx)).toEqual({ ok: false, message: 'Materials for building.' });
    expect(use(inv, 'black-dew', ctx)).toEqual({ ok: false, message: 'Fuel for a vehicle.' });
  });
});
