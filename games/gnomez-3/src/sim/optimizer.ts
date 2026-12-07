import { createSim, DEFAULT_PARAMS, DeadGridSim, type GridSize, type SimParams, type SimStats } from './bridge';
import { TARGETS, rangeScore } from './targets';
import { createSurrogateScorer, type SurrogateScorer } from './gpuSurrogate';
import { createWorkerPool, getDefaultWorkerCount, type SimEvalJob, type SimEvalRunner } from './workerPool';

export type TunableKey =
  | 'zombieSpeed'
  | 'humanSpeed'
  | 'animalSpeed'
  | 'infectionChance'
  | 'hungerRate'
  | 'thirstRate'
  | 'lootRespawnRate'
  | 'hordeHearing'
  | 'cooperationBias'
  | 'banditry'
  | 'wealthBanditry'
  | 'settlementGrowth'
  | 'zombieMigration'
  | 'roadDecayRate'
  | 'roadBuildCost'
  | 'waterFlowRate'
  | 'disasterRate'
  | 'fireSpreadRate'
  | 'geneticMutationRate'
  | 'seasonStrength'
  | 'warIntensity'
  | 'cityDensity'
  | 'birthRate'
  | 'initialHumans'
  | 'initialZombies'
  | 'initialAnimals';

export interface TunableParamDef {
  key: TunableKey;
  label: string;
  min: number;
  max: number;
  step: number;
  isInt?: boolean;
}

export const TUNABLE_PARAMS: TunableParamDef[] = [
  { key: 'cooperationBias', label: 'PD Coop Bias', min: 0.0, max: 1.0, step: 0.05 },
  { key: 'banditry', label: 'Banditry %', min: 0.0, max: 1.0, step: 0.05 },
  { key: 'wealthBanditry', label: 'Wealth → Banditry', min: 0.0, max: 2.0, step: 0.05 },
  { key: 'zombieSpeed', label: 'Zombie Speed', min: 0.1, max: 1.0, step: 0.02 },
  { key: 'humanSpeed', label: 'Human Speed', min: 0.2, max: 1.0, step: 0.02 },
  { key: 'animalSpeed', label: 'Animal Speed', min: 0.2, max: 1.0, step: 0.02 },
  { key: 'infectionChance', label: 'Infection %', min: 0.0, max: 1.0, step: 0.05 },
  { key: 'hungerRate', label: 'Hunger Drain', min: 0.2, max: 2.5, step: 0.1 },
  { key: 'thirstRate', label: 'Thirst Drain', min: 0.2, max: 2.5, step: 0.1 },
  { key: 'lootRespawnRate', label: 'Loot Respawn', min: 0.0, max: 2.5, step: 0.1 },
  { key: 'hordeHearing', label: 'Noise Hearing', min: 0.2, max: 2.5, step: 0.1 },
  { key: 'settlementGrowth', label: 'Society Growth', min: 0.2, max: 2.5, step: 0.1 },
  { key: 'zombieMigration', label: 'Edge Migration', min: 0.0, max: 1.5, step: 0.1 },
  { key: 'roadDecayRate', label: 'Road Decay', min: 0.0, max: 1.5, step: 0.05 },
  { key: 'roadBuildCost', label: 'Road Cost', min: 0.25, max: 2.5, step: 0.05 },
  { key: 'waterFlowRate', label: 'Water Flow', min: 0.0, max: 2.0, step: 0.05 },
  { key: 'disasterRate', label: 'Disaster Rate', min: 0.0, max: 2.0, step: 0.05 },
  { key: 'fireSpreadRate', label: 'Fire Spread', min: 0.0, max: 1.5, step: 0.05 },
  { key: 'geneticMutationRate', label: 'Gene Mutation', min: 0.0, max: 0.5, step: 0.02 },
  { key: 'seasonStrength', label: 'Seasons', min: 0.0, max: 2.0, step: 0.1 },
  { key: 'warIntensity', label: 'War Intensity', min: 0.0, max: 2.0, step: 0.1 },
  { key: 'cityDensity', label: 'City Density', min: 0.4, max: 1.8, step: 0.1 },
  { key: 'birthRate', label: 'Birth Rate', min: 0.0, max: 2.5, step: 0.1 },
  { key: 'initialHumans', label: 'Init Humans', min: 500, max: 80000, step: 500, isInt: true },
  { key: 'initialZombies', label: 'Init Zombies', min: 500, max: 150000, step: 1000, isInt: true },
  { key: 'initialAnimals', label: 'Init Animals', min: 200, max: 30000, step: 500, isInt: true },
];

export type FitnessObjectiveId = 'balanced' | 'thriving' | 'republics' | 'chaotic' | 'custom' | 'gz3-targets';
export type SearchStrategy = 'surrogate-evo' | 'adaptive-es' | 'lhs-random';

export interface CustomWeights {
  humans: number;
  zombies: number;
  children: number;
  societies: number;
  bases: number;
  republics: number;
  pdCoop: number;
  infra: number;
  combat: number;
}

export const DEFAULT_CUSTOM_WEIGHTS: CustomWeights = {
  humans: 1,
  zombies: 0.2,
  children: 1,
  societies: 1,
  bases: 0.8,
  republics: 1,
  pdCoop: 0.5,
  infra: 0.6,
  combat: 0,
};

export const FITNESS_OBJECTIVES: { id: FitnessObjectiveId; label: string; desc: string }[] = [
  { id: 'balanced', label: 'Balanced Apocalypse', desc: 'Sustained humans + zombies + societies + infrastructure' },
  { id: 'thriving', label: 'Thriving Civilization', desc: 'Maximizes human population, societies, farms & roads' },
  { id: 'republics', label: 'Utopian Republics', desc: 'Maximizes Republics, PD cooperation & territory' },
  { id: 'chaotic', label: 'Chaotic Survival', desc: 'Maximizes combat, disasters, zombies & narrow survival' },
  { id: 'gz3-targets', label: 'GnomeZ 3 targets', desc: 'Population curves, factions and wars scored against the balance-lab target ranges (0..1000)' },
  { id: 'custom', label: 'Custom Weights', desc: 'User-defined multi-metric objective weights' },
];

/**
 * The fast proxy of the balance-lab targets (src/sim/targets.ts) for one finished run: only the final SimStats exist, so it scores
 * humans / zombies / animals against the Play start counts, and the faction (settlement) and war counts, each 0..1, mean x 1000.
 * The curve metric picked depends on how many days the run covered (day 2+: humans, 5+: zombies, 6+: animals).
 */
function gz3TargetsFitness(s: SimStats): number {
  const range = (id: string): { min: number; max: number } => TARGETS.find((t) => t.id === id)!;
  const parts: number[] = [];
  const d = s.day;
  const score = (id: string, v: number): number => rangeScore(v, range(id).min, range(id).max);
  if (d >= 2) parts.push(score(d >= 10 ? 'humans.d10' : d >= 5 ? 'humans.d5' : 'humans.d2', s.humans / Math.max(1, DEFAULT_PARAMS.initialHumans)));
  if (d >= 5) parts.push(score(d >= 30 ? 'zombies.d30' : d >= 10 ? 'zombies.d10' : 'zombies.d5', s.zombies / Math.max(1, DEFAULT_PARAMS.initialZombies)));
  if (d >= 6) parts.push(score('animals.d6', s.animals / Math.max(1, DEFAULT_PARAMS.initialAnimals)));
  if (d >= 5) parts.push(score(d >= 30 ? 'factions.d30' : d >= 10 ? 'factions.d10' : 'factions.d5', s.settlements));
  // Wars should be occasional: one or two running at a time is fine.
  parts.push(rangeScore(s.warsActive, 0, 2));
  // A run too short for any curve still prefers living populations.
  if (d < 2) parts.push(Math.min(1, (s.humans + s.zombies) / Math.max(1, DEFAULT_PARAMS.initialHumans + DEFAULT_PARAMS.initialZombies)));
  return (parts.reduce((a, b) => a + b, 0) / parts.length) * 1000;
}

export function computeFitness(
  s: SimStats,
  objective: FitnessObjectiveId,
  customWeights?: CustomWeights,
): number {
  const pdTotal = s.pdCoops + s.pdDefects;
  const pdCoopPct = pdTotal > 0 ? (s.pdCoops / pdTotal) * 100 : 50;
  const industry = s.indWater + s.indWorkshops + s.indClinics + s.indGenerators + s.indTowers + s.indRadios + s.indGreenhouses;
  const infra = s.roadsBuilt + s.farmsBuilt * 2 + s.terraforms * 3 + industry * 4 + s.caravansCompleted * 3;

  if (objective === 'gz3-targets') return gz3TargetsFitness(s);

  if (objective === 'custom') {
    const w = customWeights ?? DEFAULT_CUSTOM_WEIGHTS;
    const bases = s.stashes + s.groupBases;
    const combat = s.totalZombiesKilled + s.totalTurned;
    return (
      s.humans * 0.4 * w.humans +
      s.zombies * 0.15 * w.zombies +
      s.children * 2.5 * w.children +
      s.settlements * 100 * w.societies +
      bases * 18 * w.bases +
      s.republics * 300 * w.republics +
      pdCoopPct * 12 * w.pdCoop +
      infra * 15 * w.infra +
      combat * 0.4 * w.combat
    );
  }

  if (objective === 'thriving') {
    return (
      s.humans * 0.4 +
      s.settlements * 120 +
      s.republics * 350 +
      infra * 15 +
      pdCoopPct * 10
    );
  }
  if (objective === 'republics') {
    return (
      s.republics * 600 +
      s.settlements * 100 +
      pdCoopPct * 25 +
      s.territoryTiles * 0.15 +
      s.humans * 0.2
    );
  }
  if (objective === 'chaotic') {
    return (
      (s.humans > 20 ? 600 : 0) +
      s.totalZombiesKilled * 0.6 +
      s.totalTurned * 0.8 +
      s.disasters * 150 +
      s.zombies * 0.15
    );
  }
  // 'balanced'
  const balanceBonus = s.humans > 50 && s.zombies > 50 ? 500 : 0;
  const ratio = Math.min(s.humans, s.zombies) / Math.max(1, Math.max(s.humans, s.zombies));
  return (
    balanceBonus +
    ratio * 800 +
    s.settlements * 80 +
    s.republics * 200 +
    infra * 10 +
    s.humans * 0.15
  );
}

export interface EvalSummary {
  params: SimParams;
  meanFitness: number;
  minFitness: number;
  maxFitness: number;
  meanHumans: number;
  meanZombies: number;
  meanSettlements: number;
  meanRepublics: number;
  meanPdCoopPct: number;
  meanInfra: number;
  meanChildren: number;
  meanBases: number;
  meanBirths: number;
  meanCombat: number;
  perSeed: { seed: number; fitness: number; stats: SimStats }[];
}

export interface FeatureImportance {
  key: TunableKey;
  label: string;
  correlation: number;
  bestVal: number;
  baseVal: number;
}

export interface HeatmapCell {
  ix: number;
  iy: number;
  xVal: number;
  yVal: number;
  summary: EvalSummary;
}

export interface HeatmapResult {
  paramX: TunableKey;
  labelX: string;
  paramY: TunableKey;
  labelY: string;
  xValues: number[];
  yValues: number[];
  gridX: number;
  gridY: number;
  objective: FitnessObjectiveId;
  seeds: number[];
  ticks: number;
  cells: HeatmapCell[];
  best: HeatmapCell;
  elapsedMs: number;
  runsPerSec: number;
  backendLabel: string;
}

export interface SweepPoint {
  value: number;
  summary: EvalSummary;
}

export interface SweepResult {
  paramKey: TunableKey;
  paramLabel: string;
  objective: FitnessObjectiveId;
  seeds: number[];
  ticks: number;
  points: SweepPoint[];
  best: SweepPoint;
  elapsedMs: number;
  runsPerSec: number;
  backendLabel: string;
}

export interface OptimizerGenSample {
  gen: number;
  bestFitness: number;
  meanFitness: number;
  bestParams: SimParams;
  bestSummary: EvalSummary;
}

export interface OptimizerResult {
  objective: FitnessObjectiveId;
  tunedKeys: TunableKey[];
  seeds: number[];
  ticks: number;
  baseline: EvalSummary;
  best: EvalSummary;
  history: OptimizerGenSample[];
  allEvaluated: EvalSummary[];
  importance: FeatureImportance[];
  elapsedMs: number;
  runsPerSec: number;
  backendLabel: string;
}

const yieldTick = (): Promise<void> => new Promise((r) => setTimeout(r, 0));

export function buildSeedList(baseSeed: number, count: number): number[] {
  const out: number[] = [];
  let s = baseSeed >>> 0 || 1337;
  for (let i = 0; i < count; i++) {
    out.push(s);
    s = (s * 1664525 + 1013904223) >>> 0 || i + 2;
  }
  return out;
}

export function summarizeSeedStats(
  candidate: SimParams,
  perSeed: { seed: number; fitness: number; stats: SimStats }[],
): EvalSummary {
  const n = Math.max(1, perSeed.length);
  let sumFit = 0;
  let minFit = Infinity;
  let maxFit = -Infinity;
  let sumH = 0;
  let sumZ = 0;
  let sumSoc = 0;
  let sumRep = 0;
  let sumPd = 0;
  let sumInf = 0;
  let sumChild = 0;
  let sumBase = 0;
  let sumBirth = 0;
  let sumCombat = 0;

  for (const r of perSeed) {
    sumFit += r.fitness;
    if (r.fitness < minFit) minFit = r.fitness;
    if (r.fitness > maxFit) maxFit = r.fitness;
    sumH += r.stats.humans;
    sumZ += r.stats.zombies;
    sumSoc += r.stats.settlements;
    sumRep += r.stats.republics;
    const totPd = r.stats.pdCoops + r.stats.pdDefects;
    sumPd += totPd > 0 ? (r.stats.pdCoops / totPd) * 100 : 50;
    sumInf += r.stats.roadsBuilt + r.stats.farmsBuilt + r.stats.terraforms;
    sumChild += r.stats.children;
    sumBase += r.stats.stashes + r.stats.groupBases;
    sumBirth += r.stats.totalBirths;
    sumCombat += r.stats.totalZombiesKilled + r.stats.totalTurned;
  }

  return {
    params: candidate,
    meanFitness: sumFit / n,
    minFitness: Number.isFinite(minFit) ? minFit : 0,
    maxFitness: Number.isFinite(maxFit) ? maxFit : 0,
    meanHumans: sumH / n,
    meanZombies: sumZ / n,
    meanSettlements: sumSoc / n,
    meanRepublics: sumRep / n,
    meanPdCoopPct: sumPd / n,
    meanInfra: sumInf / n,
    meanChildren: sumChild / n,
    meanBases: sumBase / n,
    meanBirths: sumBirth / n,
    meanCombat: sumCombat / n,
    perSeed,
  };
}

export function computeFeatureImportance(
  samples: EvalSummary[],
  defs: TunableParamDef[],
  baseline: EvalSummary,
  best: EvalSummary,
): FeatureImportance[] {
  const n = samples.length;
  const out: FeatureImportance[] = [];
  if (n < 2) {
    return defs.map((d) => ({
      key: d.key,
      label: d.label,
      correlation: 0,
      bestVal: best.params[d.key] as number,
      baseVal: baseline.params[d.key] as number,
    }));
  }

  let meanY = 0;
  for (const s of samples) meanY += s.meanFitness;
  meanY /= n;

  for (const d of defs) {
    let meanX = 0;
    for (const s of samples) meanX += s.params[d.key] as number;
    meanX /= n;

    let num = 0;
    let denX = 0;
    let denY = 0;
    for (const s of samples) {
      const dx = (s.params[d.key] as number) - meanX;
      const dy = s.meanFitness - meanY;
      num += dx * dy;
      denX += dx * dx;
      denY += dy * dy;
    }
    const den = Math.sqrt(denX * denY);
    const correlation = den > 1e-9 ? Math.max(-1, Math.min(1, num / den)) : 0;
    out.push({
      key: d.key,
      label: d.label,
      correlation,
      bestVal: best.params[d.key] as number,
      baseVal: baseline.params[d.key] as number,
    });
  }

  out.sort((a, b) => Math.abs(b.correlation) - Math.abs(a.correlation));
  return out;
}

export function computeParetoFront(
  samples: EvalSummary[],
  pickX: (s: EvalSummary) => number,
  pickY: (s: EvalSummary) => number,
): number[] {
  const n = samples.length;
  if (n === 0) return [];
  const xs = samples.map(pickX);
  const ys = samples.map(pickY);
  const front: number[] = [];

  for (let i = 0; i < n; i++) {
    let dominated = false;
    for (let j = 0; j < n; j++) {
      if (i === j) continue;
      if (xs[j] >= xs[i] && ys[j] >= ys[i] && (xs[j] > xs[i] || ys[j] > ys[i])) {
        dominated = true;
        break;
      }
    }
    if (!dominated) front.push(i);
  }
  front.sort((a, b) => xs[a] - xs[b]);
  return front;
}

export async function evaluateCandidate(
  sim: DeadGridSim,
  baseParams: SimParams,
  overrides: Partial<SimParams>,
  seeds: number[],
  ticks: number,
  objective: FitnessObjectiveId,
  onSeedDone?: () => void,
  shouldStop?: () => boolean,
): Promise<EvalSummary> {
  const candidate: SimParams = { ...baseParams, ...overrides };
  const perSeed: { seed: number; fitness: number; stats: SimStats }[] = [];

  for (const sd of seeds) {
    if (shouldStop?.()) break;
    sim.reset(sd, candidate);
    let left = ticks;
    while (left > 0) {
      if (shouldStop?.()) break;
      const chunk = Math.min(left, 100);
      sim.step(chunk);
      left -= chunk;
      if (left > 0) await yieldTick();
    }
    const stats = sim.readStats();
    perSeed.push({ seed: sd, fitness: computeFitness(stats, objective), stats });
    onSeedDone?.();
    await yieldTick();
  }

  return summarizeSeedStats(candidate, perSeed);
}

function formatRunnerLabel(runner: SimEvalRunner, surrogate?: SurrogateScorer | null): string {
  const wLabel = runner.mode === 'workers' ? `${runner.workers} Workers` : '1 Thread';
  return surrogate ? `${wLabel} + ${surrogate.label}` : wLabel;
}

export async function runParameterSweep(
  opts: {
    baseParams: SimParams;
    paramKey: TunableKey;
    min: number;
    max: number;
    stepsM: number;
    seedsN: number;
    baseSeed: number;
    ticks: number;
    objective: FitnessObjectiveId;
    customWeights?: CustomWeights;
    sim?: DeadGridSim;
    workers?: number;
    fastGrid?: boolean;
    runner?: SimEvalRunner;
  },
  onProgress?: (
    done: number,
    total: number,
    points: SweepPoint[],
    meta?: { runsPerSec: number; backendLabel: string },
  ) => void,
  shouldStop?: () => boolean,
): Promise<SweepResult> {
  const ownsRunner = !opts.runner;
  const runner = opts.runner ?? createWorkerPool(opts.sim ? 1 : (opts.workers ?? getDefaultWorkerCount()), opts.sim);
  const def = TUNABLE_PARAMS.find((p) => p.key === opts.paramKey)!;
  const seeds = buildSeedList(opts.baseSeed, opts.seedsN);
  const gridSize: GridSize = opts.fastGrid ? 256 : 512;
  const backendLabel = formatRunnerLabel(runner, null);
  const t0 = performance.now();

  const values: number[] = [];
  const candidates: SimParams[] = [];
  const jobs: SimEvalJob[] = [];

  for (let m = 0; m < opts.stepsM; m++) {
    const t = opts.stepsM <= 1 ? 0 : m / (opts.stepsM - 1);
    let val = opts.min + (opts.max - opts.min) * t;
    val = def.isInt ? Math.round(val) : Math.round(val * 1000) / 1000;
    values.push(val);
    const cand: SimParams = { ...opts.baseParams, [opts.paramKey]: val, gridSize };
    candidates.push(cand);
    for (const seed of seeds) {
      jobs.push({ seed, params: cand, ticks: opts.ticks });
    }
  }

  const total = jobs.length;
  let done = 0;
  const points: SweepPoint[] = [];

  try {
    const results = await runner.runBatch(
      jobs,
      () => {
        done++;
        const sec = Math.max(0.001, (performance.now() - t0) / 1000);
        onProgress?.(done, total, points, { runsPerSec: done / sec, backendLabel });
      },
      shouldStop,
    );

    for (let m = 0; m < opts.stepsM; m++) {
      const perSeed: { seed: number; fitness: number; stats: SimStats }[] = [];
      for (let s = 0; s < seeds.length; s++) {
        const st = results[m * seeds.length + s];
        if (st) {
          perSeed.push({
            seed: seeds[s],
            fitness: computeFitness(st, opts.objective, opts.customWeights),
            stats: st,
          });
        }
      }
      if (perSeed.length > 0) {
        points.push({
          value: values[m],
          summary: summarizeSeedStats(candidates[m], perSeed),
        });
      }
    }

    const elapsedMs = performance.now() - t0;
    const runsPerSec = done / Math.max(0.001, elapsedMs / 1000);
    onProgress?.(done, total, points, { runsPerSec, backendLabel });

    let best = points[0];
    for (const pt of points) {
      if (pt.summary.meanFitness > best.summary.meanFitness) best = pt;
    }

    return {
      paramKey: opts.paramKey,
      paramLabel: def.label,
      objective: opts.objective,
      seeds,
      ticks: opts.ticks,
      points,
      best,
      elapsedMs,
      runsPerSec,
      backendLabel,
    };
  } finally {
    if (ownsRunner) runner.dispose();
  }
}

export async function run2DHeatmap(
  opts: {
    baseParams: SimParams;
    paramX: TunableKey;
    minX: number;
    maxX: number;
    gridX: number;
    paramY: TunableKey;
    minY: number;
    maxY: number;
    gridY: number;
    seedsN: number;
    baseSeed: number;
    ticks: number;
    objective: FitnessObjectiveId;
    customWeights?: CustomWeights;
    sim?: DeadGridSim;
    workers?: number;
    fastGrid?: boolean;
    runner?: SimEvalRunner;
  },
  onProgress?: (
    done: number,
    total: number,
    cells: HeatmapCell[],
    meta?: { runsPerSec: number; backendLabel: string },
  ) => void,
  shouldStop?: () => boolean,
): Promise<HeatmapResult> {
  const ownsRunner = !opts.runner;
  const runner = opts.runner ?? createWorkerPool(opts.sim ? 1 : (opts.workers ?? getDefaultWorkerCount()), opts.sim);
  const defX = TUNABLE_PARAMS.find((p) => p.key === opts.paramX)!;
  const defY = TUNABLE_PARAMS.find((p) => p.key === opts.paramY)!;
  const seeds = buildSeedList(opts.baseSeed, opts.seedsN);
  const gridSize: GridSize = opts.fastGrid ? 256 : 512;
  const backendLabel = formatRunnerLabel(runner, null);
  const t0 = performance.now();

  const xValues: number[] = [];
  for (let ix = 0; ix < opts.gridX; ix++) {
    const t = opts.gridX <= 1 ? 0 : ix / (opts.gridX - 1);
    const raw = opts.minX + (opts.maxX - opts.minX) * t;
    xValues.push(defX.isInt ? Math.round(raw) : Math.round(raw * 1000) / 1000);
  }
  const yValues: number[] = [];
  for (let iy = 0; iy < opts.gridY; iy++) {
    const t = opts.gridY <= 1 ? 0 : iy / (opts.gridY - 1);
    const raw = opts.minY + (opts.maxY - opts.minY) * t;
    yValues.push(defY.isInt ? Math.round(raw) : Math.round(raw * 1000) / 1000);
  }

  const jobs: SimEvalJob[] = [];
  const candidates: SimParams[] = [];
  for (let iy = 0; iy < opts.gridY; iy++) {
    for (let ix = 0; ix < opts.gridX; ix++) {
      const cand: SimParams = {
        ...opts.baseParams,
        [opts.paramX]: xValues[ix],
        [opts.paramY]: yValues[iy],
        gridSize,
      };
      candidates.push(cand);
      for (const seed of seeds) {
        jobs.push({ seed, params: cand, ticks: opts.ticks });
      }
    }
  }

  const total = jobs.length;
  let done = 0;
  const cells: HeatmapCell[] = [];

  try {
    const results = await runner.runBatch(
      jobs,
      () => {
        done++;
        const sec = Math.max(0.001, (performance.now() - t0) / 1000);
        onProgress?.(done, total, cells, { runsPerSec: done / sec, backendLabel });
      },
      shouldStop,
    );

    let cellIdx = 0;
    for (let iy = 0; iy < opts.gridY; iy++) {
      for (let ix = 0; ix < opts.gridX; ix++) {
        const perSeed: { seed: number; fitness: number; stats: SimStats }[] = [];
        for (let s = 0; s < seeds.length; s++) {
          const st = results[cellIdx * seeds.length + s];
          if (st) {
            perSeed.push({
              seed: seeds[s],
              fitness: computeFitness(st, opts.objective, opts.customWeights),
              stats: st,
            });
          }
        }
        if (perSeed.length > 0) {
          cells.push({
            ix,
            iy,
            xVal: xValues[ix],
            yVal: yValues[iy],
            summary: summarizeSeedStats(candidates[cellIdx], perSeed),
          });
        }
        cellIdx++;
      }
    }

    const elapsedMs = performance.now() - t0;
    const runsPerSec = done / Math.max(0.001, elapsedMs / 1000);
    onProgress?.(done, total, cells, { runsPerSec, backendLabel });

    let best = cells[0];
    for (const c of cells) {
      if (c.summary.meanFitness > best.summary.meanFitness) best = c;
    }

    return {
      paramX: opts.paramX,
      labelX: defX.label,
      paramY: opts.paramY,
      labelY: defY.label,
      xValues,
      yValues,
      gridX: opts.gridX,
      gridY: opts.gridY,
      objective: opts.objective,
      seeds,
      ticks: opts.ticks,
      cells,
      best,
      elapsedMs,
      runsPerSec,
      backendLabel,
    };
  } finally {
    if (ownsRunner) runner.dispose();
  }
}

function clampParam(def: TunableParamDef, v: number): number {
  const clamped = Math.max(def.min, Math.min(def.max, v));
  return def.isInt ? Math.round(clamped) : Math.round(clamped * 1000) / 1000;
}

function candidateKey(params: SimParams, defs: TunableParamDef[]): string {
  return defs.map((d) => String(params[d.key])).join('|');
}

function normalizeCandidate(params: SimParams, defs: TunableParamDef[], out: Float32Array, offset: number): void {
  for (let j = 0; j < defs.length; j++) {
    const d = defs[j];
    const span = Math.max(1e-6, d.max - d.min);
    out[offset + j] = ((params[d.key] as number) - d.min) / span;
  }
}

export async function runEvolutionaryOptimizer(
  opts: {
    baseParams: SimParams;
    tunedKeys: TunableKey[];
    generations: number;
    popSizeM: number;
    seedsN: number;
    baseSeed: number;
    ticks: number;
    objective: FitnessObjectiveId;
    customWeights?: CustomWeights;
    strategy?: SearchStrategy;
    sim?: DeadGridSim;
    workers?: number;
    useGpuSurrogate?: boolean;
    fastGrid?: boolean;
    runner?: SimEvalRunner;
  },
  onProgress?: (
    done: number,
    total: number,
    history: OptimizerGenSample[],
    meta?: { runsPerSec: number; backendLabel: string },
  ) => void,
  shouldStop?: () => boolean,
): Promise<OptimizerResult> {
  const ownsRunner = !opts.runner;
  const runner = opts.runner ?? createWorkerPool(opts.sim ? 1 : (opts.workers ?? getDefaultWorkerCount()), opts.sim);
  const strategy: SearchStrategy = opts.strategy ?? 'surrogate-evo';
  const useSurrogate = strategy === 'surrogate-evo' && (opts.useGpuSurrogate ?? true);
  const surrogate = useSurrogate ? await createSurrogateScorer(true) : null;
  const gridSize: GridSize = opts.fastGrid ? 256 : 512;
  const backendLabel = formatRunnerLabel(runner, surrogate);

  const seeds = buildSeedList(opts.baseSeed, opts.seedsN);
  const defs = TUNABLE_PARAMS.filter((d) => opts.tunedKeys.includes(d.key));
  const dCount = Math.max(1, defs.length);
  const total = (1 + opts.generations * Math.max(0, opts.popSizeM - 1)) * seeds.length;
  let done = 0;
  const t0 = performance.now();

  const cache = new Map<string, SimStats>();
  const obsVecs: number[] = [];
  const obsFit: number[] = [];

  const evaluateBatchParallel = async (
    candidates: SimParams[],
    history: OptimizerGenSample[],
  ): Promise<EvalSummary[]> => {
    const jobs: SimEvalJob[] = [];
    const jobMap: { candIdx: number; seedIdx: number; cacheKey: string }[] = [];
    const perCandStats: ({ seed: number; fitness: number; stats: SimStats }[] )[] = candidates.map(() => []);

    for (let c = 0; c < candidates.length; c++) {
      const pKey = candidateKey(candidates[c], defs);
      for (let s = 0; s < seeds.length; s++) {
        const ck = `${pKey}#${seeds[s]}`;
        const hit = cache.get(ck);
        if (hit) {
          perCandStats[c].push({
            seed: seeds[s],
            fitness: computeFitness(hit, opts.objective, opts.customWeights),
            stats: hit,
          });
          done++;
        } else {
          jobMap.push({ candIdx: c, seedIdx: s, cacheKey: ck });
          jobs.push({ seed: seeds[s], params: candidates[c], ticks: opts.ticks });
        }
      }
    }

    if (jobs.length > 0) {
      const res = await runner.runBatch(
        jobs,
        (jobIdx, stats) => {
          const meta = jobMap[jobIdx];
          cache.set(meta.cacheKey, stats);
          done++;
          const sec = Math.max(0.001, (performance.now() - t0) / 1000);
          onProgress?.(done, total, history, { runsPerSec: done / sec, backendLabel });
        },
        shouldStop,
      );

      for (let j = 0; j < jobMap.length; j++) {
        const st = res[j];
        if (!st) continue;
        const meta = jobMap[j];
        perCandStats[meta.candIdx].push({
          seed: seeds[meta.seedIdx],
          fitness: computeFitness(st, opts.objective, opts.customWeights),
          stats: st,
        });
      }
    }

    return candidates.map((cand, idx) => summarizeSeedStats(cand, perCandStats[idx]));
  };

  const recordObservations = (summaries: EvalSummary[]) => {
    const tmp = new Float32Array(dCount);
    for (const sm of summaries) {
      if (sm.perSeed.length === 0) continue;
      normalizeCandidate(sm.params, defs, tmp, 0);
      for (let j = 0; j < dCount; j++) obsVecs.push(tmp[j]);
      obsFit.push(sm.meanFitness);
    }
  };

  const history: OptimizerGenSample[] = [];
  const allEvaluated: EvalSummary[] = [];

  try {
    const baseCandidate: SimParams = { ...opts.baseParams, gridSize };
    const [baseline] = await evaluateBatchParallel([baseCandidate], history);
    recordObservations([baseline]);
    allEvaluated.push(baseline);
    let elites: EvalSummary[] = [baseline];
    let adaptiveSigma = 0.35;

    for (let gen = 1; gen <= opts.generations; gen++) {
      if (shouldStop?.()) break;
      const sigma = strategy === 'adaptive-es' ? adaptiveSigma : 0.35 * Math.pow(0.85, gen - 1);
      const needed = Math.max(0, opts.popSizeM - 1);
      const nextCandidates: SimParams[] = [];

      if (needed > 0) {
        if (strategy === 'lhs-random') {
          // Stratified Latin Hypercube Sampling per generation
          const perms = defs.map(() => {
            const arr = Array.from({ length: needed }, (_, idx) => idx);
            for (let i = arr.length - 1; i > 0; i--) {
              const j = Math.floor(Math.random() * (i + 1));
              const tmp = arr[i];
              arr[i] = arr[j];
              arr[j] = tmp;
            }
            return arr;
          });
          for (let m = 0; m < needed; m++) {
            const cand: SimParams = { ...opts.baseParams, gridSize };
            for (let d = 0; d < defs.length; d++) {
              const def = defs[d];
              const stratum = (perms[d][m] + Math.random()) / needed;
              const raw = def.min + stratum * (def.max - def.min);
              (cand[def.key] as number) = clampParam(def, raw);
            }
            nextCandidates.push(cand);
          }
        } else if (surrogate && obsFit.length >= 2) {
          // Generate K mutated/crossover candidates and rank via WebGPU/CPU RBF+UCB surrogate
          const poolK = Math.max(256, needed * 4);
          const poolParams: SimParams[] = [];
          const poolVecs = new Float32Array(poolK * dCount);
          const seenKeys = new Set<string>([candidateKey(elites[0].params, defs)]);

          for (let k = 0; k < poolK; k++) {
            const parentA = elites[k % elites.length].params;
            const parentB = elites[(k + 1) % elites.length].params;
            const cand: SimParams = { ...opts.baseParams, gridSize };
            for (const def of defs) {
              const baseVal = Math.random() < 0.5 ? (parentA[def.key] as number) : (parentB[def.key] as number);
              const span = def.max - def.min;
              const delta = (Math.random() * 2 - 1) * span * sigma;
              (cand[def.key] as number) = clampParam(def, baseVal + delta);
            }
            poolParams.push(cand);
            normalizeCandidate(cand, defs, poolVecs, k * dCount);
          }

          const scores = await surrogate.scoreCandidates(
            poolVecs,
            new Float32Array(obsVecs),
            new Float32Array(obsFit),
            poolK,
            obsFit.length,
            dCount,
            0.35,
          );

          const order = Array.from({ length: poolK }, (_, idx) => idx).sort((a, b) => scores[b] - scores[a]);
          for (const idx of order) {
            if (nextCandidates.length >= needed) break;
            const cand = poolParams[idx];
            const key = candidateKey(cand, defs);
            if (!seenKeys.has(key)) {
              seenKeys.add(key);
              nextCandidates.push(cand);
            }
          }
          // Fill remaining if all top unique slots exhausted
          for (let i = 0; nextCandidates.length < needed && i < poolParams.length; i++) {
            nextCandidates.push(poolParams[i]);
          }
        } else {
          for (let m = 0; m < needed; m++) {
            const parentA = elites[m % elites.length].params;
            const parentB = elites[(m + 1) % elites.length].params;
            const cand: SimParams = { ...opts.baseParams, gridSize };
            for (const def of defs) {
              const baseVal = Math.random() < 0.5 ? (parentA[def.key] as number) : (parentB[def.key] as number);
              const span = def.max - def.min;
              const delta = (Math.random() * 2 - 1) * span * sigma;
              (cand[def.key] as number) = clampParam(def, baseVal + delta);
            }
            nextCandidates.push(cand);
          }
        }
      }

      const prevBestFit = elites[0].meanFitness;
      const evaluated = await evaluateBatchParallel(nextCandidates, history);
      recordObservations(evaluated);
      allEvaluated.push(...evaluated);

      if (strategy === 'adaptive-es' && evaluated.length > 0) {
        const improved = evaluated.filter((e) => e.meanFitness > prevBestFit).length;
        const successRate = improved / evaluated.length;
        adaptiveSigma = Math.max(0.04, Math.min(0.5, adaptiveSigma * (successRate > 0.2 ? 1.22 : 0.82)));
      }

      const pop: EvalSummary[] = [elites[0], ...evaluated];

      pop.sort((a, b) => b.meanFitness - a.meanFitness);
      elites = pop.slice(0, Math.max(2, Math.ceil(opts.popSizeM / 3)));
      const meanFitness = pop.reduce((acc, s) => acc + s.meanFitness, 0) / Math.max(1, pop.length);
      history.push({
        gen,
        bestFitness: elites[0].meanFitness,
        meanFitness,
        bestParams: { ...elites[0].params },
        bestSummary: elites[0],
      });
      const sec = Math.max(0.001, (performance.now() - t0) / 1000);
      onProgress?.(done, total, history, { runsPerSec: done / sec, backendLabel });
    }

    const elapsedMs = performance.now() - t0;
    const runsPerSec = done / Math.max(0.001, elapsedMs / 1000);
    const importance = computeFeatureImportance(allEvaluated, defs, baseline, elites[0]);

    return {
      objective: opts.objective,
      tunedKeys: opts.tunedKeys,
      seeds,
      ticks: opts.ticks,
      baseline,
      best: elites[0],
      history,
      allEvaluated,
      importance,
      elapsedMs,
      runsPerSec,
      backendLabel,
    };
  } finally {
    if (ownsRunner) runner.dispose();
    surrogate?.dispose();
  }
}

export function exportHeatmapCsv(res: HeatmapResult): string {
  const header = [
    res.paramX,
    res.paramY,
    'meanFitness',
    'meanHumans',
    'meanZombies',
    'meanChildren',
    'meanSettlements',
    'meanBases',
    'meanRepublics',
    'meanPdCoopPct',
    'meanInfra',
  ].join(',');
  const rows = res.cells.map((c) =>
    [
      c.xVal,
      c.yVal,
      c.summary.meanFitness.toFixed(2),
      c.summary.meanHumans.toFixed(1),
      c.summary.meanZombies.toFixed(1),
      c.summary.meanChildren.toFixed(1),
      c.summary.meanSettlements.toFixed(2),
      c.summary.meanBases.toFixed(1),
      c.summary.meanRepublics.toFixed(2),
      c.summary.meanPdCoopPct.toFixed(1),
      c.summary.meanInfra.toFixed(1),
    ].join(','),
  );
  return [header, ...rows].join('\n');
}

export function exportSweepCsv(res: SweepResult): string {
  const header = [
    res.paramKey,
    'meanFitness',
    'minFitness',
    'maxFitness',
    'meanHumans',
    'meanZombies',
    'meanSettlements',
    'meanRepublics',
    'meanPdCoopPct',
    'meanInfra',
  ].join(',');
  const rows = res.points.map((pt) =>
    [
      pt.value,
      pt.summary.meanFitness.toFixed(2),
      pt.summary.minFitness.toFixed(2),
      pt.summary.maxFitness.toFixed(2),
      pt.summary.meanHumans.toFixed(1),
      pt.summary.meanZombies.toFixed(1),
      pt.summary.meanSettlements.toFixed(2),
      pt.summary.meanRepublics.toFixed(2),
      pt.summary.meanPdCoopPct.toFixed(1),
      pt.summary.meanInfra.toFixed(1),
    ].join(','),
  );
  return [header, ...rows].join('\n');
}

export interface GridSweep2DPoint {
  xValue: number;
  yValue: number;
  summary: EvalSummary;
}

export interface GridSweep2DResult {
  paramKeyX: TunableKey;
  paramLabelX: string;
  paramKeyY: TunableKey;
  paramLabelY: string;
  objective: FitnessObjectiveId;
  seeds: number[];
  ticks: number;
  xValues: number[];
  yValues: number[];
  grid: GridSweep2DPoint[][]; // [yIdx][xIdx]
  best: GridSweep2DPoint;
}

export async function runGridSweep2D(
  opts: {
    baseParams: SimParams;
    paramKeyX: TunableKey;
    minX: number;
    maxX: number;
    stepsMX: number;
    paramKeyY: TunableKey;
    minY: number;
    maxY: number;
    stepsMY: number;
    seedsN: number;
    baseSeed: number;
    ticks: number;
    objective: FitnessObjectiveId;
    sim?: DeadGridSim;
  },
  onProgress?: (done: number, total: number, grid: GridSweep2DPoint[][]) => void,
  shouldStop?: () => boolean,
): Promise<GridSweep2DResult> {
  const sim = opts.sim ?? (await createSim(opts.baseSeed, opts.baseParams));
  const defX = TUNABLE_PARAMS.find((p) => p.key === opts.paramKeyX)!;
  const defY = TUNABLE_PARAMS.find((p) => p.key === opts.paramKeyY)!;
  const seeds = buildSeedList(opts.baseSeed, opts.seedsN);
  const total = opts.stepsMX * opts.stepsMY * seeds.length;
  let done = 0;

  const xValues: number[] = [];
  for (let xi = 0; xi < opts.stepsMX; xi++) {
    const t = opts.stepsMX <= 1 ? 0 : xi / (opts.stepsMX - 1);
    const raw = opts.minX + (opts.maxX - opts.minX) * t;
    xValues.push(defX.isInt ? Math.round(raw) : Math.round(raw * 1000) / 1000);
  }
  const yValues: number[] = [];
  for (let yi = 0; yi < opts.stepsMY; yi++) {
    const t = opts.stepsMY <= 1 ? 0 : yi / (opts.stepsMY - 1);
    const raw = opts.minY + (opts.maxY - opts.minY) * t;
    yValues.push(defY.isInt ? Math.round(raw) : Math.round(raw * 1000) / 1000);
  }

  const grid: GridSweep2DPoint[][] = [];
  let best: GridSweep2DPoint | null = null;

  for (let yi = 0; yi < yValues.length; yi++) {
    if (shouldStop?.()) break;
    const row: GridSweep2DPoint[] = [];
    grid.push(row);
    for (let xi = 0; xi < xValues.length; xi++) {
      if (shouldStop?.()) break;
      const xValue = xValues[xi];
      const yValue = yValues[yi];
      const summary = await evaluateCandidate(
        sim,
        opts.baseParams,
        { [opts.paramKeyX]: xValue, [opts.paramKeyY]: yValue } as Partial<SimParams>,
        seeds,
        opts.ticks,
        opts.objective,
        () => {
          done++;
          onProgress?.(done, total, grid);
        },
        shouldStop,
      );
      const pt: GridSweep2DPoint = { xValue, yValue, summary };
      row.push(pt);
      if (!best || pt.summary.meanFitness > best.summary.meanFitness) best = pt;
      onProgress?.(done, total, grid);
    }
  }

  return {
    paramKeyX: opts.paramKeyX,
    paramLabelX: defX.label,
    paramKeyY: opts.paramKeyY,
    paramLabelY: defY.label,
    objective: opts.objective,
    seeds,
    ticks: opts.ticks,
    xValues,
    yValues,
    grid,
    best: best ?? grid[0][0],
  };
}

export function exportGridSweep2DCsv(res: GridSweep2DResult): string {
  const header = [
    res.paramKeyX,
    res.paramKeyY,
    'meanFitness',
    'meanHumans',
    'meanZombies',
    'meanSettlements',
    'meanRepublics',
    'meanPdCoopPct',
    'meanInfra',
  ].join(',');
  const rows: string[] = [];
  for (const row of res.grid) {
    for (const pt of row) {
      rows.push(
        [
          pt.xValue,
          pt.yValue,
          pt.summary.meanFitness.toFixed(2),
          pt.summary.meanHumans.toFixed(1),
          pt.summary.meanZombies.toFixed(1),
          pt.summary.meanSettlements.toFixed(2),
          pt.summary.meanRepublics.toFixed(2),
          pt.summary.meanPdCoopPct.toFixed(1),
          pt.summary.meanInfra.toFixed(1),
        ].join(','),
      );
    }
  }
  return [header, ...rows].join('\n');
}

export function exportOptimizerJson(res: OptimizerResult): string {
  return JSON.stringify(res, null, 2);
}
