// What the faction board and the talk panel need from the game, as plain data and callbacks (E10). Types only.
// main3d's society adapter (src/play/societyAdapter.ts, E10 orchestrator) implements these over society.ts and
// politicsPlayer.ts; the UI modules never touch the kernel.
import type { FactionPolicy } from '../game/types';
import type { Offer, OrderSpec, PayItem, PolicySection } from '../game/society';

export interface MemberRow {
  uid: number; name: string; archetype: string; folk: 0 | 1; rank: number; rankName: string; standing: number;
  /** 'the faction', 'you', or a name. */
  loyalTo: string; order: string | null; officerRole: string | null; hp: number; isYou: boolean; isLeader: boolean;
}

export interface FactionInfo {
  slot: number; name: string; leaderName: string; youLead: boolean; pop: number; popCap: number; approval: number;
  food: number; water: number; mats: number; sites: string[]; atWar: string[];
  /** 'hostile' | 'truce' | 'neutral' | 'friendly' toward each other active faction. */
  relations: { slot: number; name: string; folk: 0 | 1; level: number; levelName: string; atWar: boolean }[];
  /** Hours approval has been below the Reckoning line (0 if not low). */
  lowApprovalHours: number;
  /** Officers by role name, or null. */
  officers: Record<string, string | null>;
}

export interface YouInfo {
  rank: number; rankName: string; standing: number;
  canCallReckoning: { ok: boolean; reason: string };
  canCoup: { ok: boolean; reason: string };
  canBreakaway: { ok: boolean; reason: string; followers: number };
  loyalToYou: number; loyalToLeader: number; pledges: string[];
}

export interface FoundInfo {
  ok: boolean; reasons: string[];
  need: { mats: number; food: number; water: number; followers: number };
  have: { mats: number; food: number; water: number; followers: number };
}

export interface BoardOrderRow { slot: number; kind: number; label: string; members: number; status: 'active' | 'done' | 'failed'; targetX: number; targetY: number }

export interface BoardView {
  /** True when the player is in a faction. */
  hasFaction: boolean;
  faction: FactionInfo | null;
  you: YouInfo | null;
  policy: FactionPolicy | null;
  /** Which sections are Auto, by section name. */
  auto: Record<PolicySection, boolean>;
  members: MemberRow[];
  orders: BoardOrderRow[];
  /** When there is no faction: what founding needs. */
  found: FoundInfo | null;
  followerNames: string[];
  /** Sites the player's faction could be ordered to take: known sites, with owner names. */
  sites: { id: string; name: string; tileX: number; tileY: number; owner: string }[];
  /** Policy choices for the build queue: names by index 0..7 (water, workshop, clinic, power, tower, radio, greenhouse, wall). */
  buildNames: string[];
  bag: Record<PayItem, number>;
}

export interface BoardActions {
  found(): string;
  setPolicy(patch: Partial<FactionPolicy>): string;
  setAuto(section: PolicySection, auto: boolean): string;
  giveOrder(spec: OrderSpec): string;
  cancelOrder(slot: number): string;
  /** role null = dismiss. */
  appoint(uid: number, role: 'recruit' | 'base' | 'trade' | 'squad' | null): string;
  callReckoning(): string;
  coup(): string;
  breakaway(): string;
  pledge(patch: Partial<FactionPolicy>): string;
  deposit(item: PayItem, n: number): string;
  improveRelations(slot: number): string;
}

export interface BoardHost { view(): BoardView; act: BoardActions }

export interface TalkView {
  uid: number; name: string; archetype: string; folk: 0 | 1; factionName: string | null; sameFaction: boolean;
  trust: number; rank: number; rankName: string; mood: string;
  /** What they value most: the offer that helps most. */
  values: Offer;
  hp: number; hunger: number; thirst: number;
  /** The player's own bag. */
  bag: Record<PayItem, number>;
  /** True if the player's faction could take them now (policy open) or the player has no faction (becomes a follower). */
  canRecruit: boolean; recruitNote: string;
  followerCount: number;
  /** Goblin faction relation read if the target is a goblin (null for gnomes). */
  goblinRelation: { level: number; levelName: string } | null;
}

export interface TalkActions {
  give(item: PayItem): { message: string; trust: number };
  encounter(choice: 'cooperate' | 'betray'): { message: string; trust: number };
  offer(offer: Offer): { message: string; joined: boolean };
}
export interface TalkHost { view(uid: number): TalkView | null; act(uid: number): TalkActions }
