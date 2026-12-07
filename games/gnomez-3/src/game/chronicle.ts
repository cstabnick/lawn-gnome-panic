// The record of every life the player has led. E1 stub; E6.5 fills it (localStorage). LifeRecord is provisional.
export interface LifeRecord {
  uid: number;
  name: string;
  bornTick: number;
  diedTick: number;
  cause: string;
  folk: number;
  /** Highest rank reached (RANK_*). */
  rank: number;
  notes: string[];
}

export function recordLife(life: LifeRecord): void {
  void life;
  throw new Error('recordLife: not implemented (E6.5)');
}

export function lives(): LifeRecord[] {
  return [];
}
