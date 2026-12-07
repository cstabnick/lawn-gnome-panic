// Audio: forked DayG tension, music and event sound plus the horror director. E1 stub; E7 fills it. AudioState is provisional.
export interface AudioState {
  /** 0..1 */
  tension: number;
  night: boolean;
  /** 0..1 */
  fog: number;
  /** Hatless within hearing, metres (Infinity = none). */
  hordeNearM: number;
  region: string;
}

export function createAudio(): { update(state: AudioState, dt: number): void; event(kind: string): void } {
  return { update() {}, event() {} };
}
