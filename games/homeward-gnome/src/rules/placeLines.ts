// Placement checks for lines (rope, ladder, rope bridge, zip). Pure. Rules: docs/roadmaps/homeward-gnome/E1-areas.md (R10).
import type { Vec3 } from '../types';
import { PLACE } from '../config';
import type { PlaceQuery, PlaceResult } from './place';

/** Ladder horizontal offset from the ledge (metres). */
const LADDER_LEAN = 1.5;
/** Zip cable clearance above the ground (metres). */
const ZIP_CLEAR = 0.8;
/** Zip cable samples and the stretch skipped at each end (metres). */
const ZIP_SAMPLES = 24;
const ZIP_SKIP = 1;
/** Zip cable is attached this far above each end (metres). */
const ZIP_HANG = 1.5;

const ok = (a: Vec3, b: Vec3): PlaceResult => ({ ok: true, reason: '', a, b });
const fail = (a: Vec3, b: Vec3, reason: string): PlaceResult => ({ ok: false, reason, a, b });

function horiz(a: Vec3, b: Vec3): number {
  return Math.hypot(b[0] - a[0], b[2] - a[2]);
}

/** Dry ground: no water under the end. */
function dry(q: PlaceQuery, p: Vec3): boolean {
  return q.depthAt(p[0], p[2]) <= 0;
}

function validateRope(a: Vec3, b: Vec3, q: PlaceQuery): PlaceResult {
  if (!(a[1] > b[1])) return fail(a, b, 'Rope must run downhill');
  const h = horiz(a, b);
  const dy = a[1] - b[1];
  const len = Math.hypot(h, dy);
  if (len > PLACE.ropeLen) {
    return fail(a, b, `Line too long: ${len.toFixed(1)} / ${PLACE.ropeLen} m`);
  }
  const deg = (Math.atan2(dy, h) * 180) / Math.PI;
  if (deg > PLACE.ropeSlopeDeg) {
    return fail(a, b, `Too steep: ${Math.round(deg)} / ${PLACE.ropeSlopeDeg}°`);
  }
  if (!dry(q, a) || !dry(q, b)) return fail(a, b, 'Needs ground at both ends');
  return ok(a, b);
}

function validateLadder(a: Vec3, b: Vec3, q: PlaceQuery): PlaceResult {
  const rise = a[1] - b[1];
  if (rise < PLACE.ladderMin) {
    return fail(a, b, `Ledge too low: ${rise.toFixed(1)} / ${PLACE.ladderMin} m`);
  }
  if (rise > PLACE.ladderMax) {
    return fail(a, b, `Ledge too high: ${rise.toFixed(1)} / ${PLACE.ladderMax} m`);
  }
  if (horiz(a, b) > LADDER_LEAN) return fail(a, b, 'Ladder must lean on the ledge');
  if (!dry(q, a) || !dry(q, b)) return fail(a, b, 'Needs ground at both ends');
  return ok(a, b);
}

function validateRopeBridge(a: Vec3, b: Vec3, q: PlaceQuery): PlaceResult {
  const span = horiz(a, b);
  if (span > PLACE.ropeBridgeSpan) {
    return fail(a, b, `Span too long: ${span.toFixed(1)} / ${PLACE.ropeBridgeSpan} m`);
  }
  const dy = Math.abs(a[1] - b[1]);
  if (dy > PLACE.ropeBridgeDh) {
    return fail(a, b, `Ends too uneven: ${dy.toFixed(1)} / ${PLACE.ropeBridgeDh} m`);
  }
  if (!dry(q, a) || !dry(q, b)) return fail(a, b, 'Needs ground at both ends');
  return ok(a, b);
}

function validateZip(a: Vec3, b: Vec3, q: PlaceQuery): PlaceResult {
  if (!(a[1] > b[1])) return fail(a, b, 'Zip must start higher');
  const h = horiz(a, b);
  if (h < PLACE.zipMin) {
    return fail(a, b, `Too short: ${h.toFixed(1)} / ${PLACE.zipMin} m`);
  }
  if (h > PLACE.zipMax) {
    return fail(a, b, `Too long: ${h.toFixed(1)} / ${PLACE.zipMax} m`);
  }
  const frac = (a[1] - b[1]) / h;
  if (frac < PLACE.zipDropMin) {
    return fail(a, b, `Drop too shallow: ${Math.round(frac * 100)} / ${Math.round(PLACE.zipDropMin * 100)} %`);
  }
  if (frac > PLACE.zipDropMax) {
    return fail(a, b, `Drop too steep: ${Math.round(frac * 100)} / ${Math.round(PLACE.zipDropMax * 100)} %`);
  }
  // The cable hangs 1.5 m below the top and above the bottom; it must clear the ground between them.
  const y0 = a[1] + ZIP_HANG;
  const y1 = b[1] + ZIP_HANG;
  for (let i = 0; i < ZIP_SAMPLES; i++) {
    const s = i / (ZIP_SAMPLES - 1);
    const along = s * h;
    if (along < ZIP_SKIP || h - along < ZIP_SKIP) continue;
    const x = a[0] + (b[0] - a[0]) * s;
    const z = a[2] + (b[2] - a[2]) * s;
    const y = y0 + (y1 - y0) * s;
    if (y - q.heightAt(x, z) < ZIP_CLEAR) return fail(a, b, 'Line blocked');
  }
  return ok(a, b);
}

export function validateLine(
  kind: 'rope' | 'ladder' | 'ropeBridge' | 'zip', a: Vec3, b: Vec3, q: PlaceQuery,
): PlaceResult {
  switch (kind) {
    case 'rope': return validateRope(a, b, q);
    case 'ladder': return validateLadder(a, b, q);
    case 'ropeBridge': return validateRopeBridge(a, b, q);
    case 'zip': return validateZip(a, b, q);
  }
}
