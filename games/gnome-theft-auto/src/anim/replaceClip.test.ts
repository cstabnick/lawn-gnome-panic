import { describe, expect, it } from 'vitest';
import { createGnomeModel, GNORMAN_LOOK } from '@lawn/gnome';
import { createAnimator } from './animator';
import { createProceduralLayer } from './procedural/layer';
import { ANIMS } from './index';

// A clip or layer that is replaced before it finishes must not leave its limbs posed: the next apply puts them back.
describe('replacing a running clip', () => {
  it('a layer replaced by a clip resets the legs it had splayed', () => {
    const model = createGnomeModel(GNORMAN_LOOK);
    const anim = createAnimator();
    const layer = createProceduralLayer({
      id: 'test-splay',
      parts: ['legL', 'legR'],
      solve: () => ({ legL: [0, 0, 0.4], legR: [0, 0, -0.4] }),
    });
    anim.playLayer(layer, () => ({}));
    anim.apply(model, 0.2);
    expect(model.legs!.left.rotation.z).not.toBe(0);

    const next = ANIMS.find((d) => d.id !== undefined)!;
    anim.play(next.id);
    anim.apply(model, 0.016);
    expect(model.legs!.left.rotation.z).toBe(0);
    expect(model.legs!.right.rotation.z).toBe(0);
  });
});
