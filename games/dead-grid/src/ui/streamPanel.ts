// Open World streaming: a compact stats card showing the kernel window, chunk counts, store memory and the far-world population.
import type { StreamStats } from '../world/stream/types';

/** Compact count: `999`, `1k`, `1.2k`, `999.9k`, `1.3M`. Non-finite and negative values read as 0. */
export function formatCount(n: number): string {
  const v = Number.isFinite(n) ? Math.max(0, Math.round(n)) : 0;
  if (v < 1000) return String(v);
  if (v < 999_950) return `${Math.round(v / 100) / 10}k`;
  return `${Math.round(v / 100_000) / 10}M`;
}

/** The card's text lines for one stats sample. A `pending` sample adds a `Loading chunks...` line. */
export function formatStreamStats(s: StreamStats): string[] {
  const mb = (s.storeBytes / (1024 * 1024)).toFixed(1);
  const lines = [
    `Window ${s.originX},${s.originY} (world tile)`,
    `Shifts ${s.shifts}`,
    `Chunks: ${s.touchedChunks} touched, ${s.warmChunks} warm, ${s.awakeChunks} awake`,
    `Store ${mb} MB`,
    `Far world: ${formatCount(s.farHumans)} humans, ${formatCount(s.farZombies)} zombies, ${formatCount(s.farAnimals)} animals`,
  ];
  if (s.pending) lines.push('Loading chunks...');
  return lines;
}

const CARD_CSS = [
  'position: fixed',
  // Bottom-centre: clear of the top HUD rows and both side columns on desktop and phone.
  'bottom: calc(12px + env(safe-area-inset-bottom, 0px))',
  'left: 50%',
  'transform: translateX(-50%)',
  'max-width: min(280px, calc(100vw - 20px))',
  'pointer-events: none',
  'z-index: 5',
  'font-family: Inter, ui-sans-serif, system-ui, -apple-system, sans-serif',
  'font-size: 11px',
  'line-height: 1.4',
  'color: #d6e2f0',
  'background: rgba(12, 16, 23, 0.82)',
  'border: 1px solid rgba(88, 166, 255, 0.25)',
  'border-radius: 8px',
  'box-shadow: 0 8px 24px rgba(0, 0, 0, 0.4)',
  'backdrop-filter: blur(10px)',
  'display: flex',
  'flex-direction: column',
].join(';');

export class StreamPanel {
  private readonly card: HTMLDivElement;
  private readonly head: HTMLDivElement;
  private readonly collapseBtn: HTMLButtonElement;
  private readonly body: HTMLDivElement;
  private readonly statusEl: HTMLDivElement;
  private stats: StreamStats | null = null;
  private status: string | null = null;
  private collapsed = true; // starts collapsed so it never covers the HUD

  constructor(parent: HTMLElement) {
    this.card = document.createElement('div');
    this.card.className = 'dg-stream-panel';
    this.card.style.cssText = CARD_CSS;
    this.card.style.display = 'none';

    this.head = document.createElement('div');
    this.head.style.cssText = 'display: flex; align-items: center; justify-content: space-between; gap: 4px; padding: 0 4px 0 10px;';

    const title = document.createElement('span');
    title.textContent = 'World stream';
    title.style.cssText = 'font-weight: 600; letter-spacing: 0.02em; color: #8fbfff; font-size: 11px;';

    this.collapseBtn = document.createElement('button');
    this.collapseBtn.type = 'button';
    this.collapseBtn.className = 'dg-stream-toggle';
    this.collapseBtn.setAttribute('aria-label', 'Collapse world stream panel');
    this.collapseBtn.setAttribute('aria-expanded', 'true');
    this.collapseBtn.textContent = '▾';
    this.collapseBtn.style.cssText = [
      'pointer-events: auto',
      'width: 44px',
      'height: 44px',
      'margin: 0 -4px 0 0',
      'padding: 0',
      'border: 0',
      'background: transparent',
      'color: inherit',
      'font-size: 16px',
      'line-height: 1',
      'cursor: pointer',
    ].join(';');
    this.collapseBtn.addEventListener('click', () => this.setCollapsed(!this.collapsed));

    this.head.append(title, this.collapseBtn);

    this.body = document.createElement('div');
    this.body.style.cssText = 'padding: 0 10px 8px 10px; display: flex; flex-direction: column; gap: 2px; font-variant-numeric: tabular-nums;';

    this.statusEl = document.createElement('div');
    this.statusEl.style.cssText = 'padding: 0 10px 8px 10px; color: #ffd27a; font-weight: 600; display: none;';

    this.card.append(this.head, this.statusEl, this.body);
    parent.appendChild(this.card);
  }

  /** Renders a stats sample; `null` hides the stats lines (classic mode). */
  update(s: StreamStats | null): void {
    this.stats = s;
    this.body.replaceChildren();
    if (s) {
      for (const line of formatStreamStats(s)) {
        const row = document.createElement('div');
        row.textContent = line;
        if (line === 'Loading chunks...') row.style.color = '#ffd27a';
        this.body.appendChild(row);
      }
    }
    this.refresh();
  }

  /** A status line such as `Building world...`; `null` or an empty string clears it. */
  setStatus(text: string | null): void {
    this.status = text && text.length > 0 ? text : null;
    this.statusEl.textContent = this.status ?? '';
    this.statusEl.style.display = this.status === null ? 'none' : '';
    this.refresh();
  }

  private setCollapsed(collapsed: boolean): void {
    this.collapsed = collapsed;
    this.body.style.display = collapsed ? 'none' : '';
    this.collapseBtn.textContent = collapsed ? '▸' : '▾';
    this.collapseBtn.setAttribute('aria-expanded', String(!collapsed));
    this.collapseBtn.setAttribute('aria-label', collapsed ? 'Expand world stream panel' : 'Collapse world stream panel');
  }

  /** Visible only while there is something to show: stats (open world) or a status line. */
  private refresh(): void {
    const visible = this.stats !== null || this.status !== null;
    this.card.style.display = visible ? '' : 'none';
    this.body.style.display = this.collapsed || this.stats === null ? 'none' : '';
  }
}
