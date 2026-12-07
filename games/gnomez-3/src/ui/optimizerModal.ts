import { type SimParams } from '../sim/bridge';
import {
  computeParetoFront,
  DEFAULT_CUSTOM_WEIGHTS,
  exportHeatmapCsv,
  exportOptimizerJson,
  exportSweepCsv,
  FITNESS_OBJECTIVES,
  run2DHeatmap,
  runEvolutionaryOptimizer,
  runParameterSweep,
  TUNABLE_PARAMS,
  type CustomWeights,
  type EvalSummary,
  type FeatureImportance,
  type FitnessObjectiveId,
  type HeatmapCell,
  type HeatmapResult,
  type OptimizerGenSample,
  type OptimizerResult,
  type SearchStrategy,
  type SweepPoint,
  type SweepResult,
  type TunableKey,
} from '../sim/optimizer';
import { saveScenario } from '../sim/scenarios';
import { getDefaultWorkerCount } from '../sim/workerPool';

type LabMode = 'sweep' | 'heatmap' | 'ml';
type MlChartView = 'convergence' | 'pareto' | 'importance';
type ParetoPairId = 'hum-zom' | 'pd-combat' | 'kids-bases';
type SweepMetric =
  | 'fitness'
  | 'humans'
  | 'zombies'
  | 'children'
  | 'settlements'
  | 'bases'
  | 'republics'
  | 'pdCoop'
  | 'infra';

interface SessionRunEntry {
  id: number;
  label: string;
  mode: LabMode;
  sweep?: SweepResult;
  heatmap?: HeatmapResult;
  ml?: OptimizerResult;
}

export interface OptimizerModalCallbacks {
  getCurrentParams: () => SimParams;
  getCurrentSeed: () => number;
  onApplyBest: (params: SimParams) => void;
}

function plasmaColor(t: number): string {
  const c = Math.max(0, Math.min(1, t));
  // 5-stop Viridis/Plasma-inspired ramp: deep purple -> magenta -> orange -> gold -> bright yellow
  const stops: [number, number, number][] = [
    [13, 8, 135],
    [126, 3, 168],
    [204, 71, 120],
    [248, 149, 64],
    [240, 249, 33],
  ];
  const scaled = c * (stops.length - 1);
  const idx = Math.min(stops.length - 2, Math.floor(scaled));
  const f = scaled - idx;
  const r = Math.round(stops[idx][0] + (stops[idx + 1][0] - stops[idx][0]) * f);
  const g = Math.round(stops[idx][1] + (stops[idx + 1][1] - stops[idx][1]) * f);
  const b = Math.round(stops[idx][2] + (stops[idx + 1][2] - stops[idx][2]) * f);
  return `rgb(${r}, ${g}, ${b})`;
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
  private readonly heatmapControls: HTMLDivElement;
  private readonly mlControlsWrap: HTMLDivElement;
  private readonly mlViewsRow: HTMLDivElement;
  private readonly customWeightsWrap: HTMLDivElement;
  private readonly metricSelect: HTMLSelectElement;
  private readonly paretoPairSelect: HTMLSelectElement;
  private readonly historyBar: HTMLDivElement;

  private mode: LabMode = 'sweep';
  private mlView: MlChartView = 'convergence';
  private paretoPair: ParetoPairId = 'hum-zom';
  private metric: SweepMetric = 'fitness';
  private running = false;
  private stopRequested = false;

  private lastSweep: SweepResult | null = null;
  private lastHeatmap: HeatmapResult | null = null;
  private lastOpt: OptimizerResult | null = null;
  private selectedParams: SimParams | null = null;

  private customWeights: CustomWeights = { ...DEFAULT_CUSTOM_WEIGHTS };
  private sessionRuns: SessionRunEntry[] = [];
  private nextRunId = 1;

  private modeTabs = new Map<LabMode, HTMLButtonElement>();
  private mlViewBtns = new Map<MlChartView, HTMLButtonElement>();

  private seedsInput!: HTMLInputElement;
  private valuesInput!: HTMLInputElement;
  private ticksInput!: HTMLInputElement;
  private gensInput!: HTMLInputElement;
  private objSelect!: HTMLSelectElement;
  private sweepParamSelect!: HTMLSelectElement;
  private sweepMinInput!: HTMLInputElement;
  private sweepMaxInput!: HTMLInputElement;
  private hmParamXSelect!: HTMLSelectElement;
  private hmParamYSelect!: HTMLSelectElement;
  private hmGridInput!: HTMLInputElement;
  private mlStrategySelect!: HTMLSelectElement;
  private threadsSelect!: HTMLSelectElement;
  private gpuSurrogateCheck!: HTMLInputElement;
  private fastGridCheck!: HTMLInputElement;
  private mlCheckboxes = new Map<TunableKey, HTMLInputElement>();

  // Hitboxes for interactive Pareto / Heatmap clicks & hovers
  private hmBounds: { padL: number; padT: number; cw: number; ch: number; gx: number; gy: number } | null = null;
  private paretoDots: { x: number; y: number; summary: EvalSummary; isFront: boolean }[] = [];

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
    const modes: [LabMode, string][] = [
      ['sweep', '1D Sweep (N × M)'],
      ['heatmap', '2D Heatmap'],
      ['ml', 'ML Optimizer'],
    ];
    for (const [m, label] of modes) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'dg-chip' + (m === this.mode ? ' active' : '');
      btn.textContent = label;
      btn.addEventListener('click', () => this.switchMode(m));
      this.modeTabs.set(m, btn);
      tabRow.appendChild(btn);
    }
    card.appendChild(tabRow);

    // Common N, M, Ticks, Objective row
    const commonRow = document.createElement('div');
    commonRow.className = 'dg-opt-grid';
    this.seedsInput = this.makeNumField(commonRow, 'Seeds (N)', 3, 1, 1000);
    this.valuesInput = this.makeNumField(commonRow, 'Values / Pop (M)', 6, 2, 500);
    this.ticksInput = this.makeNumField(commonRow, 'Ticks / Run', 120, 10, 10000);
    this.gensInput = this.makeNumField(commonRow, 'Generations', 4, 1, 500);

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

    // Custom Objective Weights Panel (shown when Objective === 'custom')
    this.customWeightsWrap = document.createElement('div');
    this.customWeightsWrap.className = 'dg-opt-weights';
    this.customWeightsWrap.style.display = 'none';
    const weightDefs: [keyof CustomWeights, string][] = [
      ['humans', 'Humans'],
      ['zombies', 'Zombies'],
      ['children', 'Children'],
      ['societies', 'Societies'],
      ['bases', 'Bases'],
      ['republics', 'Republics'],
      ['pdCoop', 'PD Coop'],
      ['infra', 'Infra'],
      ['combat', 'Combat'],
    ];
    for (const [wKey, wLbl] of weightDefs) {
      const item = document.createElement('label');
      item.className = 'dg-opt-witem';
      const valSpan = document.createElement('span');
      valSpan.textContent = `${wLbl}: ${this.customWeights[wKey].toFixed(1)}`;
      const rng = document.createElement('input');
      rng.type = 'range';
      rng.min = '0';
      rng.max = '2';
      rng.step = '0.1';
      rng.value = String(this.customWeights[wKey]);
      rng.addEventListener('input', () => {
        const v = parseFloat(rng.value);
        this.customWeights[wKey] = v;
        valSpan.textContent = `${wLbl}: ${v.toFixed(1)}`;
      });
      item.append(valSpan, rng);
      this.customWeightsWrap.appendChild(item);
    }
    this.objSelect.addEventListener('change', () => {
      this.customWeightsWrap.style.display = this.objSelect.value === 'custom' ? 'grid' : 'none';
    });
    card.appendChild(this.customWeightsWrap);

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

    this.sweepMinInput = this.makeNumField(this.sweepControls, 'Min', 0, -1000, 100000);
    this.sweepMaxInput = this.makeNumField(this.sweepControls, 'Max', 1, -1000, 100000);
    const syncBounds = () => {
      const def = TUNABLE_PARAMS.find((p) => p.key === this.sweepParamSelect.value);
      if (!def) return;
      this.sweepMinInput.value = String(def.min);
      this.sweepMaxInput.value = String(def.max);
      this.sweepMinInput.step = String(def.step);
      this.sweepMaxInput.step = String(def.step);
    };
    this.sweepParamSelect.addEventListener('change', syncBounds);
    syncBounds();
    card.appendChild(this.sweepControls);

    // 2D Heatmap Controls
    this.heatmapControls = document.createElement('div');
    this.heatmapControls.className = 'dg-opt-grid';
    this.heatmapControls.style.display = 'none';

    const hmXWrap = document.createElement('label');
    hmXWrap.className = 'dg-opt-field';
    hmXWrap.innerHTML = `<span>X Parameter</span>`;
    this.hmParamXSelect = document.createElement('select');
    this.hmParamXSelect.className = 'dg-select';
    for (const p of TUNABLE_PARAMS) {
      const opt = document.createElement('option');
      opt.value = p.key;
      opt.textContent = p.label;
      this.hmParamXSelect.appendChild(opt);
    }
    this.hmParamXSelect.value = 'cooperationBias';
    hmXWrap.appendChild(this.hmParamXSelect);

    const hmYWrap = document.createElement('label');
    hmYWrap.className = 'dg-opt-field';
    hmYWrap.innerHTML = `<span>Y Parameter</span>`;
    this.hmParamYSelect = document.createElement('select');
    this.hmParamYSelect.className = 'dg-select';
    for (const p of TUNABLE_PARAMS) {
      const opt = document.createElement('option');
      opt.value = p.key;
      opt.textContent = p.label;
      this.hmParamYSelect.appendChild(opt);
    }
    this.hmParamYSelect.value = 'zombieSpeed';
    hmYWrap.appendChild(this.hmParamYSelect);

    this.heatmapControls.append(hmXWrap, hmYWrap);
    this.hmGridInput = this.makeNumField(this.heatmapControls, 'Grid Size (K×K)', 5, 2, 32);
    card.appendChild(this.heatmapControls);

    // ML Controls (Strategy + Parameter Checkboxes)
    this.mlControlsWrap = document.createElement('div');
    this.mlControlsWrap.className = 'dg-opt-ml-wrap';
    this.mlControlsWrap.style.display = 'none';

    const stratRow = document.createElement('div');
    stratRow.className = 'dg-opt-accel-item';
    stratRow.innerHTML = `<span>Search Strategy</span>`;
    this.mlStrategySelect = document.createElement('select');
    this.mlStrategySelect.className = 'dg-select';
    const stratOpts: [SearchStrategy, string][] = [
      ['surrogate-evo', 'Surrogate-Assisted Evo (GPU)'],
      ['adaptive-es', 'Adaptive ES (1/5th Rule)'],
      ['lhs-random', 'LHS Random Exploration'],
    ];
    for (const [sId, sLabel] of stratOpts) {
      const o = document.createElement('option');
      o.value = sId;
      o.textContent = sLabel;
      this.mlStrategySelect.appendChild(o);
    }
    stratRow.appendChild(this.mlStrategySelect);
    this.mlControlsWrap.appendChild(stratRow);

    const mlChecks = document.createElement('div');
    mlChecks.className = 'dg-opt-ml';
    const defaultChecked = new Set<TunableKey>([
      'zombieSpeed',
      'cooperationBias',
      'banditry',
      'settlementGrowth',
      'birthRate',
    ]);
    for (const p of TUNABLE_PARAMS) {
      const lbl = document.createElement('label');
      lbl.className = 'dg-opt-chk';
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = defaultChecked.has(p.key);
      lbl.append(cb, document.createTextNode(p.label));
      this.mlCheckboxes.set(p.key, cb);
      mlChecks.appendChild(lbl);
    }
    this.mlControlsWrap.appendChild(mlChecks);
    card.appendChild(this.mlControlsWrap);

    // Acceleration Controls (Web Workers, WebGPU Surrogate, Fast 256x256 Grid)
    const accelRow = document.createElement('div');
    accelRow.className = 'dg-opt-accel';

    const threadLbl = document.createElement('label');
    threadLbl.className = 'dg-opt-accel-item';
    threadLbl.innerHTML = `<span>Threads</span>`;
    this.threadsSelect = document.createElement('select');
    this.threadsSelect.className = 'dg-select';
    const autoCount = getDefaultWorkerCount();
    const threadOpts: [string, string][] = [
      [String(autoCount), `Auto (${autoCount})`],
      ['1', '1 (Single)'],
      ['2', '2 Workers'],
      ['4', '4 Workers'],
      ['8', '8 Workers'],
      ['12', '12 Workers'],
      ['16', '16 Workers'],
      ['24', '24 Workers'],
      ['32', '32 Workers'],
    ];
    for (const [val, label] of threadOpts) {
      const o = document.createElement('option');
      o.value = val;
      o.textContent = label;
      this.threadsSelect.appendChild(o);
    }
    this.threadsSelect.value = String(autoCount);
    threadLbl.appendChild(this.threadsSelect);

    const gpuLbl = document.createElement('label');
    gpuLbl.className = 'dg-opt-chk';
    gpuLbl.title = 'Score candidate batches in parallel on GPU via WebGPU compute shader (falls back to CPU Float32 if unavailable)';
    this.gpuSurrogateCheck = document.createElement('input');
    this.gpuSurrogateCheck.type = 'checkbox';
    this.gpuSurrogateCheck.checked = true;
    gpuLbl.append(this.gpuSurrogateCheck, document.createTextNode('GPU Surrogate (WebGPU)'));

    const fastLbl = document.createElement('label');
    fastLbl.className = 'dg-opt-chk';
    fastLbl.title = 'Run headless experiments on a 256×256 proxy grid (~4× faster than 512×512)';
    this.fastGridCheck = document.createElement('input');
    this.fastGridCheck.type = 'checkbox';
    this.fastGridCheck.checked = true;
    fastLbl.append(this.fastGridCheck, document.createTextNode('Fast 256×256 Grid'));

    accelRow.append(threadLbl, gpuLbl, fastLbl);
    card.appendChild(accelRow);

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
    this.metricSelect.style.maxWidth = '165px';
    const metrics: [SweepMetric, string][] = [
      ['fitness', 'Metric: Fitness Score'],
      ['humans', 'Metric: Humans'],
      ['zombies', 'Metric: Zombies'],
      ['children', 'Metric: Children'],
      ['settlements', 'Metric: Societies'],
      ['bases', 'Metric: Bases & Stashes'],
      ['republics', 'Metric: Republics'],
      ['pdCoop', 'Metric: PD Coop %'],
      ['infra', 'Metric: Infrastructure'],
    ];
    for (const [m, lbl] of metrics) {
      const o = document.createElement('option');
      o.value = m;
      o.textContent = lbl;
      this.metricSelect.appendChild(o);
    }
    this.metricSelect.addEventListener('change', () => {
      this.metric = this.metricSelect.value as SweepMetric;
      if (this.mode === 'sweep' && this.lastSweep) this.drawSweepChart(this.lastSweep.points);
      else if (this.mode === 'heatmap' && this.lastHeatmap) this.drawHeatmapChart(this.lastHeatmap);
    });

    const progWrap = document.createElement('div');
    progWrap.className = 'dg-opt-prog-wrap';
    this.progressBar = document.createElement('div');
    this.progressBar.className = 'dg-opt-prog-bar';
    progWrap.appendChild(this.progressBar);

    actRow.append(this.runBtn, this.metricSelect, progWrap);
    card.appendChild(actRow);

    // ML Chart View Switcher (Convergence / Pareto / Importance)
    this.mlViewsRow = document.createElement('div');
    this.mlViewsRow.className = 'dg-graph-tabs';
    this.mlViewsRow.style.display = 'none';
    const mlViews: [MlChartView, string][] = [
      ['convergence', 'Convergence'],
      ['pareto', 'Pareto Frontier'],
      ['importance', 'Feature Importance'],
    ];
    for (const [v, lbl] of mlViews) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'dg-chip' + (v === this.mlView ? ' active' : '');
      b.textContent = lbl;
      b.addEventListener('click', () => {
        this.mlView = v;
        for (const [k, btn] of this.mlViewBtns) btn.classList.toggle('active', k === v);
        this.paretoPairSelect.style.display = v === 'pareto' ? 'inline-block' : 'none';
        if (this.lastOpt) this.renderActiveMlChart(this.lastOpt);
      });
      this.mlViewBtns.set(v, b);
      this.mlViewsRow.appendChild(b);
    }

    this.paretoPairSelect = document.createElement('select');
    this.paretoPairSelect.className = 'dg-select';
    this.paretoPairSelect.style.maxWidth = '180px';
    this.paretoPairSelect.style.display = 'none';
    const pairs: [ParetoPairId, string][] = [
      ['hum-zom', 'Humans vs Zombies'],
      ['pd-combat', 'PD Coop % vs Combat'],
      ['kids-bases', 'Children vs Bases'],
    ];
    for (const [id, lbl] of pairs) {
      const o = document.createElement('option');
      o.value = id;
      o.textContent = lbl;
      this.paretoPairSelect.appendChild(o);
    }
    this.paretoPairSelect.addEventListener('change', () => {
      this.paretoPair = this.paretoPairSelect.value as ParetoPairId;
      if (this.lastOpt && this.mlView === 'pareto') this.renderActiveMlChart(this.lastOpt);
    });
    this.mlViewsRow.appendChild(this.paretoPairSelect);
    card.appendChild(this.mlViewsRow);

    this.statusEl = document.createElement('div');
    this.statusEl.className = 'dg-graph-readout';
    this.statusEl.textContent = 'Configure N seeds × M values and run a parallel WASM/WebGPU experiment.';
    card.appendChild(this.statusEl);

    // Chart Canvas (interactive for Heatmap cells & Pareto dots)
    this.chartCanvas = document.createElement('canvas');
    this.chartCanvas.width = 680;
    this.chartCanvas.height = 250;
    this.chartCanvas.className = 'dg-graph-canvas';
    this.chartCanvas.addEventListener('pointermove', (e) => this.handleCanvasHover(e));
    this.chartCanvas.addEventListener('click', (e) => this.handleCanvasClick(e));
    card.appendChild(this.chartCanvas);

    this.summaryEl = document.createElement('div');
    this.summaryEl.className = 'dg-opt-summary';
    card.appendChild(this.summaryEl);

    // Session History Bar
    this.historyBar = document.createElement('div');
    this.historyBar.className = 'dg-graph-tabs';
    card.appendChild(this.historyBar);

    // Bottom Actions
    const footRow = document.createElement('div');
    footRow.className = 'dg-graph-tabs';
    this.applyBtn = document.createElement('button');
    this.applyBtn.type = 'button';
    this.applyBtn.className = 'dg-btn active';
    this.applyBtn.textContent = 'Apply Selected / Best to World';
    this.applyBtn.disabled = true;
    this.applyBtn.addEventListener('click', () => {
      const best = this.getActiveBestParams();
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
      const best = this.getActiveBestParams();
      if (!best) return;
      saveScenario(`Opt-${this.objSelect.value}`, this.cb.getCurrentSeed(), best);
      this.statusEl.textContent = `Saved configuration to Scenarios list!`;
    });

    this.exportBtn = document.createElement('button');
    this.exportBtn.type = 'button';
    this.exportBtn.className = 'dg-btn';
    this.exportBtn.textContent = 'Export Data';
    this.exportBtn.disabled = true;
    this.exportBtn.addEventListener('click', () => {
      if (this.mode === 'sweep' && this.lastSweep) {
        this.downloadFile(exportSweepCsv(this.lastSweep), `dead-grid-sweep-${this.lastSweep.paramKey}.csv`, 'text/csv');
      } else if (this.mode === 'heatmap' && this.lastHeatmap) {
        this.downloadFile(
          exportHeatmapCsv(this.lastHeatmap),
          `dead-grid-heatmap-${this.lastHeatmap.paramX}-${this.lastHeatmap.paramY}.csv`,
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
    this.backdrop.classList.add('open');
  }

  private switchMode(m: LabMode): void {
    this.mode = m;
    for (const [k, btn] of this.modeTabs) btn.classList.toggle('active', k === m);
    this.sweepControls.style.display = m === 'sweep' ? 'grid' : 'none';
    this.heatmapControls.style.display = m === 'heatmap' ? 'grid' : 'none';
    this.mlControlsWrap.style.display = m === 'ml' ? 'flex' : 'none';
    this.metricSelect.style.display = m === 'ml' ? 'none' : 'inline-block';
    this.mlViewsRow.style.display = m === 'ml' ? 'flex' : 'none';

    if (m === 'sweep' && this.lastSweep) this.drawSweepChart(this.lastSweep.points);
    else if (m === 'heatmap' && this.lastHeatmap) this.drawHeatmapChart(this.lastHeatmap);
    else if (m === 'ml' && this.lastOpt) this.renderActiveMlChart(this.lastOpt);
  }

  private getActiveBestParams(): SimParams | null {
    if (this.selectedParams) return this.selectedParams;
    if (this.mode === 'sweep') return this.lastSweep?.best.summary.params ?? null;
    if (this.mode === 'heatmap') return this.lastHeatmap?.best.summary.params ?? null;
    return this.lastOpt?.best.params ?? null;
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
    this.selectedParams = null;
    this.runBtn.textContent = '■ Stop';
    this.applyBtn.disabled = true;
    this.saveBtn.disabled = true;
    this.exportBtn.disabled = true;
    this.progressBar.style.width = '0%';

    const seedsN = Math.max(1, Math.min(1000, parseInt(this.seedsInput.value, 10) || 3));
    const stepsM = Math.max(2, Math.min(500, parseInt(this.valuesInput.value, 10) || 6));
    const ticks = Math.max(10, Math.min(10000, parseInt(this.ticksInput.value, 10) || 120));
    const gens = Math.max(1, Math.min(500, parseInt(this.gensInput.value, 10) || 4));
    const objective = this.objSelect.value as FitnessObjectiveId;
    const customWeights = objective === 'custom' ? { ...this.customWeights } : undefined;
    const workers = Math.max(1, Math.min(32, parseInt(this.threadsSelect.value, 10) || getDefaultWorkerCount()));
    const useGpuSurrogate = this.gpuSurrogateCheck.checked;
    const fastGrid = this.fastGridCheck.checked;

    try {
      if (this.mode === 'sweep') {
        const paramKey = this.sweepParamSelect.value as TunableKey;
        const min = parseFloat(this.sweepMinInput.value);
        const max = parseFloat(this.sweepMaxInput.value);
        const res = await runParameterSweep(
          {
            baseParams: this.cb.getCurrentParams(),
            paramKey,
            min: Number.isFinite(min) ? min : 0,
            max: Number.isFinite(max) ? max : 1,
            stepsM,
            seedsN,
            baseSeed: this.cb.getCurrentSeed(),
            ticks,
            objective,
            customWeights,
            workers,
            fastGrid,
          },
          (done, total, points, meta) => {
            this.progressBar.style.width = `${Math.round((done / Math.max(1, total)) * 100)}%`;
            const rateStr = meta ? ` · ${meta.backendLabel} · ${meta.runsPerSec.toFixed(1)} runs/s` : '';
            this.statusEl.textContent = `Sweep: ${done}/${total} seed runs${rateStr}`;
            if (points.length >= 2) this.drawSweepChart(points);
          },
          () => this.stopRequested,
        );
        this.lastSweep = res;
        this.drawSweepChart(res.points);
        this.summaryEl.innerHTML = `Best <b>${res.paramLabel} = ${res.best.value}</b> · Mean Fitness: <b>${Math.round(res.best.summary.meanFitness)}</b> · Humans: <b>${Math.round(res.best.summary.meanHumans)}</b> · Kids: <b>${Math.round(res.best.summary.meanChildren)}</b>`;
        this.statusEl.textContent = `Completed ${res.points.length}×${res.seeds.length} runs in ${(res.elapsedMs / 1000).toFixed(2)}s (${res.backendLabel} · ${res.runsPerSec.toFixed(1)} runs/s).`;
        this.pushSessionRun({ id: this.nextRunId++, label: `1D ${res.paramLabel}`, mode: 'sweep', sweep: res });
      } else if (this.mode === 'heatmap') {
        const paramX = this.hmParamXSelect.value as TunableKey;
        const paramY = this.hmParamYSelect.value as TunableKey;
        const defX = TUNABLE_PARAMS.find((p) => p.key === paramX)!;
        const defY = TUNABLE_PARAMS.find((p) => p.key === paramY)!;
        const gridK = Math.max(2, Math.min(32, parseInt(this.hmGridInput.value, 10) || 5));

        const res = await run2DHeatmap(
          {
            baseParams: this.cb.getCurrentParams(),
            paramX,
            minX: defX.min,
            maxX: defX.max,
            gridX: gridK,
            paramY,
            minY: defY.min,
            maxY: defY.max,
            gridY: gridK,
            seedsN,
            baseSeed: this.cb.getCurrentSeed(),
            ticks,
            objective,
            customWeights,
            workers,
            fastGrid,
          },
          (done, total, _cells, meta) => {
            this.progressBar.style.width = `${Math.round((done / Math.max(1, total)) * 100)}%`;
            const rateStr = meta ? ` · ${meta.backendLabel} · ${meta.runsPerSec.toFixed(1)} runs/s` : '';
            this.statusEl.textContent = `2D Heatmap: ${done}/${total} seed runs${rateStr}`;
          },
          () => this.stopRequested,
        );
        this.lastHeatmap = res;
        this.drawHeatmapChart(res);
        this.summaryEl.innerHTML = `Peak <b>${res.labelX}=${res.best.xVal}, ${res.labelY}=${res.best.yVal}</b> · Fitness: <b>${Math.round(res.best.summary.meanFitness)}</b> · Click any cell to select`;
        this.statusEl.textContent = `Heatmap ${res.gridX}×${res.gridY} (${res.seeds.length} seeds) in ${(res.elapsedMs / 1000).toFixed(2)}s (${res.backendLabel} · ${res.runsPerSec.toFixed(1)} runs/s).`;
        this.pushSessionRun({ id: this.nextRunId++, label: `2D ${res.labelX}×${res.labelY}`, mode: 'heatmap', heatmap: res });
      } else {
        const tunedKeys: TunableKey[] = [];
        for (const [k, cb] of this.mlCheckboxes) if (cb.checked) tunedKeys.push(k);
        if (tunedKeys.length === 0) tunedKeys.push('cooperationBias', 'zombieSpeed');
        const strategy = this.mlStrategySelect.value as SearchStrategy;

        const res = await runEvolutionaryOptimizer(
          {
            baseParams: this.cb.getCurrentParams(),
            tunedKeys,
            generations: gens,
            popSizeM: stepsM,
            seedsN,
            baseSeed: this.cb.getCurrentSeed(),
            ticks,
            objective,
            customWeights,
            strategy,
            workers,
            useGpuSurrogate,
            fastGrid,
          },
          (done, total, hist, meta) => {
            this.progressBar.style.width = `${Math.round((done / Math.max(1, total)) * 100)}%`;
            const rateStr = meta ? ` · ${meta.backendLabel} · ${meta.runsPerSec.toFixed(1)} runs/s` : '';
            this.statusEl.textContent = `ML Gen: ${done}/${total} seed runs${rateStr}`;
            if (hist.length >= 1 && this.mlView === 'convergence') this.drawMlChart(hist);
          },
          () => this.stopRequested,
        );
        this.lastOpt = res;
        this.renderActiveMlChart(res);
        const diffs = res.tunedKeys
          .map((k) => `${k}: ${res.baseline.params[k]} → <b>${res.best.params[k]}</b>`)
          .join(' · ');
        this.summaryEl.innerHTML = `Baseline Fit: <b>${Math.round(res.baseline.meanFitness)}</b> → Best Fit: <b>${Math.round(res.best.meanFitness)}</b><br>${diffs}`;
        this.statusEl.textContent = `Evolution complete (${res.history.length} gens × ${res.seeds.length} seeds) in ${(res.elapsedMs / 1000).toFixed(2)}s (${res.backendLabel} · ${res.runsPerSec.toFixed(1)} runs/s).`;
        this.pushSessionRun({ id: this.nextRunId++, label: `ML ${res.objective}`, mode: 'ml', ml: res });
      }

      this.applyBtn.disabled = false;
      this.saveBtn.disabled = false;
      this.exportBtn.disabled = false;
    } finally {
      this.running = false;
      this.runBtn.textContent = '▶ Run Experiment';
    }
  }

  private pushSessionRun(entry: SessionRunEntry): void {
    this.sessionRuns.unshift(entry);
    if (this.sessionRuns.length > 10) this.sessionRuns.pop();
    this.historyBar.innerHTML = '';
    for (const r of this.sessionRuns) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'dg-chip';
      btn.textContent = `#${r.id} ${r.label}`;
      btn.addEventListener('click', () => {
        this.selectedParams = null;
        if (r.sweep) this.lastSweep = r.sweep;
        if (r.heatmap) this.lastHeatmap = r.heatmap;
        if (r.ml) this.lastOpt = r.ml;
        this.switchMode(r.mode);
        this.applyBtn.disabled = false;
        this.saveBtn.disabled = false;
        this.exportBtn.disabled = false;
      });
      this.historyBar.appendChild(btn);
    }
  }

  private pickMetric(s: EvalSummary): { mean: number; min: number; max: number } {
    if (this.metric === 'humans') return { mean: s.meanHumans, min: s.meanHumans, max: s.meanHumans };
    if (this.metric === 'zombies') return { mean: s.meanZombies, min: s.meanZombies, max: s.meanZombies };
    if (this.metric === 'children') return { mean: s.meanChildren, min: s.meanChildren, max: s.meanChildren };
    if (this.metric === 'settlements') return { mean: s.meanSettlements, min: s.meanSettlements, max: s.meanSettlements };
    if (this.metric === 'bases') return { mean: s.meanBases, min: s.meanBases, max: s.meanBases };
    if (this.metric === 'republics') return { mean: s.meanRepublics, min: s.meanRepublics, max: s.meanRepublics };
    if (this.metric === 'pdCoop') return { mean: s.meanPdCoopPct, min: s.meanPdCoopPct, max: s.meanPdCoopPct };
    if (this.metric === 'infra') return { mean: s.meanInfra, min: s.meanInfra, max: s.meanInfra };
    return { mean: s.meanFitness, min: s.minFitness, max: s.maxFitness };
  }

  private drawSweepChart(points: SweepPoint[]): void {
    this.hmBounds = null;
    this.paretoDots = [];
    const ctx = this.chartCanvas.getContext('2d');
    if (!ctx || points.length < 2) return;
    const w = this.chartCanvas.width;
    const h = this.chartCanvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#0d1117';
    ctx.fillRect(0, 0, w, h);

    const vals = points.map((p) => this.pickMetric(p.summary));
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
    for (let i = 0; i < points.length; i++) {
      const x = padL + (i / (points.length - 1)) * pw;
      const y = padT + ph - (vals[i].mean / maxY) * ph;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
      ctx.fillStyle = '#8b949e';
      ctx.fillText(String(points[i].value), x, h - 10);
    }
    ctx.stroke();

    for (let i = 0; i < points.length; i++) {
      const x = padL + (i / (points.length - 1)) * pw;
      const y = padT + ph - (vals[i].mean / maxY) * ph;
      ctx.fillStyle = '#ffd33d';
      ctx.beginPath();
      ctx.arc(x, y, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawHeatmapChart(res: HeatmapResult): void {
    this.paretoDots = [];
    const ctx = this.chartCanvas.getContext('2d');
    if (!ctx || res.cells.length === 0) return;
    const w = this.chartCanvas.width;
    const h = this.chartCanvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#0d1117';
    ctx.fillRect(0, 0, w, h);

    const padL = 64;
    const padR = 54;
    const padT = 18;
    const padB = 34;
    const pw = w - padL - padR;
    const ph = h - padT - padB;
    const cw = pw / res.gridX;
    const ch = ph / res.gridY;
    this.hmBounds = { padL, padT, cw, ch, gx: res.gridX, gy: res.gridY };

    let minV = Infinity;
    let maxV = -Infinity;
    for (const c of res.cells) {
      const v = this.pickMetric(c.summary).mean;
      if (v < minV) minV = v;
      if (v > maxV) maxV = v;
    }
    const span = Math.max(1e-6, maxV - minV);

    ctx.font = '10px ui-sans-serif, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (const c of res.cells) {
      const v = this.pickMetric(c.summary).mean;
      const norm = (v - minV) / span;
      const x = padL + c.ix * cw;
      const y = padT + (res.gridY - 1 - c.iy) * ch;
      ctx.fillStyle = plasmaColor(norm);
      ctx.fillRect(x, y, cw - 1, ch - 1);

      if (c === res.best) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.strokeRect(x + 1, y + 1, cw - 3, ch - 3);
      }
      ctx.fillStyle = norm > 0.62 ? '#0d1117' : '#f0f6fc';
      ctx.fillText(Math.round(v).toLocaleString(), x + cw / 2, y + ch / 2);
    }

    // X and Y axis tick labels
    ctx.fillStyle = '#8b949e';
    for (let ix = 0; ix < res.gridX; ix++) {
      ctx.fillText(String(res.xValues[ix]), padL + (ix + 0.5) * cw, h - 18);
    }
    ctx.fillStyle = '#c9d1d9';
    ctx.fillText(res.labelX, padL + pw / 2, h - 6);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#8b949e';
    for (let iy = 0; iy < res.gridY; iy++) {
      ctx.fillText(String(res.yValues[iy]), padL - 6, padT + (res.gridY - 1 - iy + 0.5) * ch);
    }

    // Colorbar on right
    const barX = w - 34;
    for (let py = 0; py < ph; py++) {
      ctx.fillStyle = plasmaColor(1 - py / ph);
      ctx.fillRect(barX, padT + py, 12, 1);
    }
    ctx.textAlign = 'left';
    ctx.fillStyle = '#8b949e';
    ctx.fillText(Math.round(maxV).toLocaleString(), barX + 15, padT + 4);
    ctx.fillText(Math.round(minV).toLocaleString(), barX + 15, padT + ph - 4);
  }

  private renderActiveMlChart(res: OptimizerResult): void {
    if (this.mlView === 'convergence') this.drawMlChart(res.history);
    else if (this.mlView === 'pareto') this.drawParetoChart(res);
    else this.drawImportanceChart(res.importance);
  }

  private drawMlChart(history: OptimizerGenSample[]): void {
    this.hmBounds = null;
    this.paretoDots = [];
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

  private drawParetoChart(res: OptimizerResult): void {
    this.hmBounds = null;
    this.paretoDots = [];
    const ctx = this.chartCanvas.getContext('2d');
    const samples = res.allEvaluated;
    if (!ctx || samples.length === 0) return;

    const pickPair = (): {
      lx: string;
      ly: string;
      px: (s: EvalSummary) => number;
      py: (s: EvalSummary) => number;
    } => {
      if (this.paretoPair === 'pd-combat') {
        return { lx: 'PD Coop %', ly: 'Combat (Kills+Turned)', px: (s) => s.meanPdCoopPct, py: (s) => s.meanCombat };
      }
      if (this.paretoPair === 'kids-bases') {
        return { lx: 'Children', ly: 'Bases & Stashes', px: (s) => s.meanChildren, py: (s) => s.meanBases };
      }
      return { lx: 'Humans', ly: 'Zombies', px: (s) => s.meanHumans, py: (s) => s.meanZombies };
    };

    const { lx, ly, px, py } = pickPair();
    const frontIndices = new Set(computeParetoFront(samples, px, py));
    const frontOrdered = [...frontIndices].sort((a, b) => px(samples[a]) - px(samples[b]));

    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const s of samples) {
      const vx = px(s);
      const vy = py(s);
      if (vx < minX) minX = vx;
      if (vx > maxX) maxX = vx;
      if (vy < minY) minY = vy;
      if (vy > maxY) maxY = vy;
    }
    const spanX = Math.max(1, maxX - minX);
    const spanY = Math.max(1, maxY - minY);

    const w = this.chartCanvas.width;
    const h = this.chartCanvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#0d1117';
    ctx.fillRect(0, 0, w, h);

    const padL = 56;
    const padR = 20;
    const padT = 18;
    const padB = 30;
    const pw = w - padL - padR;
    const ph = h - padT - padB;

    const toX = (v: number) => padL + ((v - minX) / spanX) * pw;
    const toY = (v: number) => padT + ph - ((v - minY) / spanY) * ph;

    // Grid + Axis labels
    ctx.strokeStyle = '#21262d';
    ctx.beginPath();
    ctx.moveTo(padL, padT);
    ctx.lineTo(padL, padT + ph);
    ctx.lineTo(padL + pw, padT + ph);
    ctx.stroke();

    ctx.fillStyle = '#8b949e';
    ctx.font = '11px ui-sans-serif, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${lx} (${Math.round(minX)} – ${Math.round(maxX)})`, padL + pw / 2, h - 8);
    ctx.textAlign = 'left';
    ctx.fillText(ly, padL + 4, padT + 8);

    // Pareto front connecting line
    if (frontOrdered.length >= 2) {
      ctx.strokeStyle = 'rgba(255, 211, 61, 0.75)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < frontOrdered.length; i++) {
        const s = samples[frontOrdered[i]];
        const x = toX(px(s));
        const y = toY(py(s));
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    for (let i = 0; i < samples.length; i++) {
      const s = samples[i];
      const x = toX(px(s));
      const y = toY(py(s));
      const isFront = frontIndices.has(i);
      this.paretoDots.push({ x, y, summary: s, isFront });
      ctx.fillStyle = isFront ? '#ffd33d' : 'rgba(88, 166, 255, 0.55)';
      ctx.beginPath();
      ctx.arc(x, y, isFront ? 5 : 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawImportanceChart(importance: FeatureImportance[]): void {
    this.hmBounds = null;
    this.paretoDots = [];
    const ctx = this.chartCanvas.getContext('2d');
    if (!ctx || importance.length === 0) return;

    const w = this.chartCanvas.width;
    const h = this.chartCanvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#0d1117';
    ctx.fillRect(0, 0, w, h);

    const padL = 135;
    const padR = 54;
    const padT = 16;
    const padB = 18;
    const pw = w - padL - padR;
    const midX = padL + pw / 2;
    const rowH = Math.min(28, (h - padT - padB) / importance.length);

    ctx.strokeStyle = '#30363d';
    ctx.beginPath();
    ctx.moveTo(midX, padT);
    ctx.lineTo(midX, h - padB);
    ctx.stroke();

    ctx.font = '11px ui-sans-serif, system-ui, sans-serif';
    ctx.textBaseline = 'middle';

    for (let i = 0; i < importance.length; i++) {
      const item = importance[i];
      const cy = padT + (i + 0.5) * rowH;
      const barW = Math.abs(item.correlation) * (pw / 2 - 4);
      const bx = item.correlation >= 0 ? midX : midX - barW;

      ctx.fillStyle = '#c9d1d9';
      ctx.textAlign = 'right';
      ctx.fillText(item.label, padL - 8, cy);

      ctx.fillStyle = item.correlation >= 0 ? '#57ab5a' : '#e5534b';
      ctx.fillRect(bx, cy - rowH * 0.3, Math.max(2, barW), rowH * 0.6);

      ctx.fillStyle = '#8b949e';
      ctx.textAlign = 'left';
      const sign = item.correlation >= 0 ? '+' : '';
      ctx.fillText(`${sign}${item.correlation.toFixed(2)}`, w - padR + 6, cy);
    }
  }

  private canvasCoords(e: PointerEvent | MouseEvent): { x: number; y: number } {
    const rect = this.chartCanvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / Math.max(1, rect.width)) * this.chartCanvas.width,
      y: ((e.clientY - rect.top) / Math.max(1, rect.height)) * this.chartCanvas.height,
    };
  }

  private findHoveredHeatmapCell(x: number, y: number): HeatmapCell | null {
    if (!this.hmBounds || !this.lastHeatmap) return null;
    const { padL, padT, cw, ch, gx, gy } = this.hmBounds;
    const ix = Math.floor((x - padL) / cw);
    const iy = gy - 1 - Math.floor((y - padT) / ch);
    if (ix < 0 || ix >= gx || iy < 0 || iy >= gy) return null;
    return this.lastHeatmap.cells.find((c) => c.ix === ix && c.iy === iy) ?? null;
  }

  private handleCanvasHover(e: PointerEvent): void {
    if (this.running) return;
    const { x, y } = this.canvasCoords(e);
    if (this.mode === 'heatmap' && this.lastHeatmap) {
      const cell = this.findHoveredHeatmapCell(x, y);
      if (cell) {
        this.statusEl.textContent = `Cell (${this.lastHeatmap.labelX}=${cell.xVal}, ${this.lastHeatmap.labelY}=${cell.yVal}) · Fit: ${Math.round(cell.summary.meanFitness)} · Hum: ${Math.round(cell.summary.meanHumans)} · Zomb: ${Math.round(cell.summary.meanZombies)} · Kids: ${Math.round(cell.summary.meanChildren)}`;
      }
    } else if (this.mode === 'ml' && this.mlView === 'pareto' && this.paretoDots.length > 0) {
      let bestDot = this.paretoDots[0];
      let bestD2 = 144;
      for (const d of this.paretoDots) {
        const d2 = (d.x - x) ** 2 + (d.y - y) ** 2;
        if (d2 < bestD2) {
          bestD2 = d2;
          bestDot = d;
        }
      }
      if (bestD2 < 144) {
        const s = bestDot.summary;
        this.statusEl.textContent = `${bestDot.isFront ? '★ Pareto ' : ''}Fit: ${Math.round(s.meanFitness)} · Hum: ${Math.round(s.meanHumans)} · Zomb: ${Math.round(s.meanZombies)} · Kids: ${Math.round(s.meanChildren)} · Bases: ${Math.round(s.meanBases)} (click to select)`;
      }
    }
  }

  private handleCanvasClick(e: MouseEvent): void {
    if (this.running) return;
    const { x, y } = this.canvasCoords(e);
    if (this.mode === 'heatmap' && this.lastHeatmap) {
      const cell = this.findHoveredHeatmapCell(x, y);
      if (cell) {
        this.selectedParams = cell.summary.params;
        this.summaryEl.innerHTML = `Selected Cell: <b>${this.lastHeatmap.labelX}=${cell.xVal}, ${this.lastHeatmap.labelY}=${cell.yVal}</b> · Fitness: <b>${Math.round(cell.summary.meanFitness)}</b> · Ready to Apply/Save`;
      }
    } else if (this.mode === 'ml' && this.mlView === 'pareto' && this.paretoDots.length > 0) {
      let bestDot = this.paretoDots[0];
      let bestD2 = 144;
      for (const d of this.paretoDots) {
        const d2 = (d.x - x) ** 2 + (d.y - y) ** 2;
        if (d2 < bestD2) {
          bestD2 = d2;
          bestDot = d;
        }
      }
      if (bestD2 < 144) {
        this.selectedParams = bestDot.summary.params;
        this.summaryEl.innerHTML = `Selected ${bestDot.isFront ? 'Pareto ' : ''}Candidate · Fitness: <b>${Math.round(bestDot.summary.meanFitness)}</b> · Humans: <b>${Math.round(bestDot.summary.meanHumans)}</b> · Ready to Apply/Save`;
      }
    }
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
        background: #161b22; border: 1px solid #30363d; border-radius: 10px;
        padding: 16px; color: #e6edf3; display: flex; flex-direction: column; gap: 10px;
      }
      .dg-opt-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(120px, 1fr)); gap: 8px; }
      .dg-opt-field { display: flex; flex-direction: column; gap: 3px; font-size: 11px; color: #8b949e; }
      .dg-opt-ml-wrap { display: flex; flex-direction: column; gap: 6px; }
      .dg-opt-ml { display: flex; flex-wrap: wrap; gap: 8px; padding: 8px; background: #0d1117; border-radius: 6px; border: 1px solid #30363d; }
      .dg-opt-weights { display: grid; grid-template-columns: repeat(auto-fit, minmax(135px, 1fr)); gap: 6px; padding: 8px; background: #0d1117; border-radius: 6px; border: 1px solid #30363d; }
      .dg-opt-witem { display: flex; flex-direction: column; gap: 2px; font-size: 11px; color: #c9d1d9; }
      .dg-opt-accel { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; padding: 8px; background: #0d1117; border-radius: 6px; border: 1px solid #30363d; }
      .dg-opt-accel-item { display: flex; align-items: center; gap: 6px; font-size: 11px; color: #8b949e; }
      .dg-opt-chk { display: flex; align-items: center; gap: 4px; font-size: 11px; color: #c9d1d9; cursor: pointer; }
      .dg-opt-act { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
      .dg-opt-prog-wrap { flex: 1; min-width: 120px; height: 10px; background: #0d1117; border-radius: 5px; overflow: hidden; border: 1px solid #30363d; }
      .dg-opt-prog-bar { height: 100%; width: 0%; background: #58a6ff; transition: width 0.1s; }
      .dg-opt-summary { font-size: 12px; color: #c9d1d9; background: #0d1117; padding: 8px; border-radius: 6px; border: 1px solid #30363d; }
    `;
    document.head.appendChild(st);
  }
}
