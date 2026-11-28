import { type GridSize, type SimParams } from '../sim/bridge';
import {
  exportGridSweep2DCsv,
  exportOptimizerJson,
  exportSweepCsv,
  FITNESS_OBJECTIVES,
  runEvolutionaryOptimizer,
  runGridSweep2D,
  runParameterSweep,
  TUNABLE_PARAMS,
  type FitnessObjectiveId,
  type GridSweep2DPoint,
  type GridSweep2DResult,
  type OptimizerGenSample,
  type OptimizerResult,
  type SweepPoint,
  type SweepResult,
  type TunableKey,
} from '../sim/optimizer';
import { saveScenario } from '../sim/scenarios';

type LabMode = 'sweep' | 'sweep2d' | 'ml';
type SweepMetric = 'fitness' | 'humans' | 'zombies' | 'settlements' | 'republics' | 'pdCoop' | 'infra';

const CORE_ML_KEYS = new Set<TunableKey>([
  'zombieSpeed',
  'cooperationBias',
  'banditry',
  'settlementGrowth',
  'waterFlowRate',
  'infectionChance',
]);

export interface OptimizerModalCallbacks {
  getCurrentParams: () => SimParams;
  getCurrentSeed: () => number;
  onApplyBest: (params: SimParams) => void;
}

export class OptimizerModal {
  private readonly backdrop: HTMLDivElement;
  private readonly chartCanvas: HTMLCanvasElement;
  private readonly progressBar: HTMLDivElement;
  private readonly statusEl: HTMLDivElement;
  private readonly summaryEl: HTMLDivElement;
  private readonly runBtn: HTMLButtonElement;
  private readonly applyBtn: HTMLButtonElement;
  private readonly saveBtn: HTMLButtonElement;
  private readonly exportBtn: HTMLButtonElement;

  private readonly sweepControls: HTMLDivElement;
  private readonly sweep2dControls: HTMLDivElement;
  private readonly mlControlsWrap: HTMLDivElement;
  private readonly metricSelect: HTMLSelectElement;

  private mode: LabMode = 'sweep';
  private metric: SweepMetric = 'fitness';
  private running = false;
  private stopRequested = false;
  private lastSweep: SweepResult | null = null;
  private lastSweep2D: GridSweep2DResult | null = null;
  private lastOpt: OptimizerResult | null = null;

  private seedsInput!: HTMLInputElement;
  private valuesInput!: HTMLInputElement;
  private ticksInput!: HTMLInputElement;
  private gensInput!: HTMLInputElement;
  private gridSelect!: HTMLSelectElement;
  private objSelect!: HTMLSelectElement;
  private sweepParamSelect!: HTMLSelectElement;
  private sweepMinInput!: HTMLInputElement;
  private sweepMaxInput!: HTMLInputElement;

  private s2dParamX!: HTMLSelectElement;
  private s2dMinX!: HTMLInputElement;
  private s2dMaxX!: HTMLInputElement;
  private s2dStepsX!: HTMLInputElement;
  private s2dParamY!: HTMLSelectElement;
  private s2dMinY!: HTMLInputElement;
  private s2dMaxY!: HTMLInputElement;
  private s2dStepsY!: HTMLInputElement;

  private mlCheckboxes = new Map<TunableKey, HTMLInputElement>();

  constructor(
    uiParent: HTMLElement,
    private readonly cb: OptimizerModalCallbacks,
  ) {
    this.injectStyles();

    this.backdrop = document.createElement('div');
    this.backdrop.className = 'dg-help';
    const card = document.createElement('div');
    card.className = 'dg-opt-card';
    this.backdrop.appendChild(card);

    const head = document.createElement('div');
    head.className = 'dg-help-head';
    head.innerHTML = `<strong>Scenario Builder &amp; ML Optimizer Lab</strong>`;
    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'dg-btn';
    closeBtn.textContent = '✕';
    closeBtn.addEventListener('click', () => {
      this.stopRequested = true;
      this.backdrop.classList.remove('open');
    });
    head.appendChild(closeBtn);
    card.appendChild(head);

    // Mode Tabs
    const tabRow = document.createElement('div');
    tabRow.className = 'dg-graph-tabs';
    const sweepTab = document.createElement('button');
    sweepTab.type = 'button';
    sweepTab.className = 'dg-chip active';
    sweepTab.textContent = '1D Sweep (N × M)';

    const sweep2dTab = document.createElement('button');
    sweep2dTab.type = 'button';
    sweep2dTab.className = 'dg-chip';
    sweep2dTab.textContent = '2D Grid Sweep (X × Y)';

    const mlTab = document.createElement('button');
    mlTab.type = 'button';
    mlTab.className = 'dg-chip';
    mlTab.textContent = 'ML Optimizer (22-Dim)';

    const setMode = (m: LabMode) => {
      this.mode = m;
      sweepTab.classList.toggle('active', m === 'sweep');
      sweep2dTab.classList.toggle('active', m === 'sweep2d');
      mlTab.classList.toggle('active', m === 'ml');
      this.sweepControls.style.display = m === 'sweep' ? 'grid' : 'none';
      this.sweep2dControls.style.display = m === 'sweep2d' ? 'grid' : 'none';
      this.mlControlsWrap.style.display = m === 'ml' ? 'flex' : 'none';
      this.metricSelect.style.display = m === 'sweep' ? 'inline-block' : 'none';
    };

    sweepTab.addEventListener('click', () => setMode('sweep'));
    sweep2dTab.addEventListener('click', () => setMode('sweep2d'));
    mlTab.addEventListener('click', () => setMode('ml'));
    tabRow.append(sweepTab, sweep2dTab, mlTab);
    card.appendChild(tabRow);

    // Common N, M, Ticks, Generations, Grid, Objective row
    const commonRow = document.createElement('div');
    commonRow.className = 'dg-opt-grid';
    this.seedsInput = this.makeNumField(commonRow, 'Seeds (1..200)', 4, 1, 200);
    this.valuesInput = this.makeNumField(commonRow, 'Values / Pop (2..100)', 8, 2, 100);
    this.ticksInput = this.makeNumField(commonRow, 'Ticks / Run (20..20k)', 200, 20, 20000);
    this.ticksInput.step = '50';
    this.gensInput = this.makeNumField(commonRow, 'Generations (1..100)', 6, 1, 100);

    const gridWrap = document.createElement('label');
    gridWrap.className = 'dg-opt-field';
    gridWrap.innerHTML = `<span>Grid Size</span>`;
    this.gridSelect = document.createElement('select');
    this.gridSelect.className = 'dg-select';
    for (const sz of [512, 768, 1024] as GridSize[]) {
      const opt = document.createElement('option');
      opt.value = String(sz);
      opt.textContent = `${sz}×${sz}`;
      this.gridSelect.appendChild(opt);
    }
    gridWrap.appendChild(this.gridSelect);
    commonRow.appendChild(gridWrap);

    const objWrap = document.createElement('label');
    objWrap.className = 'dg-opt-field';
    objWrap.innerHTML = `<span>Objective</span>`;
    this.objSelect = document.createElement('select');
    this.objSelect.className = 'dg-select';
    for (const o of FITNESS_OBJECTIVES) {
      const opt = document.createElement('option');
      opt.value = o.id;
      opt.textContent = o.label;
      opt.title = o.desc;
      this.objSelect.appendChild(opt);
    }
    objWrap.appendChild(this.objSelect);
    commonRow.appendChild(objWrap);
    card.appendChild(commonRow);

    // 1D Sweep Controls
    this.sweepControls = document.createElement('div');
    this.sweepControls.className = 'dg-opt-grid';
    const paramWrap = document.createElement('label');
    paramWrap.className = 'dg-opt-field';
    paramWrap.innerHTML = `<span>Sweep Parameter</span>`;
    this.sweepParamSelect = document.createElement('select');
    this.sweepParamSelect.className = 'dg-select';
    for (const p of TUNABLE_PARAMS) {
      const opt = document.createElement('option');
      opt.value = p.key;
      opt.textContent = p.label;
      this.sweepParamSelect.appendChild(opt);
    }
    this.sweepParamSelect.value = 'cooperationBias';
    paramWrap.appendChild(this.sweepParamSelect);
    this.sweepControls.appendChild(paramWrap);

    this.sweepMinInput = this.makeNumField(this.sweepControls, 'Min', 0, -1000, 200000);
    this.sweepMaxInput = this.makeNumField(this.sweepControls, 'Max', 1, -1000, 200000);
    const syncBounds = (sel: HTMLSelectElement, minEl: HTMLInputElement, maxEl: HTMLInputElement) => {
      const def = TUNABLE_PARAMS.find((p) => p.key === sel.value);
      if (!def) return;
      minEl.value = String(def.min);
      maxEl.value = String(def.max);
      minEl.step = String(def.step);
      maxEl.step = String(def.step);
    };
    this.sweepParamSelect.addEventListener('change', () =>
      syncBounds(this.sweepParamSelect, this.sweepMinInput, this.sweepMaxInput),
    );
    syncBounds(this.sweepParamSelect, this.sweepMinInput, this.sweepMaxInput);
    card.appendChild(this.sweepControls);

    // 2D Grid Sweep Controls
    this.sweep2dControls = document.createElement('div');
    this.sweep2dControls.className = 'dg-opt-grid';
    this.sweep2dControls.style.display = 'none';

    const makeParamSelect = (label: string, defaultKey: TunableKey) => {
      const wrap = document.createElement('label');
      wrap.className = 'dg-opt-field';
      wrap.innerHTML = `<span>${label}</span>`;
      const sel = document.createElement('select');
      sel.className = 'dg-select';
      for (const p of TUNABLE_PARAMS) {
        const opt = document.createElement('option');
        opt.value = p.key;
        opt.textContent = p.label;
        sel.appendChild(opt);
      }
      sel.value = defaultKey;
      wrap.appendChild(sel);
      this.sweep2dControls.appendChild(wrap);
      return sel;
    };

    this.s2dParamX = makeParamSelect('X-Axis Param', 'cooperationBias');
    this.s2dMinX = this.makeNumField(this.sweep2dControls, 'X Min', 0, -1000, 200000);
    this.s2dMaxX = this.makeNumField(this.sweep2dControls, 'X Max', 1, -1000, 200000);
    this.s2dStepsX = this.makeNumField(this.sweep2dControls, 'X Steps (2..25)', 5, 2, 25);

    this.s2dParamY = makeParamSelect('Y-Axis Param', 'banditry');
    this.s2dMinY = this.makeNumField(this.sweep2dControls, 'Y Min', 0, -1000, 200000);
    this.s2dMaxY = this.makeNumField(this.sweep2dControls, 'Y Max', 1, -1000, 200000);
    this.s2dStepsY = this.makeNumField(this.sweep2dControls, 'Y Steps (2..25)', 5, 2, 25);

    this.s2dParamX.addEventListener('change', () => syncBounds(this.s2dParamX, this.s2dMinX, this.s2dMaxX));
    this.s2dParamY.addEventListener('change', () => syncBounds(this.s2dParamY, this.s2dMinY, this.s2dMaxY));
    syncBounds(this.s2dParamX, this.s2dMinX, this.s2dMaxX);
    syncBounds(this.s2dParamY, this.s2dMinY, this.s2dMaxY);
    card.appendChild(this.sweep2dControls);

    // ML Parameter Checkboxes (All 22 Dimensions)
    this.mlControlsWrap = document.createElement('div');
    this.mlControlsWrap.className = 'dg-opt-ml-wrap';
    this.mlControlsWrap.style.display = 'none';

    const mlActions = document.createElement('div');
    mlActions.className = 'dg-graph-tabs';
    const selAllBtn = document.createElement('button');
    selAllBtn.type = 'button';
    selAllBtn.className = 'dg-chip';
    selAllBtn.textContent = 'Select All (22)';
    selAllBtn.addEventListener('click', () => {
      for (const cb of this.mlCheckboxes.values()) cb.checked = true;
    });
    const selCoreBtn = document.createElement('button');
    selCoreBtn.type = 'button';
    selCoreBtn.className = 'dg-chip';
    selCoreBtn.textContent = 'Core (6)';
    selCoreBtn.addEventListener('click', () => {
      for (const [k, cb] of this.mlCheckboxes) cb.checked = CORE_ML_KEYS.has(k);
    });
    const selNoneBtn = document.createElement('button');
    selNoneBtn.type = 'button';
    selNoneBtn.className = 'dg-chip';
    selNoneBtn.textContent = 'Clear';
    selNoneBtn.addEventListener('click', () => {
      for (const cb of this.mlCheckboxes.values()) cb.checked = false;
    });
    mlActions.append(selAllBtn, selCoreBtn, selNoneBtn);
    this.mlControlsWrap.appendChild(mlActions);

    const mlControls = document.createElement('div');
    mlControls.className = 'dg-opt-ml';
    for (const p of TUNABLE_PARAMS) {
      const lbl = document.createElement('label');
      lbl.className = 'dg-opt-chk';
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = CORE_ML_KEYS.has(p.key);
      lbl.append(cb, document.createTextNode(p.label));
      this.mlCheckboxes.set(p.key, cb);
      mlControls.appendChild(lbl);
    }
    this.mlControlsWrap.appendChild(mlControls);
    card.appendChild(this.mlControlsWrap);

    // Run / Metric / Progress
    const actRow = document.createElement('div');
    actRow.className = 'dg-opt-act';
    this.runBtn = document.createElement('button');
    this.runBtn.type = 'button';
    this.runBtn.className = 'dg-btn active';
    this.runBtn.textContent = '▶ Run Experiment';
    this.runBtn.addEventListener('click', () => {
      if (this.running) this.stopRequested = true;
      else void this.startExperiment();
    });

    this.metricSelect = document.createElement('select');
    this.metricSelect.className = 'dg-select';
    this.metricSelect.style.maxWidth = '160px';
    const metrics: [SweepMetric, string][] = [
      ['fitness', 'Y: Fitness Score'],
      ['humans', 'Y: Mean Humans'],
      ['zombies', 'Y: Mean Zombies'],
      ['settlements', 'Y: Societies'],
      ['republics', 'Y: Republics'],
      ['pdCoop', 'Y: PD Coop %'],
      ['infra', 'Y: Infrastructure'],
    ];
    for (const [m, lbl] of metrics) {
      const o = document.createElement('option');
      o.value = m;
      o.textContent = lbl;
      this.metricSelect.appendChild(o);
    }
    this.metricSelect.addEventListener('change', () => {
      this.metric = this.metricSelect.value as SweepMetric;
      if (this.lastSweep) this.drawSweepChart(this.lastSweep.points);
    });

    const progWrap = document.createElement('div');
    progWrap.className = 'dg-opt-prog-wrap';
    this.progressBar = document.createElement('div');
    this.progressBar.className = 'dg-opt-prog-bar';
    progWrap.appendChild(this.progressBar);

    actRow.append(this.runBtn, this.metricSelect, progWrap);
    card.appendChild(actRow);

    this.statusEl = document.createElement('div');
    this.statusEl.className = 'dg-graph-readout';
    this.statusEl.textContent = 'Configure up to 200 seeds × 100 values × 20,000 ticks across 22 dimensions.';
    card.appendChild(this.statusEl);

    // Chart Canvas
    this.chartCanvas = document.createElement('canvas');
    this.chartCanvas.width = 680;
    this.chartCanvas.height = 250;
    this.chartCanvas.className = 'dg-graph-canvas';
    card.appendChild(this.chartCanvas);

    this.summaryEl = document.createElement('div');
    this.summaryEl.className = 'dg-opt-summary';
    card.appendChild(this.summaryEl);

    // Bottom Actions
    const footRow = document.createElement('div');
    footRow.className = 'dg-graph-tabs';
    this.applyBtn = document.createElement('button');
    this.applyBtn.type = 'button';
    this.applyBtn.className = 'dg-btn active';
    this.applyBtn.textContent = 'Apply Best to World';
    this.applyBtn.disabled = true;
    this.applyBtn.addEventListener('click', () => {
      const best =
        this.mode === 'sweep'
          ? this.lastSweep?.best.summary.params
          : this.mode === 'sweep2d'
            ? this.lastSweep2D?.best.summary.params
            : this.lastOpt?.best.params;
      if (!best) return;
      this.cb.onApplyBest(best);
      this.backdrop.classList.remove('open');
    });

    this.saveBtn = document.createElement('button');
    this.saveBtn.type = 'button';
    this.saveBtn.className = 'dg-btn';
    this.saveBtn.textContent = 'Save Best Scenario';
    this.saveBtn.disabled = true;
    this.saveBtn.addEventListener('click', () => {
      const best =
        this.mode === 'sweep'
          ? this.lastSweep?.best.summary.params
          : this.mode === 'sweep2d'
            ? this.lastSweep2D?.best.summary.params
            : this.lastOpt?.best.params;
      if (!best) return;
      saveScenario(`Opt-${this.objSelect.value}`, this.cb.getCurrentSeed(), best);
      this.statusEl.textContent = `Saved best configuration to Scenarios list!`;
    });

    this.exportBtn = document.createElement('button');
    this.exportBtn.type = 'button';
    this.exportBtn.className = 'dg-btn';
    this.exportBtn.textContent = 'Export Data';
    this.exportBtn.disabled = true;
    this.exportBtn.addEventListener('click', () => {
      if (this.mode === 'sweep' && this.lastSweep) {
        this.downloadFile(exportSweepCsv(this.lastSweep), `dead-grid-sweep-${this.lastSweep.paramKey}.csv`, 'text/csv');
      } else if (this.mode === 'sweep2d' && this.lastSweep2D) {
        this.downloadFile(
          exportGridSweep2DCsv(this.lastSweep2D),
          `dead-grid-2d-${this.lastSweep2D.paramKeyX}-${this.lastSweep2D.paramKeyY}.csv`,
          'text/csv',
        );
      } else if (this.mode === 'ml' && this.lastOpt) {
        this.downloadFile(exportOptimizerJson(this.lastOpt), `dead-grid-ml-${this.lastOpt.objective}.json`, 'application/json');
      }
    });

    footRow.append(this.applyBtn, this.saveBtn, this.exportBtn);
    card.appendChild(footRow);

    uiParent.appendChild(this.backdrop);
  }

  open(): void {
    if (this.gridSelect) {
      this.gridSelect.value = String(this.cb.getCurrentParams().gridSize);
    }
    this.backdrop.classList.add('open');
  }

  private makeNumField(parent: HTMLElement, label: string, val: number, min: number, max: number): HTMLInputElement {
    const lbl = document.createElement('label');
    lbl.className = 'dg-opt-field';
    lbl.innerHTML = `<span>${label}</span>`;
    const inp = document.createElement('input');
    inp.type = 'number';
    inp.className = 'dg-input';
    inp.value = String(val);
    inp.min = String(min);
    inp.max = String(max);
    lbl.appendChild(inp);
    parent.appendChild(lbl);
    return inp;
  }

  private async startExperiment(): Promise<void> {
    this.running = true;
    this.stopRequested = false;
    this.runBtn.textContent = '■ Stop';
    this.applyBtn.disabled = true;
    this.saveBtn.disabled = true;
    this.exportBtn.disabled = true;
    this.progressBar.style.width = '0%';

    const seedsN = Math.max(1, Math.min(200, parseInt(this.seedsInput.value, 10) || 4));
    const stepsM = Math.max(2, Math.min(100, parseInt(this.valuesInput.value, 10) || 8));
    const ticks = Math.max(20, Math.min(20000, parseInt(this.ticksInput.value, 10) || 200));
    const gens = Math.max(1, Math.min(100, parseInt(this.gensInput.value, 10) || 6));
    const gridSize = (Number(this.gridSelect.value) || 512) as GridSize;
    const objective = this.objSelect.value as FitnessObjectiveId;
    const baseParams: SimParams = { ...this.cb.getCurrentParams(), gridSize };

    try {
      if (this.mode === 'sweep') {
        const paramKey = this.sweepParamSelect.value as TunableKey;
        const min = parseFloat(this.sweepMinInput.value);
        const max = parseFloat(this.sweepMaxInput.value);
        const res = await runParameterSweep(
          {
            baseParams,
            paramKey,
            min: Number.isFinite(min) ? min : 0,
            max: Number.isFinite(max) ? max : 1,
            stepsM,
            seedsN,
            baseSeed: this.cb.getCurrentSeed(),
            ticks,
            objective,
          },
          (done, total, points) => {
            this.progressBar.style.width = `${Math.round((done / Math.max(1, total)) * 100)}%`;
            this.statusEl.textContent = `1D Sweep: ${done}/${total} seed runs (${ticks} ticks each)...`;
            if (points.length >= 2) this.drawSweepChart(points);
          },
          () => this.stopRequested,
        );
        this.lastSweep = res;
        this.drawSweepChart(res.points);
        this.summaryEl.innerHTML = `Best <b>${res.paramLabel} = ${res.best.value}</b> · Mean Fitness: <b>${Math.round(res.best.summary.meanFitness)}</b> · Humans: <b>${Math.round(res.best.summary.meanHumans)}</b> · Republics: <b>${res.best.summary.meanRepublics.toFixed(1)}</b>`;
        this.statusEl.textContent = `Completed ${res.points.length} values × ${res.seeds.length} seeds × ${ticks} ticks.`;
      } else if (this.mode === 'sweep2d') {
        const paramKeyX = this.s2dParamX.value as TunableKey;
        const paramKeyY = this.s2dParamY.value as TunableKey;
        const minX = parseFloat(this.s2dMinX.value);
        const maxX = parseFloat(this.s2dMaxX.value);
        const stepsMX = Math.max(2, Math.min(25, parseInt(this.s2dStepsX.value, 10) || 5));
        const minY = parseFloat(this.s2dMinY.value);
        const maxY = parseFloat(this.s2dMaxY.value);
        const stepsMY = Math.max(2, Math.min(25, parseInt(this.s2dStepsY.value, 10) || 5));
        const res = await runGridSweep2D(
          {
            baseParams,
            paramKeyX,
            minX: Number.isFinite(minX) ? minX : 0,
            maxX: Number.isFinite(maxX) ? maxX : 1,
            stepsMX,
            paramKeyY,
            minY: Number.isFinite(minY) ? minY : 0,
            maxY: Number.isFinite(maxY) ? maxY : 1,
            stepsMY,
            seedsN,
            baseSeed: this.cb.getCurrentSeed(),
            ticks,
            objective,
          },
          (done, total, grid) => {
            this.progressBar.style.width = `${Math.round((done / Math.max(1, total)) * 100)}%`;
            this.statusEl.textContent = `2D Grid: ${done}/${total} seed runs...`;
            if (grid.length > 0 && grid[0].length > 0) this.draw2DHeatmap(grid, stepsMX, stepsMY);
          },
          () => this.stopRequested,
        );
        this.lastSweep2D = res;
        this.draw2DHeatmap(res.grid, res.xValues.length, res.yValues.length, res.paramLabelX, res.paramLabelY);
        this.summaryEl.innerHTML = `Best <b>${res.paramLabelX} = ${res.best.xValue}</b>, <b>${res.paramLabelY} = ${res.best.yValue}</b> · Mean Fitness: <b>${Math.round(res.best.summary.meanFitness)}</b> · Humans: <b>${Math.round(res.best.summary.meanHumans)}</b>`;
        this.statusEl.textContent = `Completed ${res.xValues.length}×${res.yValues.length} grid × ${res.seeds.length} seeds × ${ticks} ticks.`;
      } else {
        const tunedKeys: TunableKey[] = [];
        for (const [k, cb] of this.mlCheckboxes) if (cb.checked) tunedKeys.push(k);
        if (tunedKeys.length === 0) tunedKeys.push('cooperationBias', 'zombieSpeed');

        const res = await runEvolutionaryOptimizer(
          {
            baseParams,
            tunedKeys,
            generations: gens,
            popSizeM: stepsM,
            seedsN,
            baseSeed: this.cb.getCurrentSeed(),
            ticks,
            objective,
          },
          (done, total, hist) => {
            this.progressBar.style.width = `${Math.round((done / Math.max(1, total)) * 100)}%`;
            this.statusEl.textContent = `ML (${tunedKeys.length}D): ${done}/${total} seed runs...`;
            if (hist.length >= 1) this.drawMlChart(hist);
          },
          () => this.stopRequested,
        );
        this.lastOpt = res;
        this.drawMlChart(res.history);
        const diffs = res.tunedKeys
          .map((k) => `${k}: ${res.baseline.params[k]} → <b>${res.best.params[k]}</b>`)
          .join(' · ');
        this.summaryEl.innerHTML = `Baseline Fit: <b>${Math.round(res.baseline.meanFitness)}</b> → Best Fit: <b>${Math.round(res.best.meanFitness)}</b><br>${diffs}`;
        this.statusEl.textContent = `Evolution complete (${res.history.length} gens × ${res.seeds.length} seeds × ${tunedKeys.length} dims).`;
      }

      this.applyBtn.disabled = false;
      this.saveBtn.disabled = false;
      this.exportBtn.disabled = false;
    } finally {
      this.running = false;
      this.runBtn.textContent = '▶ Run Experiment';
    }
  }

  private pickMetric(pt: SweepPoint): { mean: number; min: number; max: number } {
    const s = pt.summary;
    if (this.metric === 'humans') return { mean: s.meanHumans, min: s.meanHumans, max: s.meanHumans };
    if (this.metric === 'zombies') return { mean: s.meanZombies, min: s.meanZombies, max: s.meanZombies };
    if (this.metric === 'settlements') return { mean: s.meanSettlements, min: s.meanSettlements, max: s.meanSettlements };
    if (this.metric === 'republics') return { mean: s.meanRepublics, min: s.meanRepublics, max: s.meanRepublics };
    if (this.metric === 'pdCoop') return { mean: s.meanPdCoopPct, min: s.meanPdCoopPct, max: s.meanPdCoopPct };
    if (this.metric === 'infra') return { mean: s.meanInfra, min: s.meanInfra, max: s.meanInfra };
    return { mean: s.meanFitness, min: s.minFitness, max: s.maxFitness };
  }

  private drawSweepChart(points: SweepPoint[]): void {
    const ctx = this.chartCanvas.getContext('2d');
    if (!ctx || points.length < 2) return;
    const w = this.chartCanvas.width;
    const h = this.chartCanvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#0d1117';
    ctx.fillRect(0, 0, w, h);

    const vals = points.map((p) => this.pickMetric(p));
    let maxY = 10;
    for (const v of vals) if (v.max > maxY) maxY = v.max;

    const padL = 52;
    const padR = 16;
    const padT = 16;
    const padB = 26;
    const pw = w - padL - padR;
    const ph = h - padT - padB;

    ctx.strokeStyle = '#21262d';
    ctx.fillStyle = '#8b949e';
    ctx.font = '11px ui-sans-serif, system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (let i = 0; i <= 4; i++) {
      const y = padT + (ph * i) / 4;
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(w - padR, y);
      ctx.stroke();
      ctx.fillText(Math.round(maxY * (1 - i / 4)).toLocaleString(), padL - 6, y);
    }

    if (this.metric === 'fitness') {
      ctx.fillStyle = 'rgba(88, 166, 255, 0.16)';
      ctx.beginPath();
      for (let i = 0; i < points.length; i++) {
        const x = padL + (i / (points.length - 1)) * pw;
        const y = padT + ph - (vals[i].max / maxY) * ph;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      for (let i = points.length - 1; i >= 0; i--) {
        const x = padL + (i / (points.length - 1)) * pw;
        const y = padT + ph - (vals[i].min / maxY) * ph;
        ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
    }

    ctx.strokeStyle = '#58a6ff';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.textAlign = 'center';
    const labelStride = Math.max(1, Math.ceil(points.length / 10));
    for (let i = 0; i < points.length; i++) {
      const x = padL + (i / (points.length - 1)) * pw;
      const y = padT + ph - (vals[i].mean / maxY) * ph;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
      if (i % labelStride === 0 || i === points.length - 1) {
        ctx.fillStyle = '#8b949e';
        ctx.fillText(String(points[i].value), x, h - 10);
      }
    }
    ctx.stroke();

    for (let i = 0; i < points.length; i++) {
      const x = padL + (i / (points.length - 1)) * pw;
      const y = padT + ph - (vals[i].mean / maxY) * ph;
      ctx.fillStyle = '#ffd33d';
      ctx.beginPath();
      ctx.arc(x, y, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private draw2DHeatmap(
    grid: GridSweep2DPoint[][],
    cols: number,
    rows: number,
    xLabel = 'X',
    yLabel = 'Y',
  ): void {
    const ctx = this.chartCanvas.getContext('2d');
    if (!ctx) return;
    const w = this.chartCanvas.width;
    const h = this.chartCanvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#0d1117';
    ctx.fillRect(0, 0, w, h);

    let minF = Infinity;
    let maxF = -Infinity;
    for (const r of grid) {
      for (const c of r) {
        if (c.summary.meanFitness < minF) minF = c.summary.meanFitness;
        if (c.summary.meanFitness > maxF) maxF = c.summary.meanFitness;
      }
    }
    const span = Math.max(1, maxF - minF);

    const padL = 62;
    const padR = 24;
    const padT = 18;
    const padB = 34;
    const cw = (w - padL - padR) / Math.max(1, cols);
    const ch = (h - padT - padB) / Math.max(1, rows);

    for (let yi = 0; yi < grid.length; yi++) {
      for (let xi = 0; xi < grid[yi].length; xi++) {
        const pt = grid[yi][xi];
        const t = (pt.summary.meanFitness - minF) / span;
        const r = Math.round(30 + t * 215);
        const g = Math.round(50 + Math.sin(t * Math.PI) * 140 + t * 50);
        const b = Math.round(180 * (1 - t) + 40);
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        const px = padL + xi * cw;
        const py = padT + (rows - 1 - yi) * ch;
        ctx.fillRect(px, py, cw - 1, ch - 1);
      }
    }

    ctx.fillStyle = '#8b949e';
    ctx.font = '11px ui-sans-serif, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(xLabel, padL + (w - padL - padR) / 2, h - 10);
    ctx.save();
    ctx.translate(14, padT + (h - padT - padB) / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText(yLabel, 0, 0);
    ctx.restore();
  }

  private drawMlChart(history: OptimizerGenSample[]): void {
    const ctx = this.chartCanvas.getContext('2d');
    if (!ctx || history.length < 1) return;
    const w = this.chartCanvas.width;
    const h = this.chartCanvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#0d1117';
    ctx.fillRect(0, 0, w, h);

    let maxY = 10;
    for (const g of history) if (g.bestFitness > maxY) maxY = g.bestFitness;

    const padL = 52;
    const padR = 16;
    const padT = 16;
    const padB = 26;
    const pw = w - padL - padR;
    const ph = h - padT - padB;

    const drawLine = (col: string, pick: (g: OptimizerGenSample) => number) => {
      ctx.strokeStyle = col;
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < history.length; i++) {
        const x = history.length === 1 ? padL + pw / 2 : padL + (i / (history.length - 1)) * pw;
        const y = padT + ph - (pick(history[i]) / maxY) * ph;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    };

    drawLine('#57ab5a', (g) => g.bestFitness);
    drawLine('#539bf5', (g) => g.meanFitness);
  }

  private downloadFile(text: string, filename: string, mime: string): void {
    const blob = new Blob([text], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  private injectStyles(): void {
    if (document.getElementById('dg-opt-styles')) return;
    const st = document.createElement('style');
    st.id = 'dg-opt-styles';
    st.textContent = `
      .dg-opt-card {
        width: 100%; max-width: 780px; max-height: 92vh; overflow-y: auto;
        background: rgba(18, 24, 34, 0.96); border: 1px solid rgba(99, 125, 161, 0.3); border-radius: 12px;
        padding: 16px; color: #e6edf3; display: flex; flex-direction: column; gap: 10px;
        backdrop-filter: blur(14px); box-shadow: 0 18px 44px rgba(0, 0, 0, 0.6);
      }
      .dg-opt-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(120px, 1fr)); gap: 8px; }
      .dg-opt-field { display: flex; flex-direction: column; gap: 3px; font-size: 11px; color: #8b949e; }
      .dg-opt-ml-wrap { display: flex; flex-direction: column; gap: 6px; }
      .dg-opt-ml { display: flex; flex-wrap: wrap; gap: 8px; padding: 10px; background: rgba(11, 15, 22, 0.9); border-radius: 8px; border: 1px solid rgba(99, 125, 161, 0.25); max-height: 140px; overflow-y: auto; }
      .dg-opt-chk { display: flex; align-items: center; gap: 4px; font-size: 11px; color: #c9d1d9; cursor: pointer; }
      .dg-opt-act { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
      .dg-opt-prog-wrap { flex: 1; min-width: 120px; height: 10px; background: #0d1117; border-radius: 5px; overflow: hidden; border: 1px solid rgba(99, 125, 161, 0.25); }
      .dg-opt-prog-bar { height: 100%; width: 0%; background: linear-gradient(90deg, #1f6feb, #58a6ff); transition: width 0.1s; }
      .dg-opt-summary { font-size: 12px; color: #c9d1d9; background: rgba(11, 15, 22, 0.9); padding: 10px; border-radius: 8px; border: 1px solid rgba(99, 125, 161, 0.25); }
    `;
    document.head.appendChild(st);
  }
}
