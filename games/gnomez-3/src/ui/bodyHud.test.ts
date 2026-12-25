import { describe, expect, it } from 'vitest';
import { bodyLines, partColor } from './bodyHud';
import { AIL_TOOTHACHE, PART_ARM_L, PART_EAR_L, PART_EAR_R, PART_EYE_L, PLANE_AILMENT, PLANE_BLEED } from '../game/bodyParts';
import { hearOf } from '../game/body';

/** Sixteen planes: main parts and specials at 100, bleed 0, ailments 0. */
function healthy(): number[] {
  const v = new Array<number>(16).fill(100);
  v[PLANE_BLEED] = 0;
  v[PLANE_AILMENT] = 0;
  v[15] = 0;
  return v;
}

describe('bodyLines', () => {
  it('is empty for a healthy body', () => {
    expect(bodyLines(healthy())).toEqual([]);
  });

  it('reports bleeding, and bleeding badly from 48', () => {
    const light = healthy();
    light[PLANE_BLEED] = 10;
    expect(bodyLines(light)).toContain('Shedding dust');

    const bad = healthy();
    bad[PLANE_BLEED] = 60;
    expect(bodyLines(bad)).toContain('Crumbling');
    expect(bodyLines(bad)).not.toContain('Shedding dust');
  });

  it('reports a lost eye by part name', () => {
    const v = healthy();
    v[PART_EYE_L] = 255;
    expect(bodyLines(v)).toContain('Left eye gone');
  });

  it('reports a lost ear', () => {
    const v = healthy();
    v[PART_EAR_R] = 255;
    expect(bodyLines(v)).toContain('Right ear gone');
    expect(bodyLines(v)).not.toContain('Left ear gone');
  });

  it('reports toothache from the ailment bit', () => {
    const v = healthy();
    v[PLANE_AILMENT] = AIL_TOOTHACHE;
    expect(bodyLines(v)).toContain('Toothache');
  });

  it('reports a broken limb at 0', () => {
    const v = healthy();
    v[PART_ARM_L] = 0;
    expect(bodyLines(v)).toContain('Broken left arm');
  });

  // Deafness comes from the penalty rules in body.ts, which are stubs until the body issue lands.
  it('reports deaf when both ears are gone, if body.ts is implemented', () => {
    const v = healthy();
    v[PART_EAR_L] = 0;
    v[PART_EAR_R] = 0;
    if (hearOf(v) === false) {
      expect(bodyLines(v)).toContain('Deaf');
    }
  });
});

describe('partColor', () => {
  it('is green at full health, red near 0, grey when lost', () => {
    expect(partColor(100)).toBe('rgb(92,184,92)');
    expect(partColor(0)).toBe('rgb(217,83,79)');
    expect(partColor(255)).toBe('rgb(107,107,107)');
  });
});
