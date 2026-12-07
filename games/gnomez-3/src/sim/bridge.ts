import { SIM_WASM_BASE64 } from '../wasm/simBytes';
import { buildMacroWorld, materializeRegion, type MacroWorld, type OpenWorldState } from '../world';
// index.ts does not re-export pickStartRegion yet (foundation file), so import it directly.
import { pickStartRegion } from '../world/materialize';
import type { ShapePreset } from '../game/types';
import { createStreamKernel, type StreamKernel } from './kernelStream';
import type { PopulationDensity } from '../world/stream/types';

export const MAX_AGENTS = 262144;
export const MAX_FACTIONS = 32;
export const MAX_REPUBLICS = 8;
export const MAX_BASES = 512;
export const MAX_EVENTS = 64;
export const CHILD_MATURITY_AGE = 250;

export type GridSize = 256 | 512 | 768 | 1024 | 2048; // 2048 is Open World only
export type WaterStyle = 0 | 1 | 2 | 3; // 0=Coastal, 1=River Valleys, 2=Archipelago, 3=Arid Basin
export type OverlayMode = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7; // 0=Standard, 1=Territory, 2=Loot, 3=Noise, 4=Topography, 5=Nations, 6=Water, 7=Industry & Trade
export const SEASON_NAMES = ['Spring', 'Summer', 'Autumn', 'Winter'] as const;
export type BrushTool =
  | 'inspect'
  | 'zombies'
  | 'humans'
  | 'animals'
  | 'airdrop'
  | 'clear'
  | 'wildfire'
  | 'extinguish'
  | 'flood'
  | 'quake'
  | 'plague'
  | 'drought'
  | 'zone-city'
  | 'zone-military'
  | 'zone-farm'
  | 'zone-industrial';

export interface BiomeLootRule {
  food: number;
  water: number;
  gear: number;
  respawn: number;
}

export type LootTable = Record<number, BiomeLootRule>;

export const LOOT_BIOME_IDS = [1, 2, 4, 8, 9, 10, 11, 12] as const;

export function cloneLootTable(src: LootTable): LootTable {
  const out: LootTable = {};
  for (let i = 0; i < 14; i++) {
    const r = src[i] ?? { food: 1, water: 1, gear: 1, respawn: 1 };
    out[i] = { food: r.food, water: r.water, gear: r.gear, respawn: r.respawn };
  }
  return out;
}

export const DEFAULT_LOOT_TABLE: LootTable = cloneLootTable({});

export const LOOT_PRESETS: { id: string; label: string; apply: (t: LootTable) => void }[] = [
  { id: 'balanced', label: 'DayZ Balanced', apply: () => {} },
  {
    id: 'mil-surplus',
    label: 'Military Surplus',
    apply: (t) => { t[10] = { food: 1.5, water: 1.5, gear: 3.0, respawn: 2.0 }; t[12] = { food: 0.5, water: 0.5, gear: 2.2, respawn: 1.5 }; },
  },
  {
    id: 'famine',
    label: 'Famine',
    apply: (t) => { for (let i = 0; i < 14; i++) t[i] = { food: 0.25, water: 0.35, gear: 1.0, respawn: 0.2 }; },
  },
  {
    id: 'agrarian',
    label: 'Agrarian Boom',
    apply: (t) => { t[11] = { food: 3.0, water: 2.0, gear: 0.5, respawn: 2.5 }; t[4] = { food: 2.2, water: 1.5, gear: 0.5, respawn: 2.0 }; },
  },
  {
    id: 'urban-gold',
    label: 'Urban Goldmine',
    apply: (t) => { t[9] = { food: 2.5, water: 2.5, gear: 2.5, respawn: 2.2 }; t[8] = { food: 2.0, water: 2.0, gear: 1.8, respawn: 1.8 }; },
  },
];

export const WATER_STYLE_NAMES = [
  'Coastal Mainland',
  'River Valleys',
  'Archipelago',
  'Arid Basin',
] as const;

export const TILE_NAMES = [
  'Water',
  'Coast / Beach',
  'Swamp / Marsh',
  'Grassland',
  'Forest',
  'Hill / Ridge',
  'Mountain Peak',
  'Asphalt Road',
  'Town',
  'City',
  'Military Base',
  'Farmland',
  'Industrial',
  'Fortified Wall',
  'Tree',
  'Building',
  'Street',
  'Park',
  'Bridge',
  'Fence',
] as const;

export const HUMAN_ARCHETYPES = ['Scavenger', 'Builder', 'Guard', 'Trader', 'Raider', 'Nomad'] as const;
export const ZOMBIE_SUBKINDS = ['Walker', 'Runner', 'Pack Alpha'] as const;
export const ANIMAL_SUBKINDS = ['Deer', 'Wolf', 'Boar'] as const;
export const SOCIAL_TIERS = ['Solo', 'Small Group', 'Society'] as const;
export const BASE_KIND_NAMES = ['None', 'Solo Stash', 'Solo Hideout', 'Group Base', 'Key Site'] as const;

export const AGENT_STATES = [
  'Roaming',
  'Scavenging',
  'Fleeing',
  'Fighting',
  'Returning',
  'Guarding',
  'Raiding',
  'Shambling',
  'Chasing',
  'Grazing',
  'Hunting',
  'Trading',
] as const;

export const ETHOS_NAMES = ['Cooperative', 'Fortress', 'Raider'] as const;
export const TIER_NAMES = ['Ruins', 'Camp', 'Outpost', 'Safe Zone', 'Fortress'] as const;
export const PD_STRATEGY_NAMES = [
  'Tit-for-Tat',
  'Generous TFT',
  'Pavlov',
  'Grudger',
  'Opportunist',
  'Altruist',
] as const;

const SETTLEMENT_PREFIXES = [
  'Elektro', 'Cherno', 'Berezino', 'Stary', 'Novy', 'Zeleno', 'Kamysh', 'Solnich',
  'Gorka', 'Vybor', 'Krasno', 'Severo', 'Pavlovo', 'Myshkino', 'Balota', 'Tisy',
  'Nadezhdino', 'Mogilevka', 'Lopatino', 'Grishino', 'Kabanino', 'Sinistok', 'Vavilovo', 'Pustoshka',
  'Dolores', 'Orlovets', 'Shakhovka', 'Polana', 'Guglovo', 'Staroye', 'Msta', 'Tulga',
];
const SETTLEMENT_SUFFIXES = [
  'Bastion', 'Haven', 'Watch', 'Crossing', 'Depot', 'Refuge', 'Hold', 'Reach',
];

const REPUBLIC_NAMES = [
  'Chernarus Republic',
  'Northern Commonwealth',
  'Green Sea Federation',
  'Coastal Compact',
  'Highland Union',
  'Valley League',
  'Bastion Coalition',
  'Frontier Directorate',
];

export function settlementName(slot: number, seed: number): string {
  const idx = (slot * 7 + (seed % 32)) % SETTLEMENT_PREFIXES.length;
  const sfx = (slot * 3 + ((seed >> 3) % 8)) % SETTLEMENT_SUFFIXES.length;
  return `${SETTLEMENT_PREFIXES[idx]} ${SETTLEMENT_SUFFIXES[sfx]}`;
}

export function republicName(slot: number, seed: number): string {
  return REPUBLIC_NAMES[(slot * 3 + (seed % 8)) % REPUBLIC_NAMES.length];
}

export interface SimParams {
  gridSize: GridSize;
  waterStyle: WaterStyle;
  zombieSpeed: number;
  humanSpeed: number;
  animalSpeed: number;
  infectionChance: number;
  hungerRate: number;
  thirstRate: number;
  lootRespawnRate: number;
  hordeHearing: number;
  settlementGrowth: number;
  banditry: number;
  wealthBanditry: number;
  cooperationBias: number;
  zombieMigration: number;
  roadDecayRate: number;
  roadBuildCost: number;
  waterFlowRate: number;
  disasterRate: number;
  fireSpreadRate: number;
  geneticMutationRate: number;
  seasonStrength: number;
  warIntensity: number;
  birthRate: number;
  initialHumans: number;
  initialZombies: number;
  initialAnimals: number;
  cityDensity: number;
  lootTable: LootTable;
  /** Open World (optional; classic when absent). */
  worldMode?: 'classic' | 'open';
  worldRegions?: number;
  /** GnomeZ 3: shape preset of the open world (Fence and key sites); absent = the plain Dead Grid world. */
  worldShape?: ShapePreset;
  regionX?: number;
  regionY?: number;
}

export const DEFAULT_PARAMS: SimParams = {
  gridSize: 512,
  waterStyle: 0,
  zombieSpeed: 0.42,
  humanSpeed: 0.56,
  animalSpeed: 0.52,
  infectionChance: 0.35,
  hungerRate: 1.0,
  thirstRate: 1.0,
  lootRespawnRate: 1.0,
  hordeHearing: 1.0,
  settlementGrowth: 1.0,
  banditry: 0.22,
  wealthBanditry: 0.30,
  cooperationBias: 0.65,
  zombieMigration: 0.05,
  roadDecayRate: 0.35,
  roadBuildCost: 1.0,
  waterFlowRate: 0.65,
  disasterRate: 0.25,
  fireSpreadRate: 0.45,
  geneticMutationRate: 0.15,
  seasonStrength: 1.0,
  warIntensity: 1.0,
  birthRate: 1.0,
  initialHumans: 3500,
  initialZombies: 10000,
  initialAnimals: 2500,
  cityDensity: 1.0,
  lootTable: DEFAULT_LOOT_TABLE,
};

export interface PresetDef {
  id: string;
  label: string;
  description: string;
  params: SimParams;
}

export const PRESETS: PresetDef[] = [
  {
    id: 'classic',
    label: 'Classic Chernarus',
    description: '512x512 coast, 10k zombies, 3.5k humans, 2.5k wildlife.',
    params: { ...DEFAULT_PARAMS },
  },
  {
    id: 'rise-of-republics',
    label: 'Rise of Republics',
    description: 'Cooperative 768x768 world where societies federate into Republics and build highway networks.',
    params: {
      ...DEFAULT_PARAMS,
      gridSize: 768,
      waterStyle: 1,
      cooperationBias: 0.85,
      banditry: 0.1,
      wealthBanditry: 0.2,
      settlementGrowth: 1.4,
      roadBuildCost: 0.6,
      zombieMigration: 0.35,
      initialHumans: 7500,
      initialZombies: 8000,
      initialAnimals: 3000,
    },
  },
  {
    id: 'mega-horde',
    label: 'Mega Horde 100K',
    description: '1024x1024 massive world with 80,000 zombies, 16,000 humans, 6,000 wildlife.',
    params: {
      ...DEFAULT_PARAMS,
      gridSize: 1024,
      initialZombies: 80000,
      initialHumans: 16000,
      initialAnimals: 6000,
      cityDensity: 1.3,
    },
  },
  {
    id: 'fast-infected',
    label: '28 Days Later',
    description: 'Sprinting infected, high bite contagion, high noise attraction.',
    params: {
      ...DEFAULT_PARAMS,
      zombieSpeed: 0.74,
      humanSpeed: 0.62,
      infectionChance: 0.78,
      hordeHearing: 1.8,
      initialZombies: 12000,
      initialHumans: 3500,
    },
  },
  {
    id: 'walking-dead',
    label: 'Slow Walkers',
    description: 'Shuffling hordes, low starvation, strong settlement growth.',
    params: {
      ...DEFAULT_PARAMS,
      zombieSpeed: 0.24,
      humanSpeed: 0.54,
      hungerRate: 0.6,
      thirstRate: 0.6,
      settlementGrowth: 1.6,
      zombieMigration: 0.15,
      wealthBanditry: 0.25,
      initialZombies: 14000,
      initialHumans: 3200,
    },
  },
  {
    id: 'pd-frontier',
    label: "Prisoner's Dilemma",
    description: '768x768 river valleys with high human density and balanced trust/greed.',
    params: {
      ...DEFAULT_PARAMS,
      gridSize: 768,
      waterStyle: 1,
      initialHumans: 9000,
      initialZombies: 8000,
      initialAnimals: 4000,
      cooperationBias: 0.5,
      banditry: 0.35,
    },
  },
  {
    id: 'archipelago',
    label: 'Archipelago Outbreak',
    description: 'Island chains forcing choke-point survival and coastal scavenging.',
    params: {
      ...DEFAULT_PARAMS,
      gridSize: 768,
      waterStyle: 2,
      initialHumans: 4500,
      initialZombies: 15000,
      initialAnimals: 2500,
    },
  },
  {
    id: 'wilderness',
    label: 'Wilderness Rebirth',
    description: 'Abundant wildlife, rare zombies, small pioneer bands.',
    params: {
      ...DEFAULT_PARAMS,
      waterStyle: 1,
      initialHumans: 2800,
      initialZombies: 2500,
      initialAnimals: 7000,
      settlementGrowth: 1.4,
      wealthBanditry: 0.15,
    },
  },
  {
    id: 'raider-wasteland',
    label: 'Raider Wasteland',
    description: 'Arid basin, scarce water & food, high banditry and betrayals.',
    params: {
      ...DEFAULT_PARAMS,
      waterStyle: 3,
      lootRespawnRate: 0.35,
      hungerRate: 1.4,
      thirstRate: 1.6,
      banditry: 0.72,
      wealthBanditry: 0.75,
      cooperationBias: 0.30,
      initialZombies: 6500,
      initialHumans: 4500,
    },
  },
  {
    id: 'floodplain-empire',
    label: 'Floodplain Empire',
    description: 'River valleys with dynamic water flow, polder terraforming, and high disaster risk.',
    params: {
      ...DEFAULT_PARAMS,
      gridSize: 768,
      waterStyle: 1,
      waterFlowRate: 1.2,
      disasterRate: 0.6,
      settlementGrowth: 1.3,
      initialHumans: 5500,
      initialZombies: 8000,
      initialAnimals: 3000,
    },
  },
  {
    id: 'ring-of-fire',
    label: 'Ring of Fire',
    description: 'Frequent wildfires, quakes, and floods testing civilization resilience.',
    params: {
      ...DEFAULT_PARAMS,
      waterStyle: 2,
      disasterRate: 1.25,
      waterFlowRate: 0.9,
      lootRespawnRate: 1.2,
      initialHumans: 4500,
      initialZombies: 10000,
      initialAnimals: 3500,
    },
  },
  {
    id: 'canal-frontier',
    label: 'Canal Frontier',
    description: 'Arid basin where societies irrigate deserts, claim farmland, and build highways.',
    params: {
      ...DEFAULT_PARAMS,
      gridSize: 768,
      waterStyle: 3,
      waterFlowRate: 0.85,
      roadBuildCost: 0.5,
      cooperationBias: 0.8,
      initialHumans: 6000,
      initialZombies: 7000,
      initialAnimals: 2500,
    },
  },
  {
    id: 'blank-sandbox',
    label: 'Blank Sandbox',
    description: 'Minimal starting population—paint your own zombies, humans, and animals.',
    params: {
      ...DEFAULT_PARAMS,
      initialHumans: 200,
      initialZombies: 200,
      initialAnimals: 500,
      zombieMigration: 0.0,
    },
  },
];

export interface SimStats {
  tick: number;
  day: number;
  humans: number;
  zombies: number;
  animals: number;
  infected: number;
  soloHumans: number;
  groupHumans: number;
  societyHumans: number;
  settlements: number;
  zombiePacks: number;
  totalDeaths: number;
  totalZombiesKilled: number;
  totalTurned: number;
  pdCoops: number;
  pdDefects: number;
  pdMutualCoop: number;
  pdBetrayals: number;
  avgFood: number;
  avgWater: number;
  avgGear: number;
  activeAgents: number;
  gridW: number;
  gridH: number;
  republics: number;
  roadTiles: number;
  roadsBuilt: number;
  territoryTiles: number;
  farmsBuilt: number;
  terraforms: number;
  disasters: number;
  tradeVolume: number;
  globalWealth: number;
  avgPriceFood: number;
  avgPriceWater: number;
  avgPriceGear: number;
  avgPriceMats: number;
  avgAdaptTrust: number;
  stratCoop: number;
  stratRecip: number;
  stratDefect: number;
  activeFires: number;
  indWater: number;
  indWorkshops: number;
  indClinics: number;
  indGenerators: number;
  indOutput: number;
  season: number;
  caravansActive: number;
  caravansCompleted: number;
  caravansAmbushed: number;
  indTowers: number;
  indRadios: number;
  indGreenhouses: number;
  warsActive: number;
  battlesWon: number;
  alliedDispatches: number;
  stashes: number;
  groupBases: number;
  children: number;
  totalBirths: number;
}

export interface BaseInfo {
  id: number;
  kind: number;
  kindName: string;
  x: number;
  y: number;
  ownerId: number;
  hp: number;
  pop: number;
  food: number;
  water: number;
  gear: number;
  mats: number;
  abandoned: boolean;
}

export interface FactionInfo {
  id: number;
  name: string;
  level: number;
  ethos: number;
  x: number;
  y: number;
  pop: number;
  food: number;
  water: number;
  materials: number;
  colorCss: string;
  colorAbgr: number;
  kills: number;
  foundedTick: number;
  republicId: number; // -1 if independent
  wealth: number;
  tradeVol: number;
  priceFood: number;
  priceWater: number;
  priceGear: number;
  priceMats: number;
  indWater: number;
  indWorkshop: number;
  indChem: number;
  indMetal: number;
  gunpowder: number;
  ammo: number;
  indClinic: number;
  indPower: number;
  indTower: number;
  indRadio: number;
  indGreenhouse: number;
  warTarget: number;
  tamed: number; // tamed animals owned by this faction
  handlers: number; // handlers whose home base this faction owns
  chemists: number; // humans with the chemist skill (agSkill bit 4) whose home base this faction owns
  engineers: number; // humans with the engineer skill (agSkill bit 8) whose home base this faction owns
  resChem: number; // chemistry research progress, 0..100
  resMetal: number; // metallurgy research progress, 0..100
  knowChem: boolean; // chemistry is a known process
  knowMetal: boolean; // metallurgy is a known process
}

export interface RepublicInfo {
  id: number;
  name: string;
  capitalId: number;
  members: number;
  pop: number;
  treasury: number;
  colorCss: string;
  foundedTick: number;
}

export interface SimEvent {
  tick: number;
  type: number;
  argA: number;
  argB: number;
  text: string;
}

export interface TileInspection {
  x: number;
  y: number;
  tileType: number;
  tileName: string;
  elevation: number;
  roadCond: number;
  waterDepth: number;
  fireHeat: number;
  food: number;
  water: number;
  gear: number;
  scent: number;
  claimFactionId: number;
  base: BaseInfo | null;
}

export interface AgentInspection {
  index: number;
  kind: 'human' | 'zombie' | 'animal';
  subkindName: string;
  x: number;
  y: number;
  hp: number;
  hunger: number;
  thirst: number;
  food: number;
  water: number;
  gear: number;
  meds: number;
  mats: number;
  stateName: string;
  socialName: string;
  groupId: number;
  rep: number;
  coop: number;
  brave: number;
  greed: number;
  trust: number;
  infection: number;
  age: number;
  isChild: boolean;
  homeBaseId: number;
  strategyName: string;
  adaptTrust: number;
  recentBetrayals: number;
}

interface SimWasmExports extends WebAssembly.Exports {
  memory: WebAssembly.Memory;
  getCfgPtr(): number;
  getStatsPtr(): number;
  getEventsPtr(): number;
  getTileTypePtr(): number;
  getElevationPtr(): number;
  getLootFoodPtr(): number;
  getLootWaterPtr(): number;
  getLootGearPtr(): number;
  getFactionClaimPtr(): number;
  getScentHeatPtr(): number;
  getFrameRgbaPtr(): number;
  getRoadCondPtr(): number;
  getWaterDepthPtr(): number;
  getFireHeatPtr(): number;
  getBurnCooldownPtr(): number;

  getRepActivePtr(): number;
  getRepCapitalPtr(): number;
  getRepMembersPtr(): number;
  getRepColorPtr(): number;
  getRepPopPtr(): number;
  getRepTreasuryPtr(): number;
  getRepFoundedPtr(): number;
  getFacRepublicPtr(): number;

  getFacActivePtr(): number;
  getFacLevelPtr(): number;
  getFacEthosPtr(): number;
  getFacXPtr(): number;
  getFacYPtr(): number;
  getFacPopPtr(): number;
  getFacFoodPtr(): number;
  getFacWaterPtr(): number;
  getFacMatsPtr(): number;
  getFacColorPtr(): number;
  getFacKillsPtr(): number;
  getFacFoundedPtr(): number;
  getLootTablePtr(): number;
  beginImportWorld(size: number, seed: number): void;
  finishImportWorld(herdCount: number): void;
  getHerdHintPtr(): number;
  getFacWealthPtr(): number;
  getFacTradeVolPtr(): number;
  getFacPriceFoodPtr(): number;
  getFacPriceWaterPtr(): number;
  getFacPriceGearPtr(): number;
  getFacPriceMatsPtr(): number;
  getFacIndWaterPtr(): number;
  getFacIndWorkshopPtr(): number;
  getFacIndChemPtr(): number;
  getFacIndMetalPtr(): number;
  getFacGunpowderPtr(): number;
  getFacAmmoPtr(): number;
  getFacResChemPtr(): number; // research progress 0..100, chemistry (absent before the kernel research epic: check at runtime)
  getFacResMetalPtr(): number; // research progress 0..100, metallurgy (same)
  getFacKnowPtr(): number; // bit 1 = chemistry known, bit 2 = metallurgy known (same)
  getFacIndClinicPtr(): number;
  getFacIndPowerPtr(): number;
  getFacIndTowerPtr(): number;
  getFacIndRadioPtr(): number;
  getFacIndGreenhousePtr(): number;
  getFacWarTargetPtr(): number;

  getAgKindPtr(): number;
  getAgSubkindPtr(): number;
  getAgHpPtr(): number;
  getAgHungerPtr(): number;
  getAgThirstPtr(): number;
  getAgInvFoodPtr(): number;
  getAgInvWaterPtr(): number;
  getAgInvGearPtr(): number;
  getAgInvMedsPtr(): number;
  getAgInvMatsPtr(): number;
  getAgStatePtr(): number;
  getAgSocialPtr(): number;
  getAgGroupPtr(): number;
  getAgPersonalityPtr(): number;
  getAgRepPtr(): number;
  getAgInfectionPtr(): number;
  getAgAgePtr(): number;
  getAgXPtr(): number;
  getAgYPtr(): number;
  getAgPdStrategyPtr(): number;
  getAgPdMemPtr(): number;
  getAgAdaptTrustPtr(): number;
  getBaseKindPtr(): number;
  getBaseHpPtr(): number;
  getBaseXPtr(): number;
  getBaseYPtr(): number;
  getBaseFoodPtr(): number;
  getBaseWaterPtr(): number;
  getBaseGearPtr(): number;
  getBaseMatsPtr(): number;
  getBasePopPtr(): number;
  getBaseOwnerPtr(): number;
  getAgHomeBasePtr(): number;
  getAgTamePtr(): number; // E5a: 0 = wild, else owner faction slot + 1 (absent before E5a: check at runtime)
  getAgSkillPtr(): number; // E5a: bit 1 = handler

  generateWorld(seed: number, size: number, waterStyle: number): void;
  stepTicks(count: number): void;
  renderFrame(overlayMode: number, drawAgents: number): void;
  brushSpawnZombies(cx: number, cy: number, radius: number, count: number): void;
  brushSpawnHumans(cx: number, cy: number, radius: number, count: number): void;
  brushSpawnAnimals(cx: number, cy: number, radius: number, count: number): void;
  brushAirdrop(cx: number, cy: number, radius: number): void;
  brushClear(cx: number, cy: number, radius: number): void;
  disasterWildfire(cx: number, cy: number, radius: number): void;
  brushExtinguish(cx: number, cy: number, radius: number): void;
  disasterFlood(cx: number, cy: number, radius: number): void;
  disasterQuake(cx: number, cy: number, radius: number): void;
  disasterPlague(cx: number, cy: number, radius: number): void;
  disasterDrought(cx: number, cy: number, radius: number): void;
  brushPaintZone(cx: number, cy: number, radius: number, tileType: number): void;
  findNearestAgent(wx: number, wy: number, maxDist: number): number;
}

function decodeBase64(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function abgrToCss(abgr: number): string {
  const r = abgr & 0xff;
  const g = (abgr >> 8) & 0xff;
  const b = (abgr >> 16) & 0xff;
  return `rgb(${r}, ${g}, ${b})`;
}

// Last macro world built for Open World. Building one is not free, and a
// reset with the same seed, region count and water style reuses it.
let macroCache: { key: string; world: MacroWorld } | null = null;

function getMacroWorld(seed: number, regions: number, waterStyle: number, shape?: ShapePreset): MacroWorld {
  const key = `${seed}|${regions}|${waterStyle}|${shape ?? ''}`;
  if (macroCache && macroCache.key === key) return macroCache.world;
  const world = buildMacroWorld({
    seed,
    regions,
    regionSize: 2048,
    metersPerTile: 2,
    waterStyle: waterStyle as WaterStyle,
    shape,
  });
  macroCache = { key, world };
  return world;
}

function clampInt(v: number, lo: number, hi: number): number {
  if (!Number.isFinite(v)) return lo;
  return Math.min(hi, Math.max(lo, Math.round(v)));
}

export class DeadGridSim {
  private readonly ex: SimWasmExports;
  private readonly cfgView: Float32Array;
  private readonly statsView: Int32Array;
  private readonly eventsView: Int32Array;
  /** Set when the sim runs an Open World region; null in classic mode. */
  openWorld: OpenWorldState | null = null;
  /** Called by brush/disaster methods with window-local tile args (wired by the streamer). */
  onCommand: ((kind: string, args: number[]) => void) | null = null;
  private streamKernel: StreamKernel | null = null;
  private lastParams: SimParams | null = null;

  readonly tileType: Uint8Array;
  readonly elevation: Uint8Array;
  readonly lootFood: Uint8Array;
  readonly lootWater: Uint8Array;
  readonly lootGear: Uint8Array;
  readonly factionClaim: Uint8Array;
  readonly scentHeat: Uint8Array;
  readonly roadCond: Uint8Array;
  readonly waterDepth: Uint8Array;
  readonly fireHeat: Uint8Array;
  readonly burnCooldown: Uint8Array;
  private readonly frameRgbaFull: Uint8ClampedArray;

  private readonly repActive: Uint8Array;
  private readonly repCapital: Uint8Array;
  private readonly repMembers: Uint8Array;
  private readonly repColor: Uint32Array;
  private readonly repPop: Uint32Array;
  private readonly repTreasury: Float32Array;
  private readonly repFounded: Uint32Array;
  private readonly facRepublic: Uint8Array;

  private readonly facActive: Uint8Array;
  private readonly facLevel: Uint8Array;
  private readonly facEthos: Uint8Array;
  private readonly facX: Uint16Array;
  private readonly facY: Uint16Array;
  private readonly facPop: Uint16Array;
  private readonly facFood: Float32Array;
  private readonly facWater: Float32Array;
  private readonly facMats: Float32Array;
  private readonly facColor: Uint32Array;
  private readonly facKills: Uint32Array;
  private readonly facFounded: Uint32Array;
  private readonly lootTableView: Float32Array;
  private readonly facWealth: Float32Array;
  private readonly facTradeVol: Uint32Array;
  private readonly facPriceFood: Float32Array;
  private readonly facPriceWater: Float32Array;
  private readonly facPriceGear: Float32Array;
  private readonly facPriceMats: Float32Array;
  private readonly facIndWater: Uint8Array;
  private readonly facIndWorkshop: Uint8Array;
  private readonly facIndChem: Uint8Array;
  private readonly facIndMetal: Uint8Array;
  private readonly facGunpowder: Float32Array;
  private readonly facAmmo: Float32Array;
  private readonly facResChem: Float32Array;
  private readonly facResMetal: Float32Array;
  private readonly facKnow: Uint8Array;
  private readonly facIndClinic: Uint8Array;
  private readonly facIndPower: Uint8Array;
  private readonly facIndTower: Uint8Array;
  private readonly facIndRadio: Uint8Array;
  private readonly facIndGreenhouse: Uint8Array;
  private readonly facWarTarget: Uint8Array;

  readonly agKind: Uint8Array;
  readonly agSubkind: Uint8Array;
  readonly agHp: Uint8Array;
  readonly agHunger: Uint8Array;
  readonly agThirst: Uint8Array;
  readonly agInvFood: Uint8Array;
  readonly agInvWater: Uint8Array;
  readonly agInvGear: Uint8Array;
  readonly agInvMeds: Uint8Array;
  readonly agInvMats: Uint8Array;
  readonly agState: Uint8Array;
  readonly agSocial: Uint8Array;
  readonly agGroup: Uint16Array;
  readonly agPersonality: Uint16Array;
  readonly agRep: Int8Array;
  readonly agInfection: Uint8Array;
  readonly agAge: Uint16Array;
  readonly agX: Float32Array;
  readonly agY: Float32Array;
  readonly agPdStrategy: Uint8Array;
  readonly agPdMem: Uint8Array;
  readonly agAdaptTrust: Int8Array;
  readonly agHomeBase: Int16Array;
  readonly agTame: Uint8Array;
  readonly agSkill: Uint8Array;

  private readonly baseKind: Uint8Array;
  private readonly baseHp: Uint8Array;
  private readonly baseX: Uint16Array;
  private readonly baseY: Uint16Array;
  private readonly baseFood: Uint16Array;
  private readonly baseWater: Uint16Array;
  private readonly baseGear: Uint16Array;
  private readonly baseMats: Uint16Array;
  private readonly basePop: Uint16Array;
  private readonly baseOwner: Int32Array;

  seed = 1337;
  gridW = 512;
  gridH = 512;
  private lastEventRead = 0;

  constructor(instance: WebAssembly.Instance) {
    const ex = instance.exports as SimWasmExports;
    this.ex = ex;
    const buf = ex.memory.buffer;

    this.cfgView = new Float32Array(buf, ex.getCfgPtr(), 64);
    this.statsView = new Int32Array(buf, ex.getStatsPtr(), 64);
    this.eventsView = new Int32Array(buf, ex.getEventsPtr(), MAX_EVENTS * 4);

    const maxGridN = 2048 * 2048;
    this.tileType = new Uint8Array(buf, ex.getTileTypePtr(), maxGridN);
    this.elevation = new Uint8Array(buf, ex.getElevationPtr(), maxGridN);
    this.lootFood = new Uint8Array(buf, ex.getLootFoodPtr(), maxGridN);
    this.lootWater = new Uint8Array(buf, ex.getLootWaterPtr(), maxGridN);
    this.lootGear = new Uint8Array(buf, ex.getLootGearPtr(), maxGridN);
    this.factionClaim = new Uint8Array(buf, ex.getFactionClaimPtr(), maxGridN);
    this.scentHeat = new Uint8Array(buf, ex.getScentHeatPtr(), maxGridN);
    this.roadCond = new Uint8Array(buf, ex.getRoadCondPtr(), maxGridN);
    this.waterDepth = new Uint8Array(buf, ex.getWaterDepthPtr(), maxGridN);
    this.fireHeat = new Uint8Array(buf, ex.getFireHeatPtr(), maxGridN);
    this.burnCooldown = new Uint8Array(buf, ex.getBurnCooldownPtr(), maxGridN);
    this.frameRgbaFull = new Uint8ClampedArray(buf, ex.getFrameRgbaPtr(), maxGridN * 4);

    this.repActive = new Uint8Array(buf, ex.getRepActivePtr(), MAX_REPUBLICS);
    this.repCapital = new Uint8Array(buf, ex.getRepCapitalPtr(), MAX_REPUBLICS);
    this.repMembers = new Uint8Array(buf, ex.getRepMembersPtr(), MAX_REPUBLICS);
    this.repColor = new Uint32Array(buf, ex.getRepColorPtr(), MAX_REPUBLICS);
    this.repPop = new Uint32Array(buf, ex.getRepPopPtr(), MAX_REPUBLICS);
    this.repTreasury = new Float32Array(buf, ex.getRepTreasuryPtr(), MAX_REPUBLICS);
    this.repFounded = new Uint32Array(buf, ex.getRepFoundedPtr(), MAX_REPUBLICS);
    this.facRepublic = new Uint8Array(buf, ex.getFacRepublicPtr(), MAX_FACTIONS);

    this.facActive = new Uint8Array(buf, ex.getFacActivePtr(), MAX_FACTIONS);
    this.facLevel = new Uint8Array(buf, ex.getFacLevelPtr(), MAX_FACTIONS);
    this.facEthos = new Uint8Array(buf, ex.getFacEthosPtr(), MAX_FACTIONS);
    this.facX = new Uint16Array(buf, ex.getFacXPtr(), MAX_FACTIONS);
    this.facY = new Uint16Array(buf, ex.getFacYPtr(), MAX_FACTIONS);
    this.facPop = new Uint16Array(buf, ex.getFacPopPtr(), MAX_FACTIONS);
    this.facFood = new Float32Array(buf, ex.getFacFoodPtr(), MAX_FACTIONS);
    this.facWater = new Float32Array(buf, ex.getFacWaterPtr(), MAX_FACTIONS);
    this.facMats = new Float32Array(buf, ex.getFacMatsPtr(), MAX_FACTIONS);
    this.facColor = new Uint32Array(buf, ex.getFacColorPtr(), MAX_FACTIONS);
    this.facKills = new Uint32Array(buf, ex.getFacKillsPtr(), MAX_FACTIONS);
    this.facFounded = new Uint32Array(buf, ex.getFacFoundedPtr(), MAX_FACTIONS);
    this.lootTableView = new Float32Array(buf, ex.getLootTablePtr(), 18 * 4);
    this.facWealth = new Float32Array(buf, ex.getFacWealthPtr(), MAX_FACTIONS);
    this.facTradeVol = new Uint32Array(buf, ex.getFacTradeVolPtr(), MAX_FACTIONS);
    this.facPriceFood = new Float32Array(buf, ex.getFacPriceFoodPtr(), MAX_FACTIONS);
    this.facPriceWater = new Float32Array(buf, ex.getFacPriceWaterPtr(), MAX_FACTIONS);
    this.facPriceGear = new Float32Array(buf, ex.getFacPriceGearPtr(), MAX_FACTIONS);
    this.facPriceMats = new Float32Array(buf, ex.getFacPriceMatsPtr(), MAX_FACTIONS);
    this.facIndWater = new Uint8Array(buf, ex.getFacIndWaterPtr(), MAX_FACTIONS);
    this.facIndWorkshop = new Uint8Array(buf, ex.getFacIndWorkshopPtr(), MAX_FACTIONS);
    this.facIndChem = new Uint8Array(buf, ex.getFacIndChemPtr(), MAX_FACTIONS);
    this.facIndMetal = new Uint8Array(buf, ex.getFacIndMetalPtr(), MAX_FACTIONS);
    this.facGunpowder = new Float32Array(buf, ex.getFacGunpowderPtr(), MAX_FACTIONS);
    this.facAmmo = new Float32Array(buf, ex.getFacAmmoPtr(), MAX_FACTIONS);
    const resChemPtr = typeof ex.getFacResChemPtr === 'function' ? ex.getFacResChemPtr() : undefined;
    this.facResChem = resChemPtr === undefined ? new Float32Array(MAX_FACTIONS) : new Float32Array(buf, resChemPtr, MAX_FACTIONS);
    const resMetalPtr = typeof ex.getFacResMetalPtr === 'function' ? ex.getFacResMetalPtr() : undefined;
    this.facResMetal = resMetalPtr === undefined ? new Float32Array(MAX_FACTIONS) : new Float32Array(buf, resMetalPtr, MAX_FACTIONS);
    const knowPtr = typeof ex.getFacKnowPtr === 'function' ? ex.getFacKnowPtr() : undefined;
    this.facKnow = knowPtr === undefined ? new Uint8Array(MAX_FACTIONS) : new Uint8Array(buf, knowPtr, MAX_FACTIONS);
    this.facIndClinic = new Uint8Array(buf, ex.getFacIndClinicPtr(), MAX_FACTIONS);
    this.facIndPower = new Uint8Array(buf, ex.getFacIndPowerPtr(), MAX_FACTIONS);
    this.facIndTower = new Uint8Array(buf, ex.getFacIndTowerPtr(), MAX_FACTIONS);
    this.facIndRadio = new Uint8Array(buf, ex.getFacIndRadioPtr(), MAX_FACTIONS);
    this.facIndGreenhouse = new Uint8Array(buf, ex.getFacIndGreenhousePtr(), MAX_FACTIONS);
    this.facWarTarget = new Uint8Array(buf, ex.getFacWarTargetPtr(), MAX_FACTIONS);

    this.agKind = new Uint8Array(buf, ex.getAgKindPtr(), MAX_AGENTS);
    this.agSubkind = new Uint8Array(buf, ex.getAgSubkindPtr(), MAX_AGENTS);
    this.agHp = new Uint8Array(buf, ex.getAgHpPtr(), MAX_AGENTS);
    this.agHunger = new Uint8Array(buf, ex.getAgHungerPtr(), MAX_AGENTS);
    this.agThirst = new Uint8Array(buf, ex.getAgThirstPtr(), MAX_AGENTS);
    this.agInvFood = new Uint8Array(buf, ex.getAgInvFoodPtr(), MAX_AGENTS);
    this.agInvWater = new Uint8Array(buf, ex.getAgInvWaterPtr(), MAX_AGENTS);
    this.agInvGear = new Uint8Array(buf, ex.getAgInvGearPtr(), MAX_AGENTS);
    this.agInvMeds = new Uint8Array(buf, ex.getAgInvMedsPtr(), MAX_AGENTS);
    this.agInvMats = new Uint8Array(buf, ex.getAgInvMatsPtr(), MAX_AGENTS);
    this.agState = new Uint8Array(buf, ex.getAgStatePtr(), MAX_AGENTS);
    this.agSocial = new Uint8Array(buf, ex.getAgSocialPtr(), MAX_AGENTS);
    this.agGroup = new Uint16Array(buf, ex.getAgGroupPtr(), MAX_AGENTS);
    this.agPersonality = new Uint16Array(buf, ex.getAgPersonalityPtr(), MAX_AGENTS);
    this.agRep = new Int8Array(buf, ex.getAgRepPtr(), MAX_AGENTS);
    this.agInfection = new Uint8Array(buf, ex.getAgInfectionPtr(), MAX_AGENTS);
    this.agAge = new Uint16Array(buf, ex.getAgAgePtr(), MAX_AGENTS);
    this.agX = new Float32Array(buf, ex.getAgXPtr(), MAX_AGENTS);
    this.agY = new Float32Array(buf, ex.getAgYPtr(), MAX_AGENTS);
    this.agPdStrategy = new Uint8Array(buf, ex.getAgPdStrategyPtr(), MAX_AGENTS);
    this.agPdMem = new Uint8Array(buf, ex.getAgPdMemPtr(), MAX_AGENTS);
    this.agAdaptTrust = new Int8Array(buf, ex.getAgAdaptTrustPtr(), MAX_AGENTS);
    this.agHomeBase = new Int16Array(buf, ex.getAgHomeBasePtr(), MAX_AGENTS);
    const tamePtr = typeof ex.getAgTamePtr === 'function' ? ex.getAgTamePtr() : undefined;
    this.agTame = tamePtr === undefined ? new Uint8Array(MAX_AGENTS) : new Uint8Array(buf, tamePtr, MAX_AGENTS);
    const skillPtr = typeof ex.getAgSkillPtr === 'function' ? ex.getAgSkillPtr() : undefined;
    this.agSkill = skillPtr === undefined ? new Uint8Array(MAX_AGENTS) : new Uint8Array(buf, skillPtr, MAX_AGENTS);

    this.baseKind = new Uint8Array(buf, ex.getBaseKindPtr(), MAX_BASES);
    this.baseHp = new Uint8Array(buf, ex.getBaseHpPtr(), MAX_BASES);
    this.baseX = new Uint16Array(buf, ex.getBaseXPtr(), MAX_BASES);
    this.baseY = new Uint16Array(buf, ex.getBaseYPtr(), MAX_BASES);
    this.baseFood = new Uint16Array(buf, ex.getBaseFoodPtr(), MAX_BASES);
    this.baseWater = new Uint16Array(buf, ex.getBaseWaterPtr(), MAX_BASES);
    this.baseGear = new Uint16Array(buf, ex.getBaseGearPtr(), MAX_BASES);
    this.baseMats = new Uint16Array(buf, ex.getBaseMatsPtr(), MAX_BASES);
    this.basePop = new Uint16Array(buf, ex.getBasePopPtr(), MAX_BASES);
    this.baseOwner = new Int32Array(buf, ex.getBaseOwnerPtr(), MAX_BASES);
  }

  /** Streaming kernel glue, created on first use (the stream exports may not exist yet). */
  get stream(): StreamKernel {
    if (this.streamKernel === null) this.streamKernel = createStreamKernel(this.ex);
    return this.streamKernel;
  }

  /** Initial population counts per 1024x1024 region, from the params last applied. */
  get density(): PopulationDensity {
    const p = this.lastParams ?? DEFAULT_PARAMS;
    return { humans: p.initialHumans, zombies: p.initialZombies, animals: p.initialAnimals };
  }

  get frameRgba(): Uint8ClampedArray {
    return this.frameRgbaFull.subarray(0, this.gridW * this.gridH * 4);
  }

  applyParams(p: SimParams): void {
    this.lastParams = p;
    this.cfgView[0] = p.zombieSpeed;
    this.cfgView[1] = p.humanSpeed;
    this.cfgView[2] = p.animalSpeed;
    this.cfgView[3] = p.infectionChance;
    this.cfgView[4] = p.hungerRate;
    this.cfgView[5] = p.thirstRate;
    this.cfgView[6] = p.lootRespawnRate;
    this.cfgView[7] = p.hordeHearing;
    this.cfgView[8] = p.settlementGrowth;
    this.cfgView[9] = p.banditry;
    this.cfgView[10] = p.cooperationBias;
    this.cfgView[11] = p.zombieMigration;
    this.cfgView[12] = p.initialHumans;
    this.cfgView[13] = p.initialZombies;
    this.cfgView[14] = p.initialAnimals;
    this.cfgView[15] = p.cityDensity;
    this.cfgView[16] = p.roadDecayRate;
    this.cfgView[17] = p.roadBuildCost;
    this.cfgView[18] = p.waterFlowRate;
    this.cfgView[19] = p.disasterRate;
    this.cfgView[20] = p.fireSpreadRate;
    this.cfgView[21] = p.geneticMutationRate;
    this.cfgView[22] = p.wealthBanditry;
    this.cfgView[23] = p.seasonStrength;
    this.cfgView[24] = p.warIntensity;
    this.cfgView[25] = p.birthRate ?? 1.0;
    this.applyLootTable(p.lootTable ?? DEFAULT_LOOT_TABLE);
  }

  applyLootTable(table: LootTable): void {
    for (let i = 0; i < 18; i++) {
      const r = table[i] ?? { food: 1, water: 1, gear: 1, respawn: 1 };
      const base = i * 4;
      this.lootTableView[base] = r.food;
      this.lootTableView[base + 1] = r.water;
      this.lootTableView[base + 2] = r.gear;
      this.lootTableView[base + 3] = r.respawn;
    }
  }

  get isOpenWorld(): boolean {
    return this.openWorld !== null;
  }

  reset(seed: number, params: SimParams): void {
    this.seed = seed >>> 0 || 1;
    this.lastEventRead = 0;
    if (params.worldMode === 'open') {
      this.resetOpenWorld(params);
      return;
    }
    this.openWorld = null;
    this.gridW = params.gridSize;
    this.gridH = params.gridSize;
    this.applyParams(params);
    this.ex.generateWorld(this.seed, params.gridSize, params.waterStyle);
  }

  /** Builds the macro world, materializes one 2048x2048 region and loads it into the kernel. */
  private resetOpenWorld(params: SimParams): void {
    const regions = clampInt(params.worldRegions ?? 16, 2, 64);
    const world = getMacroWorld(this.seed, regions, params.waterStyle, params.worldShape);
    let rx: number;
    let ry: number;
    if (params.regionX === undefined || params.regionY === undefined) {
      ({ rx, ry } = pickStartRegion(world));
    } else {
      rx = clampInt(params.regionX, 0, regions - 1);
      ry = clampInt(params.regionY, 0, regions - 1);
    }
    const region = materializeRegion(world, rx, ry);

    this.gridW = 2048;
    this.gridH = 2048;
    this.applyParams(params);
    this.ex.beginImportWorld(2048, this.seed);
    this.tileType.set(region.tile);
    this.elevation.set(region.elevation);
    this.waterDepth.set(region.water);
    this.roadCond.set(region.roadCond);

    const herdCount = Math.min(region.herds.length, 64);
    const hints = new DataView(this.ex.memory.buffer, this.ex.getHerdHintPtr(), 64 * 6);
    for (let i = 0; i < herdCount; i++) {
      const h = region.herds[i];
      const off = i * 6;
      hints.setUint16(off, clampInt(h.x, 0, 2047), true);
      hints.setUint16(off + 2, clampInt(h.y, 0, 2047), true);
      hints.setUint8(off + 4, h.species);
      hints.setUint8(off + 5, clampInt(h.count, 0, 255));
    }
    this.ex.finishImportWorld(herdCount);
    this.openWorld = { world, rx, ry, region, window: { originX: rx * 2048, originY: ry * 2048 } };
  }

  step(ticks: number): void {
    if (ticks > 0) this.ex.stepTicks(ticks);
  }

  renderFrame(overlay: OverlayMode, drawAgents: boolean): void {
    this.ex.renderFrame(overlay, drawAgents ? 1 : 0);
  }

  brushSpawnZombies(cx: number, cy: number, radius = 12, count = 200): void {
    this.onCommand?.('brushSpawnZombies', [cx | 0, cy | 0, radius | 0, count | 0]);
    this.ex.brushSpawnZombies(cx | 0, cy | 0, radius | 0, count | 0);
  }

  brushSpawnHumans(cx: number, cy: number, radius = 10, count = 45): void {
    this.onCommand?.('brushSpawnHumans', [cx | 0, cy | 0, radius | 0, count | 0]);
    this.ex.brushSpawnHumans(cx | 0, cy | 0, radius | 0, count | 0);
  }

  brushSpawnAnimals(cx: number, cy: number, radius = 12, count = 40): void {
    this.onCommand?.('brushSpawnAnimals', [cx | 0, cy | 0, radius | 0, count | 0]);
    this.ex.brushSpawnAnimals(cx | 0, cy | 0, radius | 0, count | 0);
  }

  brushAirdrop(cx: number, cy: number, radius = 8): void {
    this.onCommand?.('brushAirdrop', [cx | 0, cy | 0, radius | 0]);
    this.ex.brushAirdrop(cx | 0, cy | 0, radius | 0);
  }

  brushClear(cx: number, cy: number, radius = 14): void {
    this.onCommand?.('brushClear', [cx | 0, cy | 0, radius | 0]);
    this.ex.brushClear(cx | 0, cy | 0, radius | 0);
  }

  disasterWildfire(cx: number, cy: number, radius = 14): void {
    this.onCommand?.('disasterWildfire', [cx | 0, cy | 0, radius | 0]);
    this.ex.disasterWildfire(cx | 0, cy | 0, radius | 0);
  }

  brushExtinguish(cx: number, cy: number, radius = 14): void {
    this.onCommand?.('brushExtinguish', [cx | 0, cy | 0, radius | 0]);
    this.ex.brushExtinguish(cx | 0, cy | 0, radius | 0);
  }

  disasterFlood(cx: number, cy: number, radius = 14): void {
    this.onCommand?.('disasterFlood', [cx | 0, cy | 0, radius | 0]);
    this.ex.disasterFlood(cx | 0, cy | 0, radius | 0);
  }

  disasterQuake(cx: number, cy: number, radius = 16): void {
    this.onCommand?.('disasterQuake', [cx | 0, cy | 0, radius | 0]);
    this.ex.disasterQuake(cx | 0, cy | 0, radius | 0);
  }

  disasterPlague(cx: number, cy: number, radius = 18): void {
    this.onCommand?.('disasterPlague', [cx | 0, cy | 0, radius | 0]);
    this.ex.disasterPlague(cx | 0, cy | 0, radius | 0);
  }

  disasterDrought(cx: number, cy: number, radius = 20): void {
    this.onCommand?.('disasterDrought', [cx | 0, cy | 0, radius | 0]);
    this.ex.disasterDrought(cx | 0, cy | 0, radius | 0);
  }

  brushPaintZone(cx: number, cy: number, radius = 10, tileType = 9): void {
    this.onCommand?.('brushPaintZone', [cx | 0, cy | 0, radius | 0, tileType | 0]);
    this.ex.brushPaintZone(cx | 0, cy | 0, radius | 0, tileType | 0);
  }

  findNearestAgent(wx: number, wy: number, maxDist = 6): number {
    return this.ex.findNearestAgent(wx, wy, maxDist);
  }

  readStats(): SimStats {
    const s = this.statsView;
    return {
      tick: s[0],
      day: s[1],
      humans: s[2],
      zombies: s[3],
      animals: s[4],
      infected: s[5],
      soloHumans: s[6],
      groupHumans: s[7],
      societyHumans: s[8],
      settlements: s[9],
      zombiePacks: s[10],
      totalDeaths: s[11],
      totalZombiesKilled: s[12],
      totalTurned: s[13],
      pdCoops: s[14],
      pdDefects: s[15],
      pdMutualCoop: s[16],
      pdBetrayals: s[17],
      avgFood: s[18] / 10,
      avgWater: s[19] / 10,
      avgGear: s[20],
      activeAgents: s[22],
      gridW: s[23] || this.gridW,
      gridH: s[24] || this.gridH,
      republics: s[25],
      roadTiles: s[26],
      roadsBuilt: s[27],
      territoryTiles: s[28],
      farmsBuilt: s[29],
      terraforms: s[30],
      disasters: s[31],
      tradeVolume: s[32],
      globalWealth: s[33],
      avgPriceFood: s[34] / 100,
      avgPriceWater: s[35] / 100,
      avgPriceGear: s[36] / 100,
      avgPriceMats: s[37] / 100,
      avgAdaptTrust: s[38] / 10,
      stratCoop: s[39],
      stratRecip: s[40],
      stratDefect: s[41],
      activeFires: s[42],
      indWater: s[43],
      indWorkshops: s[44],
      indClinics: s[45],
      indGenerators: s[46],
      indOutput: s[47],
      season: s[48],
      caravansActive: s[49],
      caravansCompleted: s[50],
      caravansAmbushed: s[51],
      indTowers: s[52],
      indRadios: s[53],
      indGreenhouses: s[54],
      warsActive: s[55],
      battlesWon: s[56],
      alliedDispatches: s[57],
      stashes: s[58],
      groupBases: s[59],
      children: s[60],
      totalBirths: s[61],
    };
  }

  readBases(): BaseInfo[] {
    const out: BaseInfo[] = [];
    for (let b = 0; b < MAX_BASES; b++) {
      const k = this.baseKind[b];
      if (k === 0) continue;
      const ownerId = this.baseOwner[b];
      out.push({
        id: b,
        kind: k,
        kindName: BASE_KIND_NAMES[k] ?? 'Stash',
        x: this.baseX[b],
        y: this.baseY[b],
        ownerId,
        hp: this.baseHp[b],
        pop: this.basePop[b],
        food: this.baseFood[b],
        water: this.baseWater[b],
        gear: this.baseGear[b],
        mats: this.baseMats[b],
        abandoned: ownerId < 0,
      });
    }
    return out;
  }

  readFactions(): FactionInfo[] {
    const out: FactionInfo[] = [];
    // One pass over the agents per snapshot, shared by every faction.
    const tamed = new Uint32Array(MAX_FACTIONS);
    const handlers = new Uint32Array(MAX_FACTIONS);
    const chemists = new Uint32Array(MAX_FACTIONS);
    const engineers = new Uint32Array(MAX_FACTIONS);
    for (let i = 0; i < MAX_AGENTS; i++) {
      const k = this.agKind[i];
      if (k === 3) {
        const t = this.agTame[i];
        if (t > 0 && t <= MAX_FACTIONS) tamed[t - 1]++;
      } else if (k === 1) {
        const skill = this.agSkill[i];
        if ((skill & (1 | 4 | 8)) === 0) continue;
        const hb = this.agHomeBase[i];
        if (hb < 0 || hb >= MAX_BASES) continue;
        const o = this.baseOwner[hb];
        if (o < 0 || o >= MAX_FACTIONS) continue;
        if ((skill & 1) !== 0) handlers[o]++;
        if ((skill & 4) !== 0) chemists[o]++;
        if ((skill & 8) !== 0) engineers[o]++;
      }
    }
    for (let f = 0; f < MAX_FACTIONS; f++) {
      if (this.facActive[f] === 0) continue;
      const rep = this.facRepublic[f];
      out.push({
        id: f,
        name: settlementName(f, this.seed),
        level: this.facLevel[f],
        ethos: this.facEthos[f],
        x: this.facX[f],
        y: this.facY[f],
        pop: this.facPop[f],
        food: Math.round(this.facFood[f]),
        water: Math.round(this.facWater[f]),
        materials: Math.round(this.facMats[f]),
        colorCss: abgrToCss(this.facColor[f]),
        colorAbgr: this.facColor[f],
        kills: this.facKills[f],
        foundedTick: this.facFounded[f],
        republicId: rep < MAX_REPUBLICS ? rep : -1,
        wealth: Math.round(this.facWealth[f]),
        tradeVol: this.facTradeVol[f],
        priceFood: Math.round(this.facPriceFood[f] * 100) / 100,
        priceWater: Math.round(this.facPriceWater[f] * 100) / 100,
        priceGear: Math.round(this.facPriceGear[f] * 100) / 100,
        priceMats: Math.round(this.facPriceMats[f] * 100) / 100,
        indWater: this.facIndWater[f],
        indWorkshop: this.facIndWorkshop[f],
        indChem: this.facIndChem[f],
        indMetal: this.facIndMetal[f],
        gunpowder: Math.round(this.facGunpowder[f]),
        ammo: Math.round(this.facAmmo[f]),
        indClinic: this.facIndClinic[f],
        indPower: this.facIndPower[f],
        indTower: this.facIndTower[f],
        indRadio: this.facIndRadio[f],
        indGreenhouse: this.facIndGreenhouse[f],
        warTarget: this.facWarTarget[f] < MAX_FACTIONS ? this.facWarTarget[f] : -1,
        tamed: tamed[f],
        handlers: handlers[f],
        chemists: chemists[f],
        engineers: engineers[f],
        resChem: Math.min(100, Math.max(0, Math.round(this.facResChem[f]))),
        resMetal: Math.min(100, Math.max(0, Math.round(this.facResMetal[f]))),
        knowChem: (this.facKnow[f] & 1) !== 0,
        knowMetal: (this.facKnow[f] & 2) !== 0,
      });
    }
    return out;
  }

  readRepublics(): RepublicInfo[] {
    const out: RepublicInfo[] = [];
    for (let r = 0; r < MAX_REPUBLICS; r++) {
      if (this.repActive[r] === 0) continue;
      out.push({
        id: r,
        name: republicName(r, this.seed),
        capitalId: this.repCapital[r],
        members: this.repMembers[r],
        pop: this.repPop[r],
        treasury: Math.round(this.repTreasury[r]),
        colorCss: abgrToCss(this.repColor[r]),
        foundedTick: this.repFounded[r],
      });
    }
    return out;
  }

  drainEvents(): SimEvent[] {
    const writeIdx = this.statsView[21];
    const start = Math.max(this.lastEventRead, writeIdx - MAX_EVENTS);
    const out: SimEvent[] = [];
    for (let i = start; i < writeIdx; i++) {
      const slot = i & (MAX_EVENTS - 1);
      const base = slot * 4;
      const tick = this.eventsView[base];
      const type = this.eventsView[base + 1];
      const argA = this.eventsView[base + 2];
      const argB = this.eventsView[base + 3];
      const name = settlementName(argA, this.seed);
      let text = '';
      if (type === 1) text = `Day ${Math.floor(tick / 1440)}: ${name} society founded`;
      else if (type === 2) text = `Day ${Math.floor(tick / 1440)}: ${name} upgraded to ${TIER_NAMES[argB] ?? 'Outpost'}`;
      else if (type === 3) text = `Day ${Math.floor(tick / 1440)}: ${name} fell`;
      else if (type === 4) text = `Day ${Math.floor(tick / 1440)}: Horde breached ${name}'s wall`;
      else if (type === 5) text = `Day ${Math.floor(tick / 1440)}: ${name} launched a raid`;
      else if (type === 6) text = `Day ${Math.floor(tick / 1440)}: Survivors banded into Group #${argA}`;
      else if (type === 7) text = `Day ${Math.floor(tick / 1440)}: ${name} began highway to ${settlementName(argB, this.seed)}`;
      else if (type === 8) text = `Day ${Math.floor(tick / 1440)}: ${republicName(argA, this.seed)} founded!`;
      else if (type === 9) text = `Day ${Math.floor(tick / 1440)}: ${settlementName(argB, this.seed)} joined ${republicName(argA, this.seed)}`;
      else if (type === 10) {
        const dNames = ['Wildfire', 'Flash Flood', 'Earthquake', 'Plague', 'Drought'];
        text = `Day ${Math.floor(tick / 1440)}: ${dNames[argA] ?? 'Disaster'} struck!`;
      } else if (type === 11) {
        text = `Day ${Math.floor(tick / 1440)}: ${name} terraformed wetlands`;
      } else if (type === 12) {
        const indNames = ['Water Purifier', 'Scrap Workshop', 'Field Clinic', 'Generator Mill', 'Watchtower', 'Radio Tower', 'Greenhouse'];
        text = `Day ${Math.floor(tick / 1440)}: ${name} built ${indNames[argB] ?? 'Industry'}`;
      } else if (type === 13) {
        text = `Day ${Math.floor(tick / 1440)}: ${name} caravan reached ${settlementName(argB, this.seed)}`;
      } else if (type === 14) {
        text = `Day ${Math.floor(tick / 1440)}: Raiders ambushed ${name} caravan!`;
      } else if (type === 15) {
        text = `Day ${Math.floor(tick / 1440)}: ${name} declared war on ${settlementName(argB, this.seed)}!`;
      } else if (type === 16) {
        text = `Day ${Math.floor(tick / 1440)}: ${name} sent allied troops to ${settlementName(argB, this.seed)}`;
      } else if (type === 17) {
        const bName = BASE_KIND_NAMES[argA] ?? 'Stash';
        text = `Day ${Math.floor(tick / 1440)}: Survivors established a ${bName}`;
      } else if (type === 18) {
        if (argA === 2) text = `Day ${Math.floor(tick / 1440)}: A child was born in ${settlementName(argB, this.seed)}`;
        else text = `Day ${Math.floor(tick / 1440)}: A child was born to survivors`;
      }
      if (text) out.push({ tick, type, argA, argB, text });
    }
    this.lastEventRead = writeIdx;
    return out;
  }

  inspectTile(x: number, y: number): TileInspection {
    const tx = Math.max(0, Math.min(this.gridW - 1, Math.floor(x)));
    const ty = Math.max(0, Math.min(this.gridH - 1, Math.floor(y)));
    const idx = ty * this.gridW + tx;
    const t = this.tileType[idx];
    const claim = this.factionClaim[idx];
    let tileBase: BaseInfo | null = null;
    for (let b = 0; b < MAX_BASES; b++) {
      const k = this.baseKind[b];
      if (k === 0) continue;
      if (Math.abs(this.baseX[b] - tx) <= 2 && Math.abs(this.baseY[b] - ty) <= 2) {
        const ownerId = this.baseOwner[b];
        tileBase = {
          id: b,
          kind: k,
          kindName: BASE_KIND_NAMES[k] ?? 'Stash',
          x: this.baseX[b],
          y: this.baseY[b],
          ownerId,
          hp: this.baseHp[b],
          pop: this.basePop[b],
          food: this.baseFood[b],
          water: this.baseWater[b],
          gear: this.baseGear[b],
          mats: this.baseMats[b],
          abandoned: ownerId < 0,
        };
        break;
      }
    }
    return {
      x: tx,
      y: ty,
      tileType: t,
      tileName: TILE_NAMES[t] ?? 'Unknown',
      elevation: this.elevation[idx],
      roadCond: this.roadCond[idx],
      waterDepth: this.waterDepth[idx],
      fireHeat: this.fireHeat[idx],
      food: this.lootFood[idx],
      water: this.lootWater[idx],
      gear: this.lootGear[idx],
      scent: this.scentHeat[idx],
      claimFactionId: claim > 0 ? claim - 1 : -1,
      base: tileBase,
    };
  }

  inspectAgent(idx: number): AgentInspection | null {
    if (idx < 0 || idx >= MAX_AGENTS) return null;
    const k = this.agKind[idx];
    if (k === 0) return null;
    const sub = this.agSubkind[idx];
    const kind = k === 1 ? 'human' : k === 2 ? 'zombie' : 'animal';
    const subkindName =
      k === 1
        ? (HUMAN_ARCHETYPES[sub] ?? 'Survivor')
        : k === 2
          ? (ZOMBIE_SUBKINDS[sub] ?? 'Walker')
          : (ANIMAL_SUBKINDS[sub] ?? 'Deer');
    const p = this.agPersonality[idx];
    const soc = this.agSocial[idx];
    return {
      index: idx,
      kind,
      subkindName,
      x: this.agX[idx],
      y: this.agY[idx],
      hp: this.agHp[idx],
      hunger: this.agHunger[idx],
      thirst: this.agThirst[idx],
      food: this.agInvFood[idx],
      water: this.agInvWater[idx],
      gear: this.agInvGear[idx],
      meds: this.agInvMeds[idx],
      mats: this.agInvMats[idx],
      stateName: AGENT_STATES[this.agState[idx]] ?? 'Idle',
      socialName: SOCIAL_TIERS[soc] ?? 'Solo',
      groupId: this.agGroup[idx],
      rep: this.agRep[idx],
      coop: p & 15,
      brave: (p >> 4) & 15,
      greed: (p >> 8) & 15,
      trust: (p >> 12) & 15,
      infection: this.agInfection[idx],
      age: this.agAge[idx],
      isChild: k === 1 && this.agAge[idx] < CHILD_MATURITY_AGE,
      homeBaseId: this.agHomeBase[idx],
      strategyName: k === 1 ? (PD_STRATEGY_NAMES[this.agPdStrategy[idx]] ?? 'Tit-for-Tat') : 'N/A',
      adaptTrust: this.agAdaptTrust[idx],
      recentBetrayals: (this.agPdMem[idx] >> 3) & 7,
    };
  }
}

export async function createSim(seed = 1337, params: SimParams = DEFAULT_PARAMS): Promise<DeadGridSim> {
  const bytes = decodeBase64(SIM_WASM_BASE64);
  const { instance } = await WebAssembly.instantiate(bytes.buffer as ArrayBuffer, {
    env: {
      abort() {
        throw new Error('WASM abort');
      },
    },
  });
  const sim = new DeadGridSim(instance);
  sim.reset(seed, params);
  return sim;
}
