import { afterEach, describe, expect, it } from 'vitest';
import { BUBBLE, clampBubble, hudCorners, pickShown, setToastRect } from './bubbleClamp';

const desk = { w: 960, h: 600 };
const phone = { w: 390, h: 844 };

describe('bubbleClamp', () => {
  it('caps a big bubble', () => {
    expect(clampBubble(480, 400, 1000, 350, desk).k).toBeCloseTo(BUBBLE.maxW / 1000);
    expect(clampBubble(195, 500, 1000, 350, phone).k).toBeCloseTo((0.6 * 390) / 1000);
    expect(clampBubble(480, 400, 200, 70, desk).k).toBe(1);
  });
  it('pulls a bubble off the right edge back inside', () => {
    const r = clampBubble(940, 400, 300, 100, desk);
    expect(r.cx + 150).toBeLessThanOrEqual(desk.w - BUBBLE.margin + 1e-6);
  });
  it('moves a bubble over the top-right corner below it', () => {
    const hud = hudCorners(desk)[1];
    const r = clampBubble(desk.w - 100, 40, 300, 100, desk);
    expect(r.cy - 50).toBeGreaterThanOrEqual(hud.y + hud.h);
  });
  it('keeps the two nearest', () => {
    const s = pickShown([{ id: 'a', dist: 9 }, { id: 'b', dist: 2 }, { id: 'c', dist: 5 }]);
    expect([...s].sort()).toEqual(['b', 'c']);
  });

  describe('toast stack', () => {
    afterEach(() => setToastRect(null));

    it('moves a bubble under the toast rect below it', () => {
      const toast = { x: 300, y: 100, w: 300, h: 60 };
      setToastRect(toast);
      const r = clampBubble(450, 130, 200, 60, desk);
      expect(r.k).toBe(1);
      expect(r.cy - 30).toBeGreaterThanOrEqual(toast.y + toast.h + BUBBLE.margin - 1e-6);
    });

    it('moves a bubble above the toast rect when there is no room below', () => {
      const toast = { x: 0, y: 350, w: 390, h: 450 };
      setToastRect(toast);
      const r = clampBubble(195, 500, 200, 60, phone);
      expect(r.k).toBe(1);
      expect(r.cy + 30).toBeLessThanOrEqual(toast.y - BUBBLE.margin + 1e-6);
    });

    it('hides a bubble when the toast rect leaves no room either side', () => {
      setToastRect({ x: 0, y: 0, w: 390, h: 844 });
      expect(clampBubble(195, 400, 200, 60, phone).k).toBe(0);
    });

    it('setToastRect(null) restores the old behaviour', () => {
      const before = clampBubble(450, 130, 200, 60, desk);
      setToastRect({ x: 300, y: 100, w: 300, h: 60 });
      expect(clampBubble(450, 130, 200, 60, desk)).not.toEqual(before);
      setToastRect(null);
      expect(clampBubble(450, 130, 200, 60, desk)).toEqual(before);
    });

    it('treats view.avoid rects the same way', () => {
      const avoid = [{ x: 300, y: 100, w: 300, h: 60 }];
      const r = clampBubble(450, 130, 200, 60, { ...desk, avoid });
      expect(r.k).toBe(1);
      expect(r.cy - 30).toBeGreaterThanOrEqual(avoid[0].y + avoid[0].h + BUBBLE.margin - 1e-6);
    });
  });
});
