import { describe, expect, it } from 'vitest';
import { createGnomeModel, GNORMAN_LOOK } from '@lawn/gnome';
import { ANIMS } from './index';
import { applyPose } from './animator';
import { armPenetration } from './armClear';

// Every pose row, applied at full weight through applyPose, must leave each arm's inner face outside the torso
// (CylinderGeometry 0.18 top, 0.24 bottom, at y 0.48; arm box 0.1 x 0.3 x 0.1 on a pivot at +-ARM_X, y 0.62).
const SLACK = 0.002;

describe('arms stay out of the torso', () => {
  it('hang clear at rest', () => {
    expect(armPenetration(true, 0, 0, 0)).toBeLessThanOrEqual(0);
    expect(armPenetration(false, 0, 0, 0)).toBeLessThanOrEqual(0);
  });
  for (const row of ANIMS) {
    if (!row.parts.includes('armL') && !row.parts.includes('armR')) continue;
    it(`${row.id}: arms clear the torso`, () => {
      const model = createGnomeModel(GNORMAN_LOOK);
      for (let i = 0; i < 16; i++) {
        applyPose(model, row.parts, row.pose((i / 16) * row.duration * 0.999), 1);
        const l = model.arms!.left.rotation;
        const r = model.arms!.right.rotation;
        expect(armPenetration(true, l.x, l.y, l.z), `${row.id} armL t${i}`).toBeLessThanOrEqual(SLACK);
        expect(armPenetration(false, r.x, r.y, r.z), `${row.id} armR t${i}`).toBeLessThanOrEqual(SLACK);
      }
    });
  }
});
