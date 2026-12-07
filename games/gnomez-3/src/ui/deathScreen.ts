// Death screen: this life, the epitaph, and the chronicle so far. Appended to the shared #ui element.
import { epitaph, summarise, type LifeRecord } from '../game/chronicle';

export interface DeathScreen { dispose(): void }

const STYLE_ID = 'gnomez-death-style';
const OVERLAY_ID = 'gnomez-death';

const CSS = `
#gnomez-death { position: fixed; inset: 0; z-index: 1000; pointer-events: auto; background: rgba(12, 14, 10, 0.92);
  display: flex; align-items: center; justify-content: center; box-sizing: border-box;
  padding: max(12px, env(safe-area-inset-top)) max(12px, env(safe-area-inset-right)) max(12px, env(safe-area-inset-bottom)) max(12px, env(safe-area-inset-left));
  font-family: system-ui, sans-serif; color: #e8e4d6; }
#gnomez-death .gd-panel { width: 100%; max-width: 560px; max-height: 100dvh; box-sizing: border-box; overflow: auto;
  display: flex; flex-direction: column; gap: 12px; }
#gnomez-death h1 { margin: 0; font-size: clamp(28px, 7vw, 40px); color: #f0c060; }
#gnomez-death .gd-epitaph { margin: 0; font-size: 17px; font-style: italic; }
#gnomez-death .gd-risen { margin: 0; font-size: 15px; color: #b8d8a0; }
#gnomez-death h2 { margin: 8px 0 0; font-size: 18px; }
#gnomez-death .gd-summary { margin: 0; font-size: 14px; opacity: 0.85; }
#gnomez-death ol { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 6px;
  max-height: 34dvh; overflow: auto; }
#gnomez-death li { background: rgba(255, 255, 255, 0.06); border-radius: 6px; padding: 8px 10px; font-size: 14px; line-height: 1.35; }
#gnomez-death button { min-height: 48px; width: 100%; border: 0; border-radius: 8px; background: #f0c060; color: #1a1a10;
  font-size: 18px; font-weight: 700; cursor: pointer; touch-action: manipulation; }
#gnomez-death .gd-row { display: flex; gap: 8px; }
#gnomez-death button.gd-alt { flex: 1; background: #2f3724; color: #f0c060; border: 1px solid #f0c060; font-size: 16px; }
`;

function ensureStyle(): void {
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = CSS;
  document.head.appendChild(style);
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, text?: string): HTMLElementTagNameMap[K] {
  const n = document.createElement(tag);
  if (text !== undefined) n.textContent = text;
  return n;
}

function spawnLabel(life: LifeRecord): string {
  return life.spawn === 'takeover' ? 'taken-over' : life.spawn === 'kiln' ? 'kiln-fired' : 'fresh';
}

export function showDeathScreen(
  ui: HTMLElement,
  opts: { life: LifeRecord; all: LifeRecord[]; risen: boolean; onContinue: () => void; onWatch?: () => void; onChronicle?: () => void },
): DeathScreen {
  const { life, all, risen, onContinue } = opts;
  ensureStyle();
  document.getElementById(OVERLAY_ID)?.remove();

  const overlay = el('div');
  overlay.id = OVERLAY_ID;
  const panel = el('div');
  panel.className = 'gd-panel';

  const turned = life.cause.includes('turned');
  panel.appendChild(el('h1', turned ? 'You turned.' : 'You shattered.'));
  panel.appendChild(el('p', epitaph(life)));
  panel.lastElementChild!.className = 'gd-epitaph';
  if (risen) {
    const r = el('p', 'Your body rose as a Hatless and walked off with your coat.');
    r.className = 'gd-risen';
    panel.appendChild(r);
  }

  panel.appendChild(el('h2', 'The chronicle'));
  const summary = summarise(all);
  const sum = el('p', `${summary.count} ${summary.count === 1 ? 'life' : 'lives'} led. Longest: ${summary.longestDays} ${summary.longestDays === 1 ? 'day' : 'days'}. Gnomes put down: ${summary.totalPutDown}.`);
  sum.className = 'gd-summary';
  panel.appendChild(sum);

  const list = el('ol');
  for (const l of all.slice().reverse()) {
    const li = el('li', `${l.name}, ${spawnLabel(l)} gnome, ${l.stats.daysLived} ${l.stats.daysLived === 1 ? 'day' : 'days'}, ${l.cause}`);
    list.appendChild(li);
  }
  panel.appendChild(list);

  if (opts.onChronicle || opts.onWatch) {
    const row = el('div');
    row.className = 'gd-row';
    if (opts.onChronicle) {
      const chr = el('button', 'Chronicle');
      chr.type = 'button';
      chr.className = 'gd-alt';
      // The chronicle opens above this screen; this screen stays until the player picks a life.
      chr.addEventListener('click', () => opts.onChronicle!());
      row.appendChild(chr);
    }
    if (opts.onWatch) {
      const watch = el('button', 'Watch the world');
      watch.type = 'button';
      watch.className = 'gd-alt';
      watch.addEventListener('click', () => {
        dispose();
        opts.onWatch!();
      });
      row.appendChild(watch);
    }
    panel.appendChild(row);
  }

  const btn = el('button', 'Choose another life');
  btn.type = 'button';
  btn.addEventListener('click', () => {
    dispose();
    onContinue();
  });
  panel.appendChild(btn);

  overlay.appendChild(panel);
  ui.appendChild(overlay);

  function dispose(): void {
    overlay.remove();
  }
  return { dispose };
}
