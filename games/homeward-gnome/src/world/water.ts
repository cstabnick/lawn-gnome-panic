// Creek and puddle water: depth, surface height and current at a point. Pure (docs/roadmaps/homeward-gnome/E1-areas.md).
import type { Vec2, WaterSample } from '../types';
import { CREEK_RISE } from '../config';
import type { FarBedsLevel, PaintDoc } from './index';

// Creek bed line (E1-areas.md "Shared facts"): the ground along the centreline, at z of the nearest point.
const bedY = (z: number): number => 0.5 - 0.5 * (z + 90) / 200;
// Margin beyond the bank where the creek still counts.
const BANK_MARGIN = 0.5;

type Row = [number, number, number, number];

export function createWater(
  level: FarBedsLevel, paint: PaintDoc, heightAt: (x: number, z: number) => number,
): { waterAt(x: number, z: number, creekLevel: number): WaterSample } {
  const rows: Row[] = level.data.creek;
  const puddles = paint.puddles;

  // Nearest point on the polyline (north to south), with its interpolated channel values.
  const nearest = (x: number, z: number) => {
    let best = { d: Infinity, zc: z, hw: 0, depth0: 0, tx: 0, tz: 1 };
    for (let i = 0; i + 1 < rows.length; i++) {
      const [ax, az, ahw, ad] = rows[i];
      const [bx, bz, bhw, bd] = rows[i + 1];
      const abx = bx - ax, abz = bz - az;
      const len2 = abx * abx + abz * abz;
      if (len2 === 0) continue;
      const t = Math.min(1, Math.max(0, ((x - ax) * abx + (z - az) * abz) / len2));
      const qx = ax + t * abx, qz = az + t * abz;
      const d = Math.hypot(x - qx, z - qz);
      if (d < best.d) {
        const len = Math.sqrt(len2);
        best = {
          d, zc: qz, hw: ahw + (bhw - ahw) * t, depth0: ad + (bd - ad) * t,
          tx: abx / len, tz: abz / len,
        };
      }
    }
    return best;
  };

  const creekAt = (x: number, z: number, creekLevel: number): WaterSample | null => {
    const n = nearest(x, z);
    if (!Number.isFinite(n.d) || n.hw <= 0 || n.d > n.hw + BANK_MARGIN) return null;
    const surfaceY = bedY(n.zc) + n.depth0 + creekLevel;
    const depth = Math.max(0, surfaceY - heightAt(x, z));
    // Riffles run fast, pools slow.
    const base = n.depth0 < 0.2 ? 1.0 : n.depth0 > 0.5 ? 0.25 : 0.6;
    const speed = base * (1 + creekLevel / CREEK_RISE) * (1 - Math.min(1, (n.d / n.hw) ** 2));
    const current: Vec2 = [n.tx * speed, n.tz * speed];
    return { depth, surfaceY, current };
  };

  return {
    waterAt: (x, z, creekLevel) => {
      // A puddle wins where it lies; the creek next; the rest is dry ground (the ditch too).
      let puddle: WaterSample | null = null;
      for (const [px, pz, r, pd] of puddles) {
        const dist = Math.hypot(x - px, z - pz);
        if (dist >= r) continue;
        const depth = pd * (1 - (dist / r) ** 2) + 0.5 * creekLevel;
        const surfaceY = heightAt(x, z) + depth;
        if (!puddle || depth > puddle.depth) puddle = { depth, surfaceY, current: [0, 0] };
      }
      if (puddle) return puddle;
      const creek = creekAt(x, z, creekLevel);
      if (creek) return creek;
      return { depth: 0, surfaceY: heightAt(x, z), current: [0, 0] };
    },
  };
}
