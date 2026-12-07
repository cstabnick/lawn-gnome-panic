// GnomeZ 3 tuning in one place. Contract: docs/roadmaps/gnomez-3.md "Contracts". Values are first guesses, tuned in E12.
// The kernel keeps its own copies of CLOCK (DAY_TICKS, RATE_SCALE in assembly/sim.ts, E2.1); keep them in step.

export const PORT = 5213;

/** 1 kernel tick = 1 s real time in play. A world day = 1440 ticks (24 min). rateScale = Dead Grid's 200-tick day / 1440. */
export const CLOCK = { kernelHz: 1, dayTicks: 1440, seasonDays: 7, rateScale: 200 / 1440 } as const;

/** Near tier: agents within radiusM of a player are steered by the host at hz; they are handed back past demoteRadiusM. */
export const NEAR = { radiusM: 250, demoteRadiusM: 300, hz: 30, maxPromoted: 400 } as const;

/** On-foot movement, metres and seconds. Weighted: accel ramps, speed-limited turning, planted stops, slopes, load. */
export const MOVE = {
  walk: 1.6, jog: 3.4, sprint: 5.4, // m/s
  accelWalkS: 0.35, accelSprintS: 0.8, // seconds to reach
  turnRateLow: 9, turnRateHigh: 3.2, // rad/s at walk and at sprint
  stopS: 0.25, slopeUpMul: 0.6, slopeDownMul: 1.15,
  loadKgFree: 8, loadKgMax: 30, // carried weight: free up to, max at
  vaultHeightM: 0.9, radiusM: 0.35, heightM: 1.7,
} as const;

/** Split windows: players within shareRadiusM share one kernel window; windows merge again past mergeHysteresisM. */
export const WINDOWS = { shareRadiusM: 1500, mergeHysteresisM: 300, cap: 4 } as const;

/** Citronella: repel radius in tiles and burn time in ticks. */
export const REPEL = { torchRadiusTiles: 3, brazierRadiusTiles: 6, torchBurnTicks: 600, brazierBurnTicks: 2880 } as const;

/** Sourdraught serum: infection frozen for freezeTicks, repeat doses worth repeatFalloff, costs and a sprint lock. */
export const SERUM = { freezeTicks: 1440 * 0.25, repeatFalloff: 0.6, hungerCost: 25, thirstCost: 25, noSprintTicks: 120 } as const;

/** Politics (src/politics/politics.ts). Days are world days (CLOCK.dayTicks). */
export const POLITICS = {
  trustedStanding: 60, councilStanding: 150, councilOfficerDays: 1,
  reckoningApproval: 35, reckoningDays: 1, approvalEveryTicks: 60,
} as const;

/** 3D near view (E4). Scene space = window-local metres: X = local tile x * 2, Z = local tile y * 2, Y up. */
export const WORLD3D = {
  /** Kernel elevation 0..255 maps to 0..elevationM metres. */
  elevationM: 70,
  /** Clock hour at kernel tick 0 in play (dawn light, not midnight). */
  startHour: 7,
  /** Draw distance of terrain, buildings and nature around the camera, metres. */
  viewM: 600,
} as const;

/**
 * Society (E10, src/game/society.ts). Founding is paid from the player's bag and moves into the new faction's stores.
 * Trust is 0..100 per NPC; an offer or gift moves it; recruiting needs `recruitTrust`.
 */
export const SOCIETY = {
  found: { mats: 8, food: 10, water: 10, minFollowers: 3, followerRadiusTiles: 40, minSeparationTiles: 28, claimRadiusTiles: 7 },
  /** Talk range, and how far candidates are listed, in tiles. */
  talkRadiusTiles: 6, candidateRadiusTiles: 30,
  recruitTrust: 40, startTrust: 10, sameFactionStartTrust: 25,
  gift: { food: 15, water: 15, meds: 22, mats: 10 },
  encounter: { cooperate: 10, betray: -40 },
  /** Relation ladder (FAC_REL i8): level 0 hostile, 1 truce, 2 neutral, 3 friendly start at these values. */
  ladder: [-128, -20, 10, 40],
  /** Tribute (units of mats) to climb to level 1, 2, 3. */
  tribute: [5, 10, 15],
  orderDefaultTicks: 720,
} as const;

/** Delegated recruiting (E12.6, src/game/delegate.ts): officers of the player's faction recruit by themselves within its policy. */
export const DELEGATE = {
  everyTicks: 120, perDayMax: 4, radiusTiles: 14, foodCost: 2, trustNeeded: 45, chance: 0.35, trustBump: 8,
} as const;
