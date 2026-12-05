// The first-start walk-through: a bottom speech card from Big Dog, one line per step, Next / Skip (with a confirm).
// The pure step logic lives in flow.ts; this file is only the card and its input.
import { prefabIconElement } from '@lawn/prefabs';
import { Z } from '../ui/layers';
import { advance, askSkip, cancelSkip, confirmSkip, isDone, startFlow, type GuideFlow } from './flow';
import { setGuideWalkStarter, type GuideDeps } from './guideApp';
import { SKIP_CONFIRM, WALK_LINES, type GuideSet } from './guideText';

export interface GuideWalk {
  readonly active: boolean;
  start(set: GuideSet): void;
}

const CSS = `
#gta-guide-walk{position:fixed;left:0;right:0;bottom:0;z-index:${Z.cutscene};display:none;pointer-events:none;
padding:0 calc(env(safe-area-inset-right) + 8px) calc(env(safe-area-inset-bottom) + 8px) calc(env(safe-area-inset-left) + 8px);
box-sizing:border-box;font-family:system-ui,sans-serif;color:#fff;}
#gta-guide-walk.on{display:flex;justify-content:center;}
#gta-guide-walk .card{pointer-events:auto;width:100%;max-width:none;box-sizing:border-box;display:flex;align-items:center;gap:12px;
padding:12px;border-radius:16px;background:rgba(10,12,16,.92);border:2px solid rgba(255,210,63,.7);cursor:pointer;touch-action:manipulation;}
#gta-guide-walk .pic{flex:none;width:64px;height:64px;display:flex;align-items:center;justify-content:center;}
#gta-guide-walk .main{flex:1 1 auto;min-width:0;display:flex;flex-direction:column;gap:8px;}
#gta-guide-walk .line{font-size:15px;line-height:1.35;font-weight:600;overflow-wrap:anywhere;}
#gta-guide-walk .btns{display:flex;flex-wrap:wrap;gap:8px;justify-content:flex-end;}
#gta-guide-walk button{min-width:44px;min-height:44px;padding:0 16px;border-radius:10px;border:2px solid #ffd23f;background:rgba(255,210,63,.16);
color:#ffd23f;font:800 14px system-ui,sans-serif;cursor:pointer;touch-action:manipulation;}
#gta-guide-walk button.ghost{border-color:rgba(255,255,255,.5);background:rgba(16,18,24,.82);color:#fff;}
@media (min-aspect-ratio:1/1){#gta-guide-walk .card{max-width:560px;}}
`;

export function createGuideWalk(ui: HTMLElement, deps: GuideDeps): GuideWalk {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);

  const root = document.createElement('div');
  root.id = 'gta-guide-walk';
  const card = document.createElement('div');
  card.className = 'card';
  const pic = document.createElement('div');
  pic.className = 'pic';
  pic.append(prefabIconElement('giant-fetch-dog', '🐕', 64));
  const main = document.createElement('div');
  main.className = 'main';
  const lineEl = document.createElement('div');
  lineEl.className = 'line';
  const btns = document.createElement('div');
  btns.className = 'btns';
  main.append(lineEl, btns);
  card.append(pic, main);
  root.append(card);
  ui.appendChild(root);

  let flow: GuideFlow = { status: 'idle', step: 0, total: 0 };
  let lines: readonly string[] = [];
  let listening = false;

  const mkBtn = (label: string, onClick: () => void, ghost = false): HTMLButtonElement => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    if (ghost) b.className = 'ghost';
    b.addEventListener('click', (e) => { e.stopPropagation(); onClick(); });
    return b;
  };

  const update = (f: GuideFlow): void => {
    flow = f;
    if (isDone(flow)) { finish(); return; }
    render();
  };

  const render = (): void => {
    btns.replaceChildren();
    if (flow.status === 'confirm-skip') {
      lineEl.textContent = SKIP_CONFIRM.ask;
      btns.append(mkBtn(SKIP_CONFIRM.yes, () => update(confirmSkip(flow))),
        mkBtn(SKIP_CONFIRM.no, () => update(cancelSkip(flow)), true));
    } else {
      lineEl.textContent = lines[flow.step] ?? '';
      btns.append(mkBtn('Skip', () => update(askSkip(flow)), true), mkBtn('Next', () => update(advance(flow))));
    }
  };

  const onKey = (e: KeyboardEvent): void => {
    if (flow.status === 'confirm-skip') {
      if (e.code === 'Escape') { e.preventDefault(); e.stopPropagation(); update(cancelSkip(flow)); }
      return;
    }
    if (e.code === 'Escape') { e.preventDefault(); e.stopPropagation(); update(askSkip(flow)); return; }
    if (e.code === 'Enter' || e.code === 'Space') {
      e.preventDefault();
      e.stopPropagation();
      update(advance(flow));
    }
  };

  card.addEventListener('click', () => {
    if (flow.status === 'running') update(advance(flow));
  });

  function finish(): void {
    if (listening) { window.removeEventListener('keydown', onKey, true); listening = false; }
    root.classList.remove('on');
    flow = { ...flow, status: 'done' };
    deps.markDone();
  }

  const start = (set: GuideSet): void => {
    lines = WALK_LINES[set];
    if (lines.length === 0) return;
    flow = startFlow(lines.length);
    if (!listening) { window.addEventListener('keydown', onKey, true); listening = true; }
    root.classList.add('on');
    render();
  };

  setGuideWalkStarter(start);

  return {
    get active() { return root.classList.contains('on'); },
    start,
  };
}
