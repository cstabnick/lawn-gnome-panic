// Pardonlin's clock (FX10): the world clock's phase (atmosphere.ts: 0 dawn, 0.25 noon, 0.5 golden, 0.75 night) as
// hours of the day, for the steeple bell and the bakery's morning queue. Pure.

/** Hours (0 <= h < 24, fractional) at a phase: phase 0 is 06:00, 0.25 is 12:00, 0.5 is 18:00, 0.75 is 00:00. */
export function hourOfPhase(phase: number): number {
  const p = ((phase % 1) + 1) % 1;
  return (6 + p * 24) % 24;
}

/** The bakery queue stands from five in the morning until half past twelve (the bread is gone by then). */
export const BAKERY_QUEUE_HOURS = { from: 5, to: 12.5 } as const;

export function bakeryQueueOpen(phase: number): boolean {
  const h = hourOfPhase(phase);
  return h >= BAKERY_QUEUE_HOURS.from && h < BAKERY_QUEUE_HOURS.to;
}
