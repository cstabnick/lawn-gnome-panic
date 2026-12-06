import { describe, expect, it } from 'vitest';
import { createSim, DEFAULT_PARAMS } from './bridge';
import { createSurrogateScorer } from './gpuSurrogate';
import {
  computeFeatureImportance,
  computeFitness,
  computeParetoFront,
  DEFAULT_CUSTOM_WEIGHTS,
  exportGridSweep2DCsv,
  exportHeatmapCsv,
  exportOptimizerJson,
  exportSweepCsv,
  run2DHeatmap,
  runEvolutionaryOptimizer,
  runGridSweep2D,
  runParameterSweep,
  TUNABLE_PARAMS,
  type EvalSummary,
} from './optimizer';
import type { SimEvalJob, SimEvalRunner } from './workerPool';

describe('Dead Grid Scenario Sweep & ML Optimizer', () => {
  it('runs an N x M parameter sweep across multiple seeds and exports CSV', async () => {
    const sim = await createSim(101, DEFAULT_PARAMS);
    const res = await runParameterSweep({
      baseParams: {
        ...DEFAULT_PARAMS,
        initialHumans: 600,
        initialZombies: 600,
        initialAnimals: 200,
      },
      paramKey: 'cooperationBias',
      min: 0.1,
      max: 0.9,
      stepsM: 3,
      seedsN: 2,
      baseSeed: 101,
      ticks: 40,
      objective: 'balanced',
      sim,
    });

    expect(res.points.length).toBe(3);
    expect(res.seeds.length).toBe(2);
    expect(res.best.summary.meanFitness).toBeGreaterThan(0);

    const csv = exportSweepCsv(res);
    expect(csv).toContain('cooperationBias,meanFitness');
    expect(csv.split('\n').length).toBe(4);
  });

  it('runs an evolutionary ML optimizer and improves/maintains best fitness across generations', async () => {
    const sim = await createSim(202, DEFAULT_PARAMS);
    const res = await runEvolutionaryOptimizer({
      baseParams: {
        ...DEFAULT_PARAMS,
        initialHumans: 600,
        initialZombies: 600,
        initialAnimals: 200,
      },
      tunedKeys: ['cooperationBias', 'zombieSpeed'],
      generations: 2,
      popSizeM: 4,
      seedsN: 2,
      baseSeed: 202,
      ticks: 40,
      objective: 'thriving',
      sim,
    });

    expect(res.history.length).toBe(2);
    expect(res.best.meanFitness).toBeGreaterThanOrEqual(res.baseline.meanFitness);
    expect(res.history[1].bestFitness).toBeGreaterThanOrEqual(res.history[0].bestFitness);

    const json = exportOptimizerJson(res);
    expect(JSON.parse(json).objective).toBe('thriving');
    expect(TUNABLE_PARAMS.length).toBeGreaterThanOrEqual(20);
    expect(res.elapsedMs).toBeGreaterThanOrEqual(0);
    expect(res.runsPerSec).toBeGreaterThan(0);
    expect(res.backendLabel).toContain('1 Thread');
  });

  it('runs a 2D parameter grid sweep and exports 2D CSV', async () => {
    const sim = await createSim(303, DEFAULT_PARAMS);
    const res = await runGridSweep2D({
      baseParams: {
        ...DEFAULT_PARAMS,
        initialHumans: 500,
        initialZombies: 500,
        initialAnimals: 200,
      },
      paramKeyX: 'cooperationBias',
      minX: 0.2,
      maxX: 0.8,
      stepsMX: 2,
      paramKeyY: 'banditry',
      minY: 0.1,
      maxY: 0.5,
      stepsMY: 2,
      seedsN: 1,
      baseSeed: 303,
      ticks: 40,
      objective: 'balanced',
      sim,
    });

    expect(res.grid.length).toBe(2);
    expect(res.grid[0].length).toBe(2);
    expect(res.best.summary.meanFitness).toBeGreaterThan(0);

    const csv = exportGridSweep2DCsv(res);
    expect(csv).toContain('cooperationBias,banditry,meanFitness');
    expect(csv.split('\n').length).toBe(5);
  });

  it('scores candidates with RBF+UCB surrogate and ranks high-fitness regions higher', async () => {
    const scorer = await createSurrogateScorer(false);
    expect(scorer.backend).toBe('cpu');
    // 2 observed points in 2D: (0.1, 0.1) -> 100, (0.9, 0.9) -> 2000
    const obsX = new Float32Array([0.1, 0.1, 0.9, 0.9]);
    const obsY = new Float32Array([100, 2000]);
    // Candidates: near low (0.12, 0.12) vs near high (0.88, 0.88)
    const candidates = new Float32Array([0.12, 0.12, 0.88, 0.88]);
    const scores = await scorer.scoreCandidates(candidates, obsX, obsY, 2, 2, 2, 0.35);
    expect(scores.length).toBe(2);
    expect(scores[1]).toBeGreaterThan(scores[0]);
    scorer.dispose();
  });

  it('supports parallel runner batch execution and 256x256 fast proxy grids', async () => {
    const sim = await createSim(303, DEFAULT_PARAMS);
    let batchCalls = 0;
    const mockParallelRunner: SimEvalRunner = {
      workers: 4,
      mode: 'workers',
      async runBatch(jobs: SimEvalJob[], onJobDone) {
        batchCalls++;
        const out = [];
        for (let i = 0; i < jobs.length; i++) {
          sim.reset(jobs[i].seed, jobs[i].params);
          expect(sim.gridW).toBe(256);
          expect(sim.gridH).toBe(256);
          sim.step(jobs[i].ticks);
          const st = sim.readStats();
          out.push(st);
          onJobDone?.(i, st);
        }
        return out;
      },
      dispose() {},
    };

    const sweep = await runParameterSweep({
      baseParams: { ...DEFAULT_PARAMS, initialHumans: 300, initialZombies: 300, initialAnimals: 100 },
      paramKey: 'cooperationBias',
      min: 0.2,
      max: 0.8,
      stepsM: 3,
      seedsN: 2,
      baseSeed: 303,
      ticks: 25,
      objective: 'balanced',
      fastGrid: true,
      runner: mockParallelRunner,
    });
    expect(batchCalls).toBe(1);
    expect(sweep.backendLabel).toBe('4 Workers');
    expect(sweep.points.length).toBe(3);

    batchCalls = 0;
    const opt = await runEvolutionaryOptimizer({
      baseParams: { ...DEFAULT_PARAMS, initialHumans: 300, initialZombies: 300, initialAnimals: 100 },
      tunedKeys: ['cooperationBias', 'zombieSpeed'],
      generations: 2,
      popSizeM: 4,
      seedsN: 2,
      baseSeed: 303,
      ticks: 25,
      objective: 'balanced',
      fastGrid: true,
      useGpuSurrogate: true,
      runner: mockParallelRunner,
    });
    expect(batchCalls).toBe(3); // baseline + 2 generations
    expect(opt.backendLabel).toContain('4 Workers');
    expect(opt.history.length).toBe(2);
    expect(opt.allEvaluated.length).toBeGreaterThan(2);
    expect(opt.importance.length).toBe(2);
  });

  it('runs 2D phase-space heatmaps and exports CSV', async () => {
    const sim = await createSim(404, DEFAULT_PARAMS);
    const hm = await run2DHeatmap({
      baseParams: { ...DEFAULT_PARAMS, initialHumans: 300, initialZombies: 300, initialAnimals: 100 },
      paramX: 'cooperationBias',
      minX: 0.2,
      maxX: 0.8,
      gridX: 3,
      paramY: 'zombieSpeed',
      minY: 0.2,
      maxY: 0.6,
      gridY: 3,
      seedsN: 2,
      baseSeed: 404,
      ticks: 20,
      objective: 'balanced',
      fastGrid: true,
      sim,
    });

    expect(hm.cells.length).toBe(9);
    expect(hm.best.summary.meanFitness).toBeGreaterThan(0);
    const csv = exportHeatmapCsv(hm);
    expect(csv).toContain('cooperationBias,zombieSpeed,meanFitness');
    expect(csv.split('\n').length).toBe(10);
  });

  it('computes custom weighted fitness, feature importance, and Pareto frontier', async () => {
    const sim = await createSim(505, {
      ...DEFAULT_PARAMS,
      initialHumans: 400,
      initialZombies: 400,
      initialAnimals: 100,
    });
    sim.step(30);
    const stats = sim.readStats();
    const fitA = computeFitness(stats, 'custom', { ...DEFAULT_CUSTOM_WEIGHTS, humans: 2.0, zombies: 0 });
    const fitB = computeFitness(stats, 'custom', { ...DEFAULT_CUSTOM_WEIGHTS, humans: 0, zombies: 0 });
    expect(fitA).toBeGreaterThan(fitB);

    const makeSample = (coop: number, fit: number, hum: number, zom: number): EvalSummary => ({
      params: { ...DEFAULT_PARAMS, cooperationBias: coop },
      meanFitness: fit,
      minFitness: fit,
      maxFitness: fit,
      meanHumans: hum,
      meanZombies: zom,
      meanSettlements: 1,
      meanRepublics: 0,
      meanPdCoopPct: 50,
      meanInfra: 1,
      meanChildren: 2,
      meanBases: 3,
      meanBirths: 2,
      meanCombat: 10,
      perSeed: [],
    });

    const samples = [
      makeSample(0.1, 100, 100, 500), // non-dominated (high zom)
      makeSample(0.5, 500, 200, 200), // dominated by (0.9, 900, 400, 300)
      makeSample(0.9, 900, 400, 300), // non-dominated (high hum)
    ];
    const defs = TUNABLE_PARAMS.filter((p) => p.key === 'cooperationBias');
    const imp = computeFeatureImportance(samples, defs, samples[0], samples[2]);
    expect(imp[0].correlation).toBeGreaterThan(0.95);

    const front = computeParetoFront(samples, (s) => s.meanHumans, (s) => s.meanZombies);
    expect(front).toEqual([0, 2]);
  });

  it('supports adaptive-es and lhs-random search strategies', async () => {
    const sim = await createSim(606, DEFAULT_PARAMS);
    for (const strategy of ['adaptive-es', 'lhs-random'] as const) {
      const res = await runEvolutionaryOptimizer({
        baseParams: { ...DEFAULT_PARAMS, initialHumans: 300, initialZombies: 300, initialAnimals: 100 },
        tunedKeys: ['cooperationBias', 'zombieSpeed'],
        generations: 2,
        popSizeM: 3,
        seedsN: 1,
        baseSeed: 606,
        ticks: 20,
        objective: 'balanced',
        strategy,
        fastGrid: true,
        sim,
      });
      expect(res.history.length).toBe(2);
      expect(res.best.meanFitness).toBeGreaterThanOrEqual(res.baseline.meanFitness);
    }
  });

  it('supports seedsN > 12 and generations > 12 without capping and reports accurate progress total', async () => {
    const sim = await createSim(707, DEFAULT_PARAMS);
    let lastDone = 0;
    let lastTotal = 0;
    const res = await runEvolutionaryOptimizer(
      {
        baseParams: { ...DEFAULT_PARAMS, initialHumans: 120, initialZombies: 80, initialAnimals: 20 },
        tunedKeys: ['cooperationBias'],
        generations: 14,
        popSizeM: 3,
        seedsN: 15,
        baseSeed: 707,
        ticks: 2,
        objective: 'balanced',
        strategy: 'lhs-random',
        fastGrid: true,
        sim,
      },
      (done, total) => {
        lastDone = done;
        lastTotal = total;
      },
    );
    expect(res.seeds.length).toBe(15);
    expect(res.history.length).toBe(14);
    expect(lastTotal).toBe((1 + 14 * (3 - 1)) * 15);
    expect(lastDone).toBe(lastTotal);
  }, 60000); // was 15000: this test runs ~10 s alone and exceeded 15 s when the suite runs in parallel
});
