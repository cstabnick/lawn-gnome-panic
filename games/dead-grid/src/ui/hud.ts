
import {
  CHILD_MATURITY_AGE,
  ETHOS_NAMES,
  PRESETS,
  SEASON_NAMES,
  TIER_NAMES,
  WATER_STYLE_NAMES,
  type AgentInspection,
  type BrushTool,
  type FactionInfo,
  type GridSize,
  type OverlayMode,
  type RepublicInfo,
  type SimEvent,
  type SimParams,
  type SimStats,
  type TileInspection,
  type WaterStyle,
} from '../sim/bridge';
import {
  deleteScenario,
  exportScenarioJson,
  importScenarioJson,
  loadSavedScenarios,
  saveScenario,
  type SavedScenario,
} from '../sim/scenarios';
import type { StreamStats } from '../world/stream/types';
import { StreamPanel } from './streamPanel';

export interface HistorySample {
  tick: number;
  day: number;
  humans: number;
  zombies: number;
  animals: number;
  soloHumans: number;
  groupHumans: number;
  societyHumans: number;
  settlements: number;
  zombiePacks: number;
  pdCoops: number;
  pdDefects: number;
  pdMutualCoop: number;
  pdBetrayals: number;
  avgFood: number;
  avgWater: number;
  avgGear: number;
  republics: number;
  roadTiles: number;
  roadsBuilt: number;
  territoryTiles: number;
  farmsBuilt: number;
  terraforms: number;
  disasters: number;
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
  caravansCompleted: number;
  indNextTier: number;
  warsActive: number;
  stashes: number;
  groupBases: number;
  children: number;
  totalBirths: number;
}

export interface HudCallbacks {
  onSpeedChange: (speed: number, paused: boolean) => void;
  onParamsChange: (params: SimParams) => void;
  onPresetSelect: (presetId: string) => void;
  onResetWorld: (seed: number, params: SimParams) => void;
  onOverlayChange: (overlay: OverlayMode) => void;
  onBrushChange: (brush: BrushTool, radius: number, count: number) => void;
  onRecenter: () => void;
  onOpenOptimizer: () => void;
  onOpenEconomy: () => void;
  /** Open World only: show the world map of the loaded macro world. */
  onOpenWorldMap?: () => void;
}

const SPEED_OPTIONS = [
  { label: '⏸', speed: 0, paused: true, title: 'Pause (Space)' },
  { label: '0.1x', speed: 0.1, paused: false, title: '0.1x Slow Motion' },
  { label: '0.25x', speed: 0.25, paused: false, title: '0.25x Slow Motion' },
  { label: '0.5x', speed: 0.5, paused: false, title: '0.5x Slow Motion' },
  { label: '1x', speed: 1, paused: false, title: '1x Speed (1)' },
  { label: '5x', speed: 5, paused: false, title: '5x Speed (2)' },
  { label: '15x', speed: 15, paused: false, title: '15x Speed (3)' },
  { label: '40x', speed: 40, paused: false, title: '40x Speed (4)' },
];

type GraphTab = 'populations' | 'social' | 'pd' | 'genetics' | 'resources' | 'nations';

export class Hud {
  /** Open World streaming stats card. `null` hides it (classic mode). */
  setStreamStats(stats: StreamStats | null): void {
    this.streamPanel.update(stats);
  }
  /** Status line under the stream card, e.g. 'Building world...'. An empty string clears it. */
  setStatus(text: string): void {
    this.streamPanel.setStatus(text);
  }
  private readonly streamPanel: StreamPanel;
  private readonly root: HTMLDivElement;
  private readonly statsEl: HTMLDivElement;
  private readonly speedBtns: HTMLButtonElement[] = [];
  private readonly labDrawer: HTMLDivElement;
  private readonly telemetryDrawer: HTMLDivElement;
  private readonly helpModal: HTMLDivElement;
  private readonly graphsModal: HTMLDivElement;
  private readonly graphCanvas: HTMLCanvasElement;
  private readonly graphLegendEl: HTMLDivElement;
  private readonly graphReadoutEl: HTMLDivElement;
  private readonly inspectorCard: HTMLDivElement;
  private readonly sparkCanvas: HTMLCanvasElement;
  private readonly eventLogEl: HTMLDivElement;

  private params: SimParams;
  private seed: number;
  private activeBrush: BrushTool = 'inspect';
  private brushRadius = 12;
  private brushCount = 200;
  private activeOverlay: OverlayMode = 0;
  private activeGraphTab: GraphTab = 'populations';
  private lastHistory: HistorySample[] = [];
  private graphScrubIdx: number | null = null;

  private sliderInputs = new Map<keyof SimParams, { input: HTMLInputElement; val: HTMLSpanElement; fmt: (v: number) => string }>();
  private gridSelect!: HTMLSelectElement;
  private waterSelect!: HTMLSelectElement;
  private worldModeSelect!: HTMLSelectElement;
  private regionsSelect!: HTMLSelectElement;
  private worldMapBtn!: HTMLButtonElement;
  /** Classic grid size remembered while Open World is selected (restored on Classic). */
  private classicGridSize: GridSize | null = null;
  private seedInput!: HTMLInputElement;
  private savedListEl!: HTMLDivElement;
  private scenarioNameInput!: HTMLInputElement;
  private brushBtns = new Map<BrushTool, HTMLButtonElement>();
  private overlayBtns = new Map<OverlayMode, HTMLButtonElement>();
  private graphTabBtns = new Map<GraphTab, HTMLButtonElement>();

  constructor(
    uiParent: HTMLElement,
    initialParams: SimParams,
    initialSeed: number,
    private readonly cb: HudCallbacks,
  ) {
    this.params = { ...initialParams };
    this.seed = initialSeed;
    this.injectStyles();

    this.root = document.createElement('div');
    this.root.className = 'dg-root';
    uiParent.appendChild(this.root);
    this.streamPanel = new StreamPanel(uiParent);

    // ---- Top Bar ----
    const topBar = document.createElement('div');
    topBar.className = 'dg-topbar';
    this.root.appendChild(topBar);

    const titleWrap = document.createElement('div');
    titleWrap.className = 'dg-brand';
    titleWrap.innerHTML = `<span class="dg-title">DEAD GRID</span><span class="dg-sub">256K WASM</span>`;
    topBar.appendChild(titleWrap);

    this.statsEl = document.createElement('div');
    this.statsEl.className = 'dg-stats';
    topBar.appendChild(this.statsEl);

    const controls = document.createElement('div');
    controls.className = 'dg-controls';
    topBar.appendChild(controls);

    for (let i = 0; i < SPEED_OPTIONS.length; i++) {
      const opt = SPEED_OPTIONS[i];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'dg-btn dg-spd-btn' + (opt.speed === 1 ? ' active' : '');
      btn.textContent = opt.label;
      btn.title = opt.title;
      btn.addEventListener('click', () => {
        this.setSpeedVisual(opt.speed, opt.paused);
        this.cb.onSpeedChange(opt.speed, opt.paused);
      });
      this.speedBtns.push(btn);
      controls.appendChild(btn);
    }

    const labToggle = this.makeToggleBtn('Lab', () => {
      this.labDrawer.classList.toggle('open');
    });
    const telToggle = this.makeToggleBtn('Stats', () => {
      this.telemetryDrawer.classList.toggle('open');
    });
    const graphsBtn = this.makeToggleBtn('Graphs', () => {
      this.graphsModal.classList.toggle('open');
      if (this.graphsModal.classList.contains('open')) {
        this.drawHistoricalGraph(this.lastHistory);
      }
    });
    const optBtn = this.makeToggleBtn('Lab ML', () => this.cb.onOpenOptimizer());
    const econBtn = this.makeToggleBtn('Economy', () => this.cb.onOpenEconomy());
    const fitBtn = this.makeToggleBtn('Fit', () => this.cb.onRecenter());
    const helpBtn = this.makeToggleBtn('?', () => {
      this.helpModal.classList.toggle('open');
    });
    controls.append(labToggle, telToggle, graphsBtn, optBtn, econBtn, fitBtn, helpBtn);

    // ---- Experiment Lab Drawer ----
    this.labDrawer = document.createElement('div');
    this.labDrawer.className = 'dg-drawer dg-lab';
    if (window.innerWidth >= 840) this.labDrawer.classList.add('open');
    this.root.appendChild(this.labDrawer);
    this.buildLabDrawer();

    // ---- Telemetry Drawer ----
    this.telemetryDrawer = document.createElement('div');
    this.telemetryDrawer.className = 'dg-drawer dg-telemetry';
    if (window.innerWidth >= 1100) this.telemetryDrawer.classList.add('open');
    this.root.appendChild(this.telemetryDrawer);

    const telHead = document.createElement('div');
    telHead.className = 'dg-sec-title';
    telHead.textContent = 'Society Telemetry';
    this.telemetryDrawer.appendChild(telHead);

    this.sparkCanvas = document.createElement('canvas');
    this.sparkCanvas.width = 280;
    this.sparkCanvas.height = 96;
    this.sparkCanvas.className = 'dg-spark';
    this.telemetryDrawer.appendChild(this.sparkCanvas);

    const openGraphBtn = document.createElement('button');
    openGraphBtn.type = 'button';
    openGraphBtn.className = 'dg-chip';
    openGraphBtn.textContent = 'Open Historical Graphs';
    openGraphBtn.addEventListener('click', () => {
      this.graphsModal.classList.add('open');
      this.drawHistoricalGraph(this.lastHistory);
    });
    this.telemetryDrawer.appendChild(openGraphBtn);

    const logHead = document.createElement('div');
    logHead.className = 'dg-sec-title';
    logHead.style.marginTop = '8px';
    logHead.textContent = 'Chronicle';
    this.telemetryDrawer.appendChild(logHead);

    this.eventLogEl = document.createElement('div');
    this.eventLogEl.className = 'dg-event-log';
    this.telemetryDrawer.appendChild(this.eventLogEl);

    // ---- Inspector Card ----
    this.inspectorCard = document.createElement('div');
    this.inspectorCard.className = 'dg-inspector';
    this.root.appendChild(this.inspectorCard);

    // ---- Historical Graphs Modal ----
    this.graphsModal = document.createElement('div');
    this.graphsModal.className = 'dg-help';
    const gCard = document.createElement('div');
    gCard.className = 'dg-graph-card';
    this.graphsModal.appendChild(gCard);

    const gHead = document.createElement('div');
    gHead.className = 'dg-help-head';
    gHead.innerHTML = `<strong>Historical Simulation Analytics</strong>`;
    const gClose = document.createElement('button');
    gClose.type = 'button';
    gClose.className = 'dg-btn';
    gClose.textContent = '✕';
    gClose.addEventListener('click', () => this.graphsModal.classList.remove('open'));
    gHead.appendChild(gClose);
    gCard.appendChild(gHead);

    const gTabs = document.createElement('div');
    gTabs.className = 'dg-graph-tabs';
    const tabs: [GraphTab, string][] = [
      ['populations', 'Populations'],
      ['social', 'Social Tiers'],
      ['pd', "Prisoner's Dilemma"],
      ['genetics', 'Genetics & Trust'],
      ['resources', 'Inventory Avg'],
      ['nations', 'Nations & Industry'],
    ];
    for (const [id, label] of tabs) {
      const tb = document.createElement('button');
      tb.type = 'button';
      tb.className = 'dg-chip' + (id === this.activeGraphTab ? ' active' : '');
      tb.textContent = label;
      tb.addEventListener('click', () => {
        this.activeGraphTab = id;
        for (const [tid, btn] of this.graphTabBtns) btn.classList.toggle('active', tid === id);
        this.drawHistoricalGraph(this.lastHistory);
      });
      this.graphTabBtns.set(id, tb);
      gTabs.appendChild(tb);
    }
    gCard.appendChild(gTabs);

    this.graphCanvas = document.createElement('canvas');
    this.graphCanvas.width = 680;
    this.graphCanvas.height = 280;
    this.graphCanvas.className = 'dg-graph-canvas';
    this.graphCanvas.addEventListener('pointermove', (e) => {
      if (this.lastHistory.length < 2) return;
      const rect = this.graphCanvas.getBoundingClientRect();
      const frac = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
      this.graphScrubIdx = Math.round(frac * (this.lastHistory.length - 1));
      this.drawHistoricalGraph(this.lastHistory);
    });
    this.graphCanvas.addEventListener('pointerleave', () => {
      this.graphScrubIdx = null;
      this.drawHistoricalGraph(this.lastHistory);
    });
    gCard.appendChild(this.graphCanvas);

    this.graphLegendEl = document.createElement('div');
    this.graphLegendEl.className = 'dg-graph-legend';
    gCard.appendChild(this.graphLegendEl);

    this.graphReadoutEl = document.createElement('div');
    this.graphReadoutEl.className = 'dg-graph-readout';
    gCard.appendChild(this.graphReadoutEl);
    this.root.appendChild(this.graphsModal);

    // ---- Help Modal ----
    this.helpModal = document.createElement('div');
    this.helpModal.className = 'dg-help';
    this.helpModal.innerHTML = `
      <div class="dg-help-card">
        <div class="dg-help-head">
          <strong>Dead Grid — 256K Sandbox Lab</strong>
          <button type="button" class="dg-btn dg-help-close">✕</button>
        </div>
        <p>A DayZ-inspired post-apocalyptic society sandbox running up to 262,144 agents across 512×512 to 1024×1024 worlds in WebAssembly.</p>
        <ul>
          <li><strong>Pan:</strong> Drag (with Inspect tool) or Right-Drag anytime, or WASD / Arrows</li>
          <li><strong>Paint:</strong> Select +Zombies / +Humans / +Animals / Airdrop / Clear and drag across the map</li>
          <li><strong>Zoom:</strong> Scroll wheel or 2-finger pinch (zoom in for grid &amp; individual agents)</li>
          <li><strong>Prisoner's Dilemma:</strong> Humans negotiate resources based on Cooperation, Greed, Trust &amp; Reputation</li>
          <li><strong>Scenarios:</strong> Edit world size, water style, rules, and save or export/import JSON scenarios.</li>
        </ul>
      </div>`;
    this.helpModal.querySelector('.dg-help-close')?.addEventListener('click', () => {
      this.helpModal.classList.remove('open');
    });
    this.root.appendChild(this.helpModal);
  }

  private makeToggleBtn(label: string, onClick: () => void): HTMLButtonElement {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'dg-btn';
    b.textContent = label;
    b.addEventListener('click', onClick);
    return b;
  }

  setSpeedVisual(speed: number, paused: boolean): void {
    for (let i = 0; i < SPEED_OPTIONS.length; i++) {
      const opt = SPEED_OPTIONS[i];
      const match = paused ? opt.paused : (!opt.paused && Math.abs(opt.speed - speed) < 0.001);
      this.speedBtns[i].classList.toggle('active', match);
    }
  }

  setBrushTool(tool: BrushTool): void {
    this.activeBrush = tool;
    for (const [t, btn] of this.brushBtns) btn.classList.toggle('active', t === tool);
    this.cb.onBrushChange(tool, this.brushRadius, this.brushCount);
  }

  /** Shows the Open World controls only in Open World, and locks the grid to 1024×1024 there. */
  private applyWorldModeUi(): void {
    const open = this.params.worldMode === 'open';
    if (this.worldModeSelect) this.worldModeSelect.value = open ? 'open' : 'classic';
    if (this.gridSelect) {
      this.gridSelect.disabled = open;
      this.gridSelect.value = open ? '1024' : String(this.params.gridSize);
    }
    if (this.regionsSelect) {
      this.regionsSelect.value = String(this.params.worldRegions ?? 16);
      this.regionsSelect.style.display = open ? '' : 'none';
    }
    if (this.worldMapBtn) this.worldMapBtn.style.display = open ? '' : 'none';
  }

  syncParams(p: SimParams): void {
    this.params = { ...p };
    if (this.gridSelect) this.gridSelect.value = String(p.gridSize);
    if (this.waterSelect) this.waterSelect.value = String(p.waterStyle);
    this.applyWorldModeUi();
    for (const [k, entry] of this.sliderInputs.entries()) {
      const v = p[k] as number;
      entry.input.value = String(v);
      entry.val.textContent = entry.fmt(v);
    }
  }

  private makeCard(parent: HTMLElement, title: string, collapsible = false, defaultOpen = true): HTMLElement {
    if (collapsible) {
      const det = document.createElement('details');
      det.className = 'dg-card';
      det.open = defaultOpen;
      const sum = document.createElement('summary');
      sum.className = 'dg-sec-title dg-card-summary';
      sum.textContent = title;
      det.appendChild(sum);
      const body = document.createElement('div');
      body.className = 'dg-card-body';
      det.appendChild(body);
      parent.appendChild(det);
      return body;
    }
    const card = document.createElement('div');
    card.className = 'dg-card';
    const head = document.createElement('div');
    head.className = 'dg-sec-title';
    head.textContent = title;
    card.appendChild(head);
    parent.appendChild(card);
    return card;
  }

  private buildLabDrawer(): void {
    const d = this.labDrawer;

    // Header + Mobile Scroll Lock toggle
    const labBar = document.createElement('div');
    labBar.className = 'dg-lab-head';
    const labTitle = document.createElement('span');
    labTitle.className = 'dg-sec-title';
    labTitle.textContent = 'Experiment Lab';

    const lockBtn = document.createElement('button');
    lockBtn.type = 'button';
    lockBtn.className = 'dg-chip dg-lock-btn';
    lockBtn.textContent = '🔓 Sliders Active';
    lockBtn.title = 'Lock sliders to scroll effortlessly on touchscreens';
    lockBtn.addEventListener('click', () => {
      const locked = d.classList.toggle('dg-scroll-lock');
      lockBtn.classList.toggle('active', locked);
      lockBtn.textContent = locked ? '🔒 Scroll Lock' : '🔓 Sliders Active';
    });
    labBar.append(labTitle, lockBtn);
    d.appendChild(labBar);

    // 1. New World & Population (at the very top!)
    const worldCard = this.makeCard(d, 'New World & Population');

    const seedRow = document.createElement('div');
    seedRow.className = 'dg-seed-row';
    this.seedInput = document.createElement('input');
    this.seedInput.type = 'number';
    this.seedInput.className = 'dg-input';
    this.seedInput.value = String(this.seed);
    this.seedInput.ariaLabel = 'World Seed';

    const randBtn = document.createElement('button');
    randBtn.type = 'button';
    randBtn.className = 'dg-btn';
    randBtn.textContent = '🎲';
    randBtn.title = 'Random Seed';
    randBtn.addEventListener('click', () => {
      this.seed = Math.floor(1 + Math.random() * 999999);
      this.seedInput.value = String(this.seed);
      this.cb.onResetWorld(this.seed, { ...this.params });
    });

    const regenBtn = document.createElement('button');
    regenBtn.type = 'button';
    regenBtn.className = 'dg-btn dg-btn-primary';
    regenBtn.textContent = 'New World';
    regenBtn.addEventListener('click', () => {
      const parsed = parseInt(this.seedInput.value, 10);
      this.seed = Number.isFinite(parsed) && parsed > 0 ? parsed : 1337;
      this.cb.onResetWorld(this.seed, { ...this.params });
    });
    seedRow.append(this.seedInput, randBtn, regenBtn);
    worldCard.appendChild(seedRow);

    const selRow = document.createElement('div');
    selRow.className = 'dg-btn-grid';

    this.gridSelect = document.createElement('select');
    this.gridSelect.className = 'dg-select';
    for (const sz of [512, 768, 1024] as GridSize[]) {
      const opt = document.createElement('option');
      opt.value = String(sz);
      opt.textContent = `${sz}×${sz} Grid`;
      if (sz === this.params.gridSize) opt.selected = true;
      this.gridSelect.appendChild(opt);
    }
    this.gridSelect.addEventListener('change', () => {
      this.params.gridSize = Number(this.gridSelect.value) as GridSize;
    });

    this.waterSelect = document.createElement('select');
    this.waterSelect.className = 'dg-select';
    WATER_STYLE_NAMES.forEach((name, idx) => {
      const opt = document.createElement('option');
      opt.value = String(idx);
      opt.textContent = name;
      if (idx === this.params.waterStyle) opt.selected = true;
      this.waterSelect.appendChild(opt);
    });
    this.waterSelect.addEventListener('change', () => {
      this.params.waterStyle = Number(this.waterSelect.value) as WaterStyle;
    });

    selRow.append(this.gridSelect, this.waterSelect);
    worldCard.appendChild(selRow);

    // World mode: Classic (default) or Open World. Only edits this.params;
    // the "New World" button applies it through onResetWorld.
    const modeRow = document.createElement('div');
    modeRow.className = 'dg-mode-row';

    this.worldModeSelect = document.createElement('select');
    this.worldModeSelect.className = 'dg-select';
    this.worldModeSelect.ariaLabel = 'World mode';
    for (const [value, text] of [['classic', 'World: Classic'], ['open', 'World: Open World']] as const) {
      const opt = document.createElement('option');
      opt.value = value;
      opt.textContent = text;
      this.worldModeSelect.appendChild(opt);
    }
    this.worldModeSelect.addEventListener('change', () => {
      if (this.worldModeSelect.value === 'open') {
        if (this.params.worldMode !== 'open') this.classicGridSize = this.params.gridSize;
        this.params.worldMode = 'open';
        this.params.worldRegions = this.params.worldRegions ?? 16;
        this.params.gridSize = 1024;
      } else {
        if (this.classicGridSize !== null) this.params.gridSize = this.classicGridSize;
        this.classicGridSize = null;
        delete this.params.worldMode;
        delete this.params.worldRegions;
        delete this.params.regionX;
        delete this.params.regionY;
      }
      this.applyWorldModeUi();
    });

    this.regionsSelect = document.createElement('select');
    this.regionsSelect.className = 'dg-select';
    this.regionsSelect.ariaLabel = 'Open World regions';
    for (const n of [4, 8, 16, 32, 64]) {
      const opt = document.createElement('option');
      opt.value = String(n);
      opt.textContent = `${n}×${n} Regions`;
      this.regionsSelect.appendChild(opt);
    }
    this.regionsSelect.addEventListener('change', () => {
      const n = Number(this.regionsSelect.value);
      this.params.worldRegions = n;
      if (this.params.regionX !== undefined) this.params.regionX = Math.min(this.params.regionX, n - 1);
      if (this.params.regionY !== undefined) this.params.regionY = Math.min(this.params.regionY, n - 1);
    });

    this.worldMapBtn = document.createElement('button');
    this.worldMapBtn.type = 'button';
    this.worldMapBtn.className = 'dg-btn dg-world-map-btn';
    this.worldMapBtn.textContent = 'World Map';
    this.worldMapBtn.addEventListener('click', () => this.cb.onOpenWorldMap?.());

    modeRow.append(this.worldModeSelect, this.regionsSelect, this.worldMapBtn);
    worldCard.appendChild(modeRow);
    this.applyWorldModeUi();

    this.addSlider(worldCard, 'initialHumans', 'Init Humans', 0, 80000, 500, (v) => v.toLocaleString());
    this.addSlider(worldCard, 'initialZombies', 'Init Zombies', 0, 150000, 1000, (v) => v.toLocaleString());
    this.addSlider(worldCard, 'initialAnimals', 'Init Animals', 0, 30000, 500, (v) => v.toLocaleString());

    // 2. High-Impact Settings
    const hiCard = this.makeCard(d, 'High-Impact Rules');
    this.addSlider(hiCard, 'cooperationBias', 'PD Coop Bias', 0, 1.0, 0.05, (v) => `${Math.round(v * 100)}%`);
    this.addSlider(hiCard, 'banditry', 'Banditry %', 0, 1.0, 0.05, (v) => `${Math.round(v * 100)}%`);
    this.addSlider(hiCard, 'wealthBanditry', 'Wealth → Banditry', 0, 2.0, 0.05, (v) => `${v.toFixed(2)}x`);
    this.addSlider(hiCard, 'zombieSpeed', 'Zombie Speed', 0.1, 1.0, 0.02, (v) => v.toFixed(2));
    this.addSlider(hiCard, 'humanSpeed', 'Human Speed', 0.2, 1.0, 0.02, (v) => v.toFixed(2));
    this.addSlider(hiCard, 'infectionChance', 'Infection %', 0, 1.0, 0.05, (v) => `${Math.round(v * 100)}%`);
    this.addSlider(hiCard, 'settlementGrowth', 'Society Growth', 0.2, 2.5, 0.1, (v) => `${v.toFixed(1)}x`);
    this.addSlider(hiCard, 'seasonStrength', 'Seasons (0=Off)', 0, 2.0, 0.1, (v) => (v < 0.05 ? 'Off' : `${v.toFixed(1)}x`));
    this.addSlider(hiCard, 'warIntensity', 'War Intensity', 0, 2.0, 0.1, (v) => (v < 0.05 ? 'Peace' : `${v.toFixed(1)}x`));

    // 3. Scenarios
    const scCard = this.makeCard(d, 'Scenarios', true, window.innerWidth >= 840);
    const pGrid = document.createElement('div');
    pGrid.className = 'dg-btn-grid';
    for (const p of PRESETS) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'dg-chip';
      b.textContent = p.label;
      b.title = p.description;
      b.addEventListener('click', () => {
        this.syncParams(p.params);
        this.cb.onPresetSelect(p.id);
      });
      pGrid.appendChild(b);
    }
    scCard.appendChild(pGrid);

    // 4. Map Overlay & Paint Tools
    const ovCard = this.makeCard(d, 'Map Overlay & Tools', true, true);
    const oGrid = document.createElement('div');
    oGrid.className = 'dg-btn-grid';
    const overlays: [OverlayMode, string][] = [
      [0, 'Standard'],
      [1, 'Territory'],
      [2, 'Loot'],
      [3, 'Noise'],
      [4, 'Topography'],
      [5, 'Nations'],
      [6, 'Water'],
      [7, 'Industry'],
    ];
    for (const [mode, label] of overlays) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'dg-chip' + (mode === this.activeOverlay ? ' active' : '');
      b.textContent = label;
      b.addEventListener('click', () => {
        this.activeOverlay = mode;
        for (const [m, btn] of this.overlayBtns) btn.classList.toggle('active', m === mode);
        this.cb.onOverlayChange(mode);
      });
      this.overlayBtns.set(mode, b);
      oGrid.appendChild(b);
    }
    ovCard.appendChild(oGrid);

    const bGrid = document.createElement('div');
    bGrid.className = 'dg-btn-grid';
    const brushes: [BrushTool, string][] = [
      ['inspect', 'Inspect'],
      ['zombies', '+Zombies'],
      ['humans', '+Humans'],
      ['animals', '+Animals'],
      ['airdrop', 'Airdrop'],
      ['clear', 'Clear'],
      ['wildfire', '🔥 Fire'],
      ['extinguish', '💧 Extinguish'],
      ['flood', '🌊 Flood'],
      ['quake', '🌋 Quake'],
      ['plague', '☣ Plague'],
      ['drought', '☀ Drought'],
      ['zone-city', '🏙 City'],
      ['zone-military', '🪖 Military'],
      ['zone-farm', '🌾 Farm'],
      ['zone-industrial', '🏭 Industry'],
    ];
    for (const [tool, label] of brushes) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'dg-chip' + (tool === this.activeBrush ? ' active' : '');
      b.textContent = label;
      b.addEventListener('click', () => {
        this.activeBrush = tool;
        for (const [t, btn] of this.brushBtns) btn.classList.toggle('active', t === tool);
        this.cb.onBrushChange(tool, this.brushRadius, this.brushCount);
      });
      this.brushBtns.set(tool, b);
      bGrid.appendChild(b);
    }
    ovCard.appendChild(bGrid);

    this.addLocalSlider(ovCard, 'Brush Radius', 3, 45, 1, this.brushRadius, (v) => `${v}t`, (v) => {
      this.brushRadius = v;
      this.cb.onBrushChange(this.activeBrush, this.brushRadius, this.brushCount);
    });
    this.addLocalSlider(ovCard, 'Brush Density', 10, 800, 10, this.brushCount, (v) => `${v}`, (v) => {
      this.brushCount = v;
      this.cb.onBrushChange(this.activeBrush, this.brushRadius, this.brushCount);
    });

    // 5. Advanced Rules (collapsible, closed on mobile by default)
    const advCard = this.makeCard(d, 'Advanced Simulation Rules', true, window.innerWidth >= 840);
    this.addSlider(advCard, 'animalSpeed', 'Animal Speed', 0.2, 1.0, 0.02, (v) => v.toFixed(2));
    this.addSlider(advCard, 'hungerRate', 'Hunger Drain', 0.2, 2.5, 0.1, (v) => `${v.toFixed(1)}x`);
    this.addSlider(advCard, 'thirstRate', 'Thirst Drain', 0.2, 2.5, 0.1, (v) => `${v.toFixed(1)}x`);
    this.addSlider(advCard, 'lootRespawnRate', 'Loot Respawn', 0, 2.5, 0.1, (v) => `${v.toFixed(1)}x`);
    this.addSlider(advCard, 'hordeHearing', 'Noise Hearing', 0.2, 2.5, 0.1, (v) => `${v.toFixed(1)}x`);
    this.addSlider(advCard, 'cityDensity', 'City Density', 0.4, 1.8, 0.1, (v) => `${v.toFixed(1)}x`);
    this.addSlider(advCard, 'roadDecayRate', 'Road Decay', 0, 1.5, 0.05, (v) => `${v.toFixed(2)}x`);
    this.addSlider(advCard, 'roadBuildCost', 'Road Cost', 0.25, 2.5, 0.05, (v) => `${v.toFixed(2)}x`);
    this.addSlider(advCard, 'waterFlowRate', 'Water Flow', 0, 2.0, 0.05, (v) => `${v.toFixed(2)}x`);
    this.addSlider(advCard, 'disasterRate', 'Disaster Rate', 0, 2.0, 0.05, (v) => `${v.toFixed(2)}x`);
    this.addSlider(advCard, 'fireSpreadRate', 'Fire Spread', 0, 1.5, 0.05, (v) => `${v.toFixed(2)}x`);
    this.addSlider(advCard, 'geneticMutationRate', 'Gene Mutation', 0, 0.5, 0.02, (v) => `${Math.round(v * 100)}%`);
    this.addSlider(advCard, 'birthRate', 'Birth Rate', 0, 2.5, 0.1, (v) => `${v.toFixed(1)}x`);
    this.addSlider(advCard, 'zombieMigration', 'Edge Migration', 0, 1.0, 0.05, (v) => `${v.toFixed(2)}x`);

    // 6. Save / Export Scenarios
    const ioCard = this.makeCard(d, 'Save / Export Scenarios', true, false);
    const saveRow = document.createElement('div');
    saveRow.className = 'dg-seed-row';
    this.scenarioNameInput = document.createElement('input');
    this.scenarioNameInput.type = 'text';
    this.scenarioNameInput.className = 'dg-input';
    this.scenarioNameInput.placeholder = 'Scenario name...';

    const saveBtn = document.createElement('button');
    saveBtn.type = 'button';
    saveBtn.className = 'dg-btn';
    saveBtn.textContent = 'Save';
    saveBtn.addEventListener('click', () => {
      const list = saveScenario(this.scenarioNameInput.value, this.seed, this.params);
      this.scenarioNameInput.value = '';
      this.renderSavedList(list);
    });
    saveRow.append(this.scenarioNameInput, saveBtn);
    ioCard.appendChild(saveRow);

    const ioRow = document.createElement('div');
    ioRow.className = 'dg-btn-grid';

    const exportBtn = document.createElement('button');
    exportBtn.type = 'button';
    exportBtn.className = 'dg-chip';
    exportBtn.textContent = 'Export JSON';
    exportBtn.addEventListener('click', () => {
      const json = exportScenarioJson(this.scenarioNameInput.value || 'Dead Grid Scenario', this.seed, this.params);
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `dead-grid-scenario-${this.seed}.json`;
      a.click();
      URL.revokeObjectURL(url);
    });

    const importFile = document.createElement('input');
    importFile.type = 'file';
    importFile.accept = '.json,application/json';
    importFile.style.display = 'none';
    importFile.addEventListener('change', async () => {
      const file = importFile.files?.[0];
      if (!file) return;
      try {
        const text = await file.text();
        const imported = importScenarioJson(text);
        this.seed = imported.seed;
        this.seedInput.value = String(this.seed);
        this.syncParams(imported.params);
        this.cb.onResetWorld(this.seed, { ...this.params });
      } catch (err) {
        console.error('Scenario import failed:', err);
      }
      importFile.value = '';
    });

    const importBtn = document.createElement('button');
    importBtn.type = 'button';
    importBtn.className = 'dg-chip';
    importBtn.textContent = 'Import JSON';
    importBtn.addEventListener('click', () => importFile.click());

    ioRow.append(exportBtn, importBtn, importFile);
    ioCard.appendChild(ioRow);

    this.savedListEl = document.createElement('div');
    this.savedListEl.className = 'dg-saved-list';
    ioCard.appendChild(this.savedListEl);
    this.renderSavedList(loadSavedScenarios());
  }

  private renderSavedList(list: SavedScenario[]): void {
    this.savedListEl.innerHTML = '';
    for (const sc of list) {
      const row = document.createElement('div');
      row.className = 'dg-saved-row';
      const loadBtn = document.createElement('button');
      loadBtn.type = 'button';
      loadBtn.className = 'dg-chip dg-saved-load';
      loadBtn.textContent = `${sc.name} (${sc.params.gridSize})`;
      loadBtn.addEventListener('click', () => {
        this.seed = sc.seed;
        this.seedInput.value = String(sc.seed);
        this.syncParams(sc.params);
        this.cb.onResetWorld(this.seed, { ...this.params });
      });
      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'dg-chip';
      delBtn.textContent = '✕';
      delBtn.addEventListener('click', () => {
        this.renderSavedList(deleteScenario(sc.id));
      });
      row.append(loadBtn, delBtn);
      this.savedListEl.appendChild(row);
    }
  }

  private bindTouchScrollGuard(
    input: HTMLInputElement,
    val: HTMLSpanElement,
    fmt: (v: number) => string,
    onCommit: (num: number) => void,
  ): void {
    let startX = 0;
    let startY = 0;
    let startVal = input.value;
    let scrollGuarded = false;

    input.addEventListener(
      'touchstart',
      (e) => {
        const t = e.touches[0];
        if (!t) return;
        startX = t.clientX;
        startY = t.clientY;
        startVal = input.value;
        scrollGuarded = false;
      },
      { passive: true },
    );

    input.addEventListener(
      'touchmove',
      (e) => {
        const t = e.touches[0];
        if (!t) return;
        const dx = Math.abs(t.clientX - startX);
        const dy = Math.abs(t.clientY - startY);
        if (dy > 6 && dy > dx * 1.1) {
          scrollGuarded = true;
          if (input.value !== startVal) {
            input.value = startVal;
            const restored = parseFloat(startVal);
            val.textContent = fmt(restored);
            onCommit(restored);
          }
        }
      },
      { passive: true },
    );

    input.addEventListener('input', () => {
      if (scrollGuarded) {
        input.value = startVal;
        return;
      }
      const num = parseFloat(input.value);
      val.textContent = fmt(num);
      onCommit(num);
    });
  }

  private addLocalSlider(
    parent: HTMLElement,
    label: string,
    min: number,
    max: number,
    step: number,
    initial: number,
    fmt: (v: number) => string,
    onChange: (v: number) => void,
  ): void {
    const wrap = document.createElement('label');
    wrap.className = 'dg-slider';
    const top = document.createElement('div');
    top.className = 'dg-slider-top';
    const lbl = document.createElement('span');
    lbl.textContent = label;
    const val = document.createElement('span');
    val.className = 'dg-slider-val';
    val.textContent = fmt(initial);
    top.append(lbl, val);

    const input = document.createElement('input');
    input.type = 'range';
    input.min = String(min);
    input.max = String(max);
    input.step = String(step);
    input.value = String(initial);
    this.bindTouchScrollGuard(input, val, fmt, onChange);
    wrap.append(top, input);
    parent.appendChild(wrap);
  }

  private addSlider(
    parent: HTMLElement,
    key: keyof SimParams,
    label: string,
    min: number,
    max: number,
    step: number,
    fmt: (v: number) => string,
  ): void {
    const wrap = document.createElement('label');
    wrap.className = 'dg-slider';
    const top = document.createElement('div');
    top.className = 'dg-slider-top';
    const lbl = document.createElement('span');
    lbl.textContent = label;
    const val = document.createElement('span');
    val.className = 'dg-slider-val';
    val.textContent = fmt(this.params[key] as number);
    top.append(lbl, val);

    const input = document.createElement('input');
    input.type = 'range';
    input.min = String(min);
    input.max = String(max);
    input.step = String(step);
    input.value = String(this.params[key]);
    this.bindTouchScrollGuard(input, val, fmt, (num) => {
      (this.params[key] as number) = num;
      this.cb.onParamsChange({ ...this.params });
    });

    wrap.append(top, input);
    parent.appendChild(wrap);
    this.sliderInputs.set(key, { input, val, fmt });
  }

  updateStats(stats: SimStats, history: HistorySample[]): void {
    this.lastHistory = history;
    const seaIcons = ['🌸', '☀️', '🍂', '❄️'];
    const seaPill = this.params.seasonStrength > 0.01
      ? `<span class="dg-stat">${seaIcons[stats.season] ?? '🌸'} <b>${SEASON_NAMES[stats.season] ?? 'Spring'}</b></span>`
      : '';
    this.statsEl.innerHTML = `
      <span class="dg-stat"><b>Day ${stats.day}</b> <small>t:${stats.tick}</small></span>
      ${seaPill}
      <span class="dg-stat dg-s">Hum <b>${stats.humans.toLocaleString()}</b> <small>(${stats.children} kids)</small></span>
      <span class="dg-stat dg-z">Zomb <b>${stats.zombies.toLocaleString()}</b></span>
      <span class="dg-stat dg-a">Wild <b>${stats.animals.toLocaleString()}</b></span>
      <span class="dg-stat dg-f">Soc <b>${stats.settlements}</b> · Bases <b>${stats.stashes + stats.groupBases}</b> · Rep <b>${stats.republics}</b></span>
      <span class="dg-stat dg-i">Car <b>${stats.caravansActive}</b> · Wars <b>${stats.warsActive}</b></span>
    `;
    this.drawSparkline(history);
    if (this.graphsModal.classList.contains('open')) {
      this.drawHistoricalGraph(history);
    }
  }

  appendEvents(events: SimEvent[]): void {
    if (events.length === 0) return;
    for (const ev of events) {
      const row = document.createElement('div');
      row.className = 'dg-ev';
      row.textContent = ev.text;
      this.eventLogEl.prepend(row);
    }
    while (this.eventLogEl.children.length > 40) {
      this.eventLogEl.lastElementChild?.remove();
    }
  }

  showInspection(
    tile: TileInspection | null,
    agent: AgentInspection | null,
    factions: FactionInfo[],
    republics: RepublicInfo[] = [],
  ): void {
    if (!tile && !agent) {
      this.inspectorCard.classList.remove('open');
      return;
    }
    this.inspectorCard.classList.add('open');
    const facMap = new Map<number, FactionInfo>();
    for (const f of factions) facMap.set(f.id, f);
    const repMap = new Map<number, RepublicInfo>();
    for (const r of republics) repMap.set(r.id, r);

    const lines: string[] = [];
    if (agent) {
      const f = agent.socialName === 'Society' ? facMap.get(agent.groupId) : undefined;
      const rep = f && f.republicId >= 0 ? repMap.get(f.republicId) : undefined;
      lines.push(
        `<div class="dg-ins-head"><strong>${agent.kind.toUpperCase()} · ${agent.subkindName}</strong><span>#${agent.index}</span></div>`,
        `<div>State: <b>${agent.stateName}</b> · Social: <b>${agent.socialName}${agent.socialName === 'Small Group' ? ` #${agent.groupId}` : ''}</b> · HP: <b>${agent.hp}</b></div>`,
      );
      if (agent.kind === 'human') {
        const adaptStr = agent.adaptTrust >= 0 ? `+${agent.adaptTrust}` : `${agent.adaptTrust}`;
        const growthPct = Math.min(100, Math.round((agent.age / CHILD_MATURITY_AGE) * 100));
        const ageLabel = agent.isChild ? `Child · ${growthPct}% grown` : `Adult (age ${agent.age})`;
        const baseLabel = agent.homeBaseId >= 0 ? `#${agent.homeBaseId}` : 'None';
        lines.push(
          `<div>Life: <b>${ageLabel}</b> · Home Base: <b>${baseLabel}</b></div>`,
          `<div>Demands: Hunger <b>${agent.hunger}</b> · Thirst <b>${agent.thirst}</b> · Inf <b>${agent.infection > 0 ? `${Math.round((agent.infection / 250) * 100)}%` : '0%'}</b></div>`,
          `<div>Inv: Food <b>${agent.food}</b> · Water <b>${agent.water}</b> · Gear <b>${agent.gear}</b> · Meds <b>${agent.meds}</b> · Mats <b>${agent.mats}</b></div>`,
          `<div>Personality: Coop <b>${agent.coop}</b> · Brave <b>${agent.brave}</b> · Greed <b>${agent.greed}</b> · Trust <b>${agent.trust}</b> · Rep <b>${agent.rep}</b></div>`,
          `<div>PD Strategy: <b>${agent.strategyName}</b> · Adapt Trust: <b>${adaptStr}</b> · Betrayals: <b>${agent.recentBetrayals}</b></div>`,
          `<div>Society: <b style="color:${f ? f.colorCss : '#8b949e'}">${f ? f.name : 'None'}</b>${rep ? ` · Republic: <b style="color:${rep.colorCss}">${rep.name}</b>` : ''}</div>`,
        );
      }
    }
    if (tile) {
      const f = tile.claimFactionId >= 0 ? facMap.get(tile.claimFactionId) : undefined;
      const rep = f && f.republicId >= 0 ? repMap.get(f.republicId) : undefined;
      const condLabel = tile.tileType === 7
        ? ` · Road Cond <b>${tile.roadCond >= 200 ? 'Pristine' : tile.roadCond >= 80 ? 'Worn' : 'Reclaiming'} (${tile.roadCond})</b>`
        : '';
      lines.push(
        `<div class="dg-ins-tile">Tile (${tile.x}, ${tile.y}): <b>${tile.tileName}</b> · Elev <b>${tile.elevation}</b>${condLabel}</div>`,
        `<div>Water: <b>${tile.waterDepth}</b> · Fire: <b>${tile.fireHeat}</b> · Food: <b>${tile.food}</b> · Gear: <b>${tile.gear}</b> · Noise: <b>${tile.scent}</b></div>`,
      );
      if (f) {
        lines.push(
          `<div>Claim: <b style="color:${f.colorCss}">${f.name}</b> (${TIER_NAMES[f.level] ?? 'Camp'}, ${ETHOS_NAMES[f.ethos] ?? 'Coop'}, Pop ${f.pop})${rep ? ` · <b>${rep.name}</b>` : ''}</div>`,
        );
      }
      if (tile.base) {
        const b = tile.base;
        const ownerStr = b.abandoned ? 'Abandoned' : (b.kind === 3 ? `Group #${b.ownerId} (${b.pop})` : `Owner #${b.ownerId}`);
        lines.push(
          `<div>Base: <b>${b.kindName} #${b.id}</b> (${ownerStr}, HP ${b.hp}) · F:${b.food} W:${b.water} G:${b.gear} M:${b.mats}</div>`,
        );
      }
    }
    this.inspectorCard.innerHTML = lines.join('');
  }

  private drawSparkline(history: HistorySample[]): void {
    const ctx = this.sparkCanvas.getContext('2d');
    if (!ctx || history.length < 2) return;
    const w = this.sparkCanvas.width;
    const h = this.sparkCanvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#0d1117';
    ctx.fillRect(0, 0, w, h);

    let maxPop = 100;
    for (const s of history) {
      if (s.humans > maxPop) maxPop = s.humans;
      if (s.zombies > maxPop) maxPop = s.zombies;
      if (s.animals > maxPop) maxPop = s.animals;
    }

    const drawSeries = (color: string, pick: (s: HistorySample) => number) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let i = 0; i < history.length; i++) {
        const x = (i / (history.length - 1)) * (w - 4) + 2;
        const y = h - 4 - (pick(history[i]) / maxPop) * (h - 10);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    };

    drawSeries('#e5534b', (s) => s.zombies);
    drawSeries('#539bf5', (s) => s.humans);
    drawSeries('#e0b852', (s) => s.animals);
  }

  private drawHistoricalGraph(history: HistorySample[]): void {
    const ctx = this.graphCanvas.getContext('2d');
    if (!ctx) return;
    const w = this.graphCanvas.width;
    const h = this.graphCanvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#0d1117';
    ctx.fillRect(0, 0, w, h);

    if (history.length < 2) {
      this.graphLegendEl.innerHTML = '<span>Collecting simulation history...</span>';
      this.graphReadoutEl.textContent = '';
      return;
    }

    interface Series { label: string; color: string; pick: (s: HistorySample) => number }
    const seriesMap: Record<GraphTab, Series[]> = {
      populations: [
        { label: 'Zombies', color: '#e5534b', pick: (s) => s.zombies },
        { label: 'Humans', color: '#539bf5', pick: (s) => s.humans },
        { label: 'Children', color: '#9be9a8', pick: (s) => s.children },
        { label: 'Wild Animals', color: '#e0b852', pick: (s) => s.animals },
      ],
      social: [
        { label: 'Solo Humans', color: '#c9d1d9', pick: (s) => s.soloHumans },
        { label: 'Small Group Humans', color: '#a8d8ff', pick: (s) => s.groupHumans },
        { label: 'Society Humans', color: '#57ab5a', pick: (s) => s.societyHumans },
        { label: 'Solo Stashes/Hideouts', color: '#e88848', pick: (s) => s.stashes },
        { label: 'Group Bases', color: '#50e0c8', pick: (s) => s.groupBases },
        { label: 'Zombie Alphas', color: '#e83890', pick: (s) => s.zombiePacks },
      ],
      pd: [
        { label: 'Cooperations', color: '#57ab5a', pick: (s) => s.pdCoops },
        { label: 'Defections', color: '#e5534b', pick: (s) => s.pdDefects },
        { label: 'Mutual Coops', color: '#539bf5', pick: (s) => s.pdMutualCoop },
        { label: 'Betrayals', color: '#d6d63f', pick: (s) => s.pdBetrayals },
      ],
      genetics: [
        { label: 'Altruist / Gen-TFT', color: '#57ab5a', pick: (s) => s.stratCoop },
        { label: 'Reciprocal (TFT/Pavlov)', color: '#539bf5', pick: (s) => s.stratRecip },
        { label: 'Hawk (Grudger/Opp)', color: '#e5534b', pick: (s) => s.stratDefect },
        { label: 'Active Fires', color: '#ff8c42', pick: (s) => s.activeFires },
      ],
      resources: [
        { label: 'Avg Food', color: '#57ab5a', pick: (s) => s.avgFood },
        { label: 'Avg Water', color: '#539bf5', pick: (s) => s.avgWater },
        { label: 'Avg Gear', color: '#e0b852', pick: (s) => s.avgGear },
      ],
      nations: [
        { label: 'Territory Tiles', color: '#57ab5a', pick: (s) => s.territoryTiles },
        { label: 'Road Tiles', color: '#c9d1d9', pick: (s) => s.roadTiles },
        { label: 'Industry Tiers ×50', color: '#ff9f43', pick: (s) => (s.indWater + s.indWorkshops + s.indClinics + s.indGenerators + s.indNextTier) * 50 },
        { label: 'Caravans ×20', color: '#ffd33d', pick: (s) => s.caravansCompleted * 20 },
      ],
    };

    const list = seriesMap[this.activeGraphTab];
    let maxVal = 10;
    for (const s of history) {
      for (const ser of list) {
        const v = ser.pick(s);
        if (v > maxVal) maxVal = v;
      }
    }

    const padL = 48;
    const padR = 14;
    const padT = 14;
    const padB = 24;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;

    // Grid lines & Y labels
    ctx.strokeStyle = '#21262d';
    ctx.fillStyle = '#8b949e';
    ctx.font = '11px ui-sans-serif, system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (let i = 0; i <= 4; i++) {
      const y = padT + (plotH * i) / 4;
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(w - padR, y);
      ctx.stroke();
      const labelVal = Math.round(maxVal * (1 - i / 4));
      ctx.fillText(labelVal.toLocaleString(), padL - 6, y);
    }

    for (const ser of list) {
      ctx.strokeStyle = ser.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < history.length; i++) {
        const x = padL + (i / (history.length - 1)) * plotW;
        const y = padT + plotH - (ser.pick(history[i]) / maxVal) * plotH;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    const idx = this.graphScrubIdx !== null
      ? Math.max(0, Math.min(history.length - 1, this.graphScrubIdx))
      : history.length - 1;
    const sx = padL + (idx / (history.length - 1)) * plotW;
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(sx, padT);
    ctx.lineTo(sx, padT + plotH);
    ctx.stroke();

    const sample = history[idx];
    this.graphLegendEl.innerHTML = list
      .map((ser) => `<span><i style="background:${ser.color}"></i>${ser.label}: <b>${ser.pick(sample).toLocaleString()}</b></span>`)
      .join('');
    this.graphReadoutEl.textContent = `Tick ${sample.tick} (Day ${sample.day}) · Societies: ${sample.settlements} · Republics: ${sample.republics} · Roads: ${sample.roadsBuilt} · Farms: ${sample.farmsBuilt} · Terraforms: ${sample.terraforms} · Disasters: ${sample.disasters}`;
  }

  private injectStyles(): void {
    if (document.getElementById('dg-styles')) return;
    const st = document.createElement('style');
    st.id = 'dg-styles';
    st.textContent = `
      .dg-root { position: fixed; inset: 0; pointer-events: none; font-size: 12px; font-family: Inter, ui-sans-serif, system-ui, -apple-system, sans-serif; }
      .dg-topbar {
        pointer-events: auto;
        display: flex; flex-wrap: wrap; align-items: center; gap: 6px;
        padding: calc(6px + env(safe-area-inset-top)) 12px 6px 12px;
        background: rgba(12, 16, 23, 0.88);
        border-bottom: 1px solid rgba(99, 125, 161, 0.25);
        backdrop-filter: blur(14px);
        box-shadow: 0 4px 20px rgba(0, 0, 0, 0.35);
      }
      .dg-brand { display: flex; align-items: baseline; gap: 6px; margin-right: 4px; }
      .dg-title { font-weight: 800; letter-spacing: 0.08em; color: #f0f6fc; font-size: 13px; }
      .dg-sub { font-size: 10px; color: #79c0ff; font-weight: 600; }
      .dg-stats { display: flex; flex-wrap: wrap; gap: 6px; flex: 1; min-width: 180px; }
      .dg-stat {
        color: #c9d1d9; white-space: nowrap;
        background: rgba(255, 255, 255, 0.04); padding: 3px 7px; border-radius: 6px;
        border: 1px solid rgba(255, 255, 255, 0.06);
      }
      .dg-stat.dg-s b { color: #58a6ff; }
      .dg-stat.dg-z b { color: #f85149; }
      .dg-stat.dg-a b { color: #e3b341; }
      .dg-stat.dg-i b { color: #d29922; }
      .dg-stat.dg-f b { color: #56d364; }
      .dg-controls { display: flex; flex-wrap: wrap; gap: 5px; }
      .dg-btn, .dg-chip {
        min-height: 44px; min-width: 44px; padding: 0 10px;
        background: rgba(24, 31, 42, 0.9); color: #e6edf3;
        border: 1px solid rgba(99, 125, 161, 0.28); border-radius: 8px;
        font: inherit; font-weight: 600; cursor: pointer;
        transition: border-color 0.15s, background 0.15s, transform 0.1s;
      }
      .dg-spd-btn { min-width: 38px; padding: 0 7px; font-size: 11px; }
      .dg-chip { min-height: 36px; font-size: 11px; padding: 4px 9px; }
      .dg-btn:hover, .dg-chip:hover { border-color: #58a6ff; background: rgba(34, 45, 62, 0.95); }
      .dg-btn:active, .dg-chip:active { transform: scale(0.98); }
      .dg-btn.active, .dg-chip.active { background: linear-gradient(135deg, #1f6feb, #388bfd); border-color: #79c0ff; color: #fff; }
      .dg-btn-primary { background: linear-gradient(135deg, #238636, #2ea043); border-color: #56d364; color: #fff; }
      .dg-btn-primary:hover { background: linear-gradient(135deg, #2ea043, #3fb950); border-color: #7ee787; }
      .dg-drawer {
        pointer-events: auto;
        position: fixed; top: 64px; bottom: calc(10px + env(safe-area-inset-bottom));
        width: 300px; max-width: 88vw;
        background: rgba(13, 18, 26, 0.88);
        border: 1px solid rgba(99, 125, 161, 0.25); border-radius: 12px;
        padding: 12px 22px 24px 12px;
        overflow-y: auto; overscroll-behavior: contain; -webkit-overflow-scrolling: touch; touch-action: pan-y;
        backdrop-filter: blur(14px);
        box-shadow: 0 12px 32px rgba(0, 0, 0, 0.45);
        display: none; flex-direction: column; gap: 10px;
        scrollbar-width: thin; scrollbar-color: rgba(88, 166, 255, 0.35) transparent;
      }
      .dg-drawer.open { display: flex; }
      .dg-drawer.dg-scroll-lock .dg-slider input[type="range"] { pointer-events: none; opacity: 0.55; }
      .dg-lab { left: 10px; }
      .dg-telemetry { right: 10px; width: 300px; padding: 12px; }
      .dg-lab-head { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
      .dg-lock-btn { min-height: 30px; padding: 2px 8px; font-size: 11px; }
      .dg-card {
        background: rgba(22, 29, 40, 0.72);
        border: 1px solid rgba(99, 125, 161, 0.2); border-radius: 10px;
        padding: 10px; display: flex; flex-direction: column; gap: 8px;
      }
      .dg-card-summary { cursor: pointer; list-style: none; display: flex; justify-content: space-between; align-items: center; }
      .dg-card-summary::after { content: '▾'; font-size: 11px; color: #8b949e; }
      details.dg-card:not([open]) .dg-card-summary::after { content: '▸'; }
      .dg-card-body { display: flex; flex-direction: column; gap: 8px; margin-top: 4px; }
      .dg-sec-title { font-weight: 700; font-size: 11px; text-transform: uppercase; letter-spacing: 0.07em; color: #8b949e; }
      .dg-btn-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 6px; }
      .dg-slider { display: flex; flex-direction: column; gap: 4px; touch-action: pan-y; }
      .dg-slider-top { display: flex; justify-content: space-between; color: #c9d1d9; font-size: 11px; }
      .dg-slider-val { color: #79c0ff; font-weight: 600; font-variant-numeric: tabular-nums; }
      .dg-slider input[type="range"] { width: 100%; accent-color: #58a6ff; height: 24px; margin: 0; cursor: pointer; }
      .dg-seed-row { display: flex; gap: 5px; align-items: center; }
      .dg-mode-row { display: flex; flex-wrap: wrap; gap: 6px; }
      .dg-mode-row > * { flex: 1 1 120px; min-width: 0; }
      .dg-world-map-btn { min-height: 44px; touch-action: manipulation; }
      .dg-input, .dg-select {
        flex: 1; min-width: 0; height: 40px; padding: 0 9px;
        background: rgba(11, 15, 22, 0.9); color: #e6edf3;
        border: 1px solid rgba(99, 125, 161, 0.3); border-radius: 8px;
        font: inherit;
      }
      .dg-saved-list { display: flex; flex-direction: column; gap: 4px; }
      .dg-saved-row { display: flex; gap: 4px; }
      .dg-saved-load { flex: 1; text-align: left; }
      .dg-spark { width: 100%; height: 96px; border: 1px solid rgba(99, 125, 161, 0.25); border-radius: 8px; }
      .dg-event-log { display: flex; flex-direction: column; gap: 5px; font-size: 11px; color: #c9d1d9; }
      .dg-ev { padding: 5px 8px; background: rgba(22, 29, 40, 0.85); border-radius: 6px; border-left: 2px solid #58a6ff; }
      .dg-inspector {
        pointer-events: auto;
        position: fixed; left: 50%; transform: translateX(-50%);
        bottom: calc(10px + env(safe-area-inset-bottom));
        min-width: 260px; max-width: 92vw;
        background: rgba(13, 18, 26, 0.92); border: 1px solid rgba(99, 125, 161, 0.3); border-radius: 10px;
        backdrop-filter: blur(12px);
        padding: 10px 14px; display: none; flex-direction: column; gap: 4px;
      }
      .dg-inspector.open { display: flex; }
      .dg-ins-head { display: flex; justify-content: space-between; color: #ffd33d; }
      .dg-ins-tile { color: #8b949e; margin-top: 2px; }
      .dg-help {
        pointer-events: auto; position: fixed; inset: 0;
        background: rgba(0, 0, 0, 0.72); backdrop-filter: blur(4px);
        display: none; align-items: center; justify-content: center; padding: 14px;
        z-index: 20;
      }
      .dg-help.open { display: flex; }
      .dg-help-card, .dg-graph-card {
        width: 100%; max-width: 440px; background: rgba(18, 24, 34, 0.96);
        border: 1px solid rgba(99, 125, 161, 0.3); border-radius: 12px;
        padding: 16px; color: #e6edf3; line-height: 1.45;
        box-shadow: 0 16px 40px rgba(0, 0, 0, 0.55);
      }
      .dg-graph-card { max-width: 740px; max-height: 90vh; overflow-y: auto; display: flex; flex-direction: column; gap: 10px; }
      .dg-graph-tabs { display: flex; flex-wrap: wrap; gap: 6px; }
      .dg-graph-canvas { width: 100%; height: auto; border: 1px solid rgba(99, 125, 161, 0.25); border-radius: 8px; cursor: crosshair; }
      .dg-graph-legend { display: flex; flex-wrap: wrap; gap: 12px; font-size: 12px; }
      .dg-graph-legend i { display: inline-block; width: 10px; height: 10px; border-radius: 2px; margin-right: 5px; }
      .dg-graph-readout { font-size: 11px; color: #8b949e; }
      .dg-help-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px; }
      @media (max-width: 720px) {
        .dg-drawer { top: 108px; width: 90vw; max-width: 90vw; }
      }
    `;
    document.head.appendChild(st);
  }
}
