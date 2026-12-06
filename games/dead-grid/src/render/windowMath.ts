// Pure window/camera helpers for the streaming viewport. No DOM, no randomness, no clock.
// Camera (cx, cy) is window-local tiles; the window origin is in world tiles.

export interface TileRect { x0: number; y0: number; x1: number; y1: number }

function finiteOr(v: number, fallback: number): number {
  return Number.isFinite(v) ? v : fallback;
}

/** Keeps the same world point under the camera when the window origin moves. */
export function rebaseCamera(
  cx: number,
  cy: number,
  oldOriginX: number,
  oldOriginY: number,
  newOriginX: number,
  newOriginY: number,
): { cx: number; cy: number } {
  const x = finiteOr(cx, 0);
  const y = finiteOr(cy, 0);
  const ox = finiteOr(oldOriginX, 0);
  const oy = finiteOr(oldOriginY, 0);
  const nx = finiteOr(newOriginX, 0);
  const ny = finiteOr(newOriginY, 0);
  return { cx: x + ox - nx, cy: y + oy - ny };
}

/**
 * Clamps the window-local camera so it stays within the world plus `margin` tiles,
 * then into `box` (window-local) when given. The box wins where it disagrees with the world bounds.
 */
export function clampCameraToWorld(
  cx: number,
  cy: number,
  originX: number,
  originY: number,
  worldSize: number,
  margin: number,
  box: TileRect | null,
): { cx: number; cy: number } {
  const ox = finiteOr(originX, 0);
  const oy = finiteOr(originY, 0);
  const size = Math.max(0, finiteOr(worldSize, 0));
  const m = Math.max(0, finiteOr(margin, 0));

  let x = finiteOr(cx, 0);
  let y = finiteOr(cy, 0);

  const loX = -ox - m;
  const hiX = size - ox + m;
  const loY = -oy - m;
  const hiY = size - oy + m;
  x = Math.max(loX, Math.min(hiX, x));
  y = Math.max(loY, Math.min(hiY, y));

  if (box && [box.x0, box.y0, box.x1, box.y1].every(Number.isFinite)) {
    x = Math.max(box.x0, Math.min(box.x1, x));
    y = Math.max(box.y0, Math.min(box.y1, y));
  }
  return { cx: x, cy: y };
}

/**
 * Fog geometry in window-local tiles: `world` is the real world rect (may extend past the window),
 * `window` is the kernel window itself.
 */
export function fogRects(
  originX: number,
  originY: number,
  worldSize: number,
  gridW: number,
  gridH: number,
): { world: TileRect; window: TileRect } {
  const ox = finiteOr(originX, 0);
  const oy = finiteOr(originY, 0);
  const size = Math.max(0, finiteOr(worldSize, 0));
  const gw = Math.max(0, finiteOr(gridW, 0));
  const gh = Math.max(0, finiteOr(gridH, 0));
  return {
    // `0 - v` rather than `-v` so a zero origin gives +0, not -0
    world: { x0: 0 - ox, y0: 0 - oy, x1: size - ox, y1: size - oy },
    window: { x0: 0, y0: 0, x1: gw, y1: gh },
  };
}
