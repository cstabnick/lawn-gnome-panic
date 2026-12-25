import { describe, expect, it } from 'vitest';
import { instantiate } from './kernelTestUtil';
import type { Kernel } from './kernelTestUtil';

// Body-part health in the kernel (assembly/body.ts). Plane p of slot i is at p * 262144 + i.
interface BodyKernel extends Kernel {
  getBodyPtr(): number;
  bodyInit(i: number): void;
  bodyHit(i: number, dmg: number, part: number): number;
  bodyBlast(i: number, strength: number): number;
  bodyMeds(i: number): void;
  bodyBandage(i: number): void;
  bodyDentist(i: number): number;
  bodyBleed(i: number): number;
  hasToothache(i: number): number;
  canHear(i: number): number;
  canSpeak(i: number): number;
  sightMul(i: number): number;
  moveMul(i: number): number;
  strikeMul(i: number): number;
  bodyLostMask(i: number): number;
  bodyRestore(i: number, mask: number): void;
}

const MAX_AG = 262144;
const SLOT = 5;
const HEAD = 0;
const TORSO = 1;
const LEG_L = 4;
const LEG_R = 5;
const EYE_L = 8;

async function kernel(): Promise<{ ex: BodyKernel; planes: Uint8Array }> {
  const ex = (await instantiate()) as BodyKernel;
  const planes = new Uint8Array(ex.memory.buffer, ex.getBodyPtr(), 16 * MAX_AG);
  return { ex, planes };
}

function get(planes: Uint8Array, plane: number, slot: number): number {
  return planes[plane * MAX_AG + slot];
}

describe('kernel body parts', () => {
  it('init gives every main and special part 100 and no bleed', async () => {
    const { ex, planes } = await kernel();
    ex.bodyInit(SLOT);
    for (let p = 0; p <= 12; p++) expect(get(planes, p, SLOT)).toBe(100);
    expect(get(planes, 13, SLOT)).toBe(0);
    expect(get(planes, 14, SLOT)).toBe(0);
    expect(get(planes, 15, SLOT)).toBe(0);
  });

  it('a head hit of 40 does 64 hp and wears the head to 60', async () => {
    const { ex, planes } = await kernel();
    ex.bodyInit(SLOT);
    expect(ex.bodyHit(SLOT, 40, HEAD)).toBe(64);
    expect(get(planes, HEAD, SLOT)).toBe(60);
  });

  it('a torso hit of 40 adds 18 bleed', async () => {
    const { ex, planes } = await kernel();
    ex.bodyInit(SLOT);
    ex.bodyHit(SLOT, 40, TORSO);
    expect(get(planes, 13, SLOT)).toBe(18);
    expect(ex.bodyBleed(SLOT)).toBe(18);
  });

  it('a restored lost eye reads 255 and the mask reports it', async () => {
    const { ex, planes } = await kernel();
    ex.bodyRestore(SLOT, 0b0000100);
    expect(get(planes, EYE_L, SLOT)).toBe(255);
    expect(ex.bodyLostMask(SLOT)).toBe(4);
  });

  it('both legs at 0 floor the move multiplier at 0.25', async () => {
    const { ex, planes } = await kernel();
    ex.bodyInit(SLOT);
    planes[LEG_L * MAX_AG + SLOT] = 0;
    planes[LEG_R * MAX_AG + SLOT] = 0;
    expect(ex.moveMul(SLOT)).toBeCloseTo(0.25, 5);
  });

  it('a bandage zeroes the bleed', async () => {
    const { ex, planes } = await kernel();
    ex.bodyInit(SLOT);
    ex.bodyHit(SLOT, 40, TORSO);
    ex.bodyBandage(SLOT);
    expect(get(planes, 13, SLOT)).toBe(0);
  });
});
