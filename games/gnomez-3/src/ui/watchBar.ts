// The Watch mode control bar (E12.1): pause and speed buttons, skip buttons, a skip progress bar with Cancel, the clock,
// an online vote line and "Jump in".
export interface WatchBarHost {
  setSpeed(s: number): void;
  /** Skip this many world days. */
  skip(days: number): void;
  cancelSkip(): void;
  /** Leave Watch mode (back to the spawn screen). */
  jumpIn(): void;
  /** Open the chronicle (optional button). */
  openChronicle?(): void;
}

export interface WatchBarInfo {
  speed: number;
  skipping: boolean;
  progress01: number;
  day: number;
  hour: number;
  /** Online: text about a pending vote ("Waiting for 2 players"), or null. */
  voteText: string | null;
  /** False while a vote or a skip holds the button. */
  canJumpIn: boolean;
}

export interface WatchBar {
  readonly element: HTMLElement;
  update(info: WatchBarInfo): void;
  show(): void;
  hide(): void;
  dispose(): void;
}

const STYLE_ID = 'gz3-watchbar-style';
const CSS = `
#gz3-watchbar{position:fixed;left:0;right:0;bottom:0;z-index:30;display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:6px;
  padding:8px 8px calc(8px + env(safe-area-inset-bottom)) 8px;background:rgba(14,18,16,0.92);color:#e8efe4;font:13px system-ui,sans-serif;
  box-sizing:border-box;max-width:100vw;pointer-events:auto;touch-action:manipulation}
#gz3-watchbar .wb-group{display:flex;flex-wrap:wrap;gap:4px;align-items:center;justify-content:center}
#gz3-watchbar button{min-width:44px;min-height:44px;padding:0 10px;border:1px solid #4b5a48;border-radius:6px;background:#26302a;color:#e8efe4;font:inherit;cursor:pointer}
#gz3-watchbar button.active{background:#5d8a3a;border-color:#9ccf6f;color:#fff}
#gz3-watchbar button:disabled{opacity:.45;cursor:default}
#gz3-watchbar .wb-clock{min-width:96px;text-align:center;font-weight:600}
#gz3-watchbar .wb-vote{flex-basis:100%;text-align:center;color:#f2d87a}
#gz3-watchbar .wb-prog{display:flex;align-items:center;gap:6px;flex:1 1 160px;min-width:0}
#gz3-watchbar .wb-track{flex:1;height:12px;border-radius:6px;background:#26302a;overflow:hidden;min-width:60px}
#gz3-watchbar .wb-fill{height:100%;width:0;background:#9ccf6f}
`;
let styleInjected = false;

export function createWatchBar(ui: HTMLElement, host: WatchBarHost): WatchBar {
  if (!styleInjected && document.head) {
    const st = document.createElement('style');
    st.id = STYLE_ID;
    st.textContent = CSS;
    document.head.appendChild(st);
    styleInjected = true;
  }

  const element = document.createElement('div');
  element.id = 'gz3-watchbar';

  const mkBtn = (label: string, onClick: () => void, title = label): HTMLButtonElement => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    b.title = title;
    b.addEventListener('click', onClick);
    return b;
  };
  const mkGroup = (): HTMLElement => {
    const g = document.createElement('div');
    g.className = 'wb-group';
    return g;
  };

  // Speed group: Pause/Play then 1x 5x 15x 40x.
  const speedGroup = mkGroup();
  let lastSpeedNonZero = 1;
  let curSpeed = 1;
  const pauseBtn = mkBtn('Pause', () => host.setSpeed(curSpeed > 0 ? 0 : lastSpeedNonZero), 'Pause or resume');
  speedGroup.append(pauseBtn);
  const speedBtns: Array<{ s: number; btn: HTMLButtonElement }> = [];
  for (const s of [1, 5, 15, 40]) {
    const btn = mkBtn(`${s}x`, () => host.setSpeed(s), `${s} ticks per second`);
    speedBtns.push({ s, btn });
    speedGroup.append(btn);
  }

  // Skip group.
  const skipGroup = mkGroup();
  const skipBtns = [
    mkBtn('Skip 1 day', () => host.skip(1)),
    mkBtn('Skip 7 days', () => host.skip(7), 'Skip a week (one season)'),
    mkBtn('Skip 28 days', () => host.skip(28), 'Skip 28 days (one year)'),
  ];
  skipGroup.append(...skipBtns);

  // Progress row (only while skipping).
  const prog = document.createElement('div');
  prog.className = 'wb-prog';
  prog.style.display = 'none';
  const track = document.createElement('div');
  track.className = 'wb-track';
  const fill = document.createElement('div');
  fill.className = 'wb-fill';
  track.append(fill);
  const cancelBtn = mkBtn('Cancel', () => host.cancelSkip(), 'Cancel the skip');
  prog.append(track, cancelBtn);

  const clock = document.createElement('div');
  clock.className = 'wb-clock';
  clock.textContent = 'Day 0, 00:00';

  const vote = document.createElement('div');
  vote.className = 'wb-vote';
  vote.style.display = 'none';

  const tail = mkGroup();
  if (host.openChronicle) {
    const open = host.openChronicle.bind(host);
    tail.append(mkBtn('Chronicle', () => open()));
  }
  const jumpBtn = mkBtn('Jump in', () => host.jumpIn(), 'Return to the play view');
  tail.append(jumpBtn);

  element.append(clock, speedGroup, skipGroup, prog, vote, tail);
  ui.appendChild(element);

  // Last values written, so update() touches the DOM only on change.
  let lSpeed = Number.NaN;
  let lSkipping: boolean | null = null;
  let lProg = -1;
  let lClock = '';
  let lVote: string | null | undefined;
  let lCan: boolean | null = null;

  return {
    element,
    update(info) {
      if (info.speed !== lSpeed) {
        lSpeed = info.speed;
        curSpeed = info.speed;
        if (info.speed > 0) lastSpeedNonZero = info.speed;
        pauseBtn.textContent = info.speed > 0 ? 'Pause' : 'Play';
        for (const { s, btn } of speedBtns) btn.classList.toggle('active', info.speed > 0 && s === info.speed);
        pauseBtn.classList.toggle('active', info.speed <= 0);
      }
      if (info.skipping !== lSkipping) {
        lSkipping = info.skipping;
        prog.style.display = info.skipping ? 'flex' : 'none';
        for (const b of skipBtns) b.disabled = info.skipping;
      }
      const pct = Math.round(Math.max(0, Math.min(1, info.progress01)) * 100);
      if (pct !== lProg) {
        lProg = pct;
        fill.style.width = `${pct}%`;
      }
      const hh = String(Math.floor(info.hour) % 24).padStart(2, '0');
      const text = `Day ${info.day}, ${hh}:00`;
      if (text !== lClock) {
        lClock = text;
        clock.textContent = text;
      }
      if (info.voteText !== lVote) {
        lVote = info.voteText;
        vote.textContent = info.voteText ?? '';
        vote.style.display = info.voteText ? 'block' : 'none';
      }
      if (info.canJumpIn !== lCan) {
        lCan = info.canJumpIn;
        jumpBtn.disabled = !info.canJumpIn;
      }
    },
    show() { element.style.display = 'flex'; },
    hide() { element.style.display = 'none'; },
    dispose() { element.remove(); },
  };
}
