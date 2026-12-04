// Wader's Rest: the gravel spit's outline (R2-FX01). Pure, so the ground paint (paintRules/west.ts) can draw the spit.

/** The spit's outline radius (metres from WADERS_REST.centre) at angle a: an irregular gravel patch under the camp. */
export function spitRadius(a: number): number {
  return 51 + 3 * Math.sin(3 * a + 1) + 2 * Math.sin(5 * a + 2) + 1.5 * Math.sin(8 * a);
}
