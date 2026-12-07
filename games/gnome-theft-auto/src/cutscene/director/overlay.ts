import { Z } from '../../ui/layers';
// The director's DOM overlay: letterbox bars, title pill, caption, Skip, the time-passes pill, the fade and the character
// intro card. Moved verbatim from director.ts (epic 9); the intro flag became a field of the overlay.
import type { CharacterIntro } from '../castIntros';
import { createIntroCard } from '../introCard';

export interface SceneOverlay {
  readonly overlay: HTMLDivElement;
  readonly titleEl: HTMLDivElement;
  readonly captionEl: HTMLDivElement;
  readonly skipBtn: HTMLButtonElement;
  readonly timeEl: HTMLDivElement;
  readonly fadeEl: HTMLDivElement;
  /** Shows the character intro card for an 'intro' step. */
  showIntro(card: CharacterIntro, opts?: { seconds?: number; freeze?: boolean }): void;
  /** Hides the intro card if one is showing. */
  hideIntro(): void;
}

/** Builds the overlay under the shared `#ui` element (never restyles `#ui` itself). */
export function createOverlay(ui: HTMLElement): SceneOverlay {
  const overlay = document.createElement('div');
  overlay.style.cssText = 'position:fixed;inset:0;z-index:' + Z.cutscene + ';display:none;pointer-events:auto;font-family:system-ui,sans-serif;';
  const bar = (top: boolean): HTMLDivElement => {
    const b = document.createElement('div');
    b.style.cssText = `position:absolute;left:0;right:0;${top ? 'top' : 'bottom'}:0;height:11vh;background:#000;`;
    return b;
  };
  const titleEl = document.createElement('div');
  titleEl.style.cssText = 'position:absolute;top:max(14vh,calc(env(safe-area-inset-top) + 12px));left:50%;transform:translateX(-50%);padding:6px 16px;border-radius:999px;background:rgba(0,0,0,.72);border:1px solid rgba(255,210,63,.55);color:#ffd23f;font:800 13px/1.2 system-ui,sans-serif;letter-spacing:.08em;text-transform:uppercase;display:none;white-space:nowrap;';
  const captionEl = document.createElement('div');
  captionEl.style.cssText = 'position:absolute;left:50%;transform:translateX(-50%);bottom:calc(11vh + max(10px,env(safe-area-inset-bottom)));width:max-content;max-width:88vw;box-sizing:border-box;padding:8px 16px;border-radius:12px;background:rgba(0,0,0,.6);color:#ffd23f;font:600 15px/1.4 system-ui,sans-serif;text-align:center;display:none;pointer-events:none;';
  const skipBtn = document.createElement('button');
  skipBtn.type = 'button';
  skipBtn.textContent = 'Skip ▶▶';
  skipBtn.style.cssText = 'position:absolute;top:max(14px,calc(env(safe-area-inset-top) + 8px));right:max(14px,env(safe-area-inset-right));min-width:96px;min-height:44px;padding:8px 16px;border-radius:999px;border:2px solid rgba(255,255,255,.65);background:rgba(0,0,0,.55);color:#fff;font:700 14px system-ui,sans-serif;cursor:pointer;touch-action:manipulation;display:none;';
  const timeEl = document.createElement('div');
  timeEl.textContent = '⏩ Time passes…';
  timeEl.style.cssText = 'position:absolute;top:calc(11vh + 12px);left:50%;transform:translateX(-50%);padding:6px 14px;border-radius:999px;background:rgba(0,0,0,.45);color:#fff;font:600 14px system-ui,sans-serif;white-space:nowrap;pointer-events:none;opacity:0;transition:opacity .3s;';
  const fadeEl = document.createElement('div');
  fadeEl.style.cssText = 'position:absolute;inset:0;background:#000;opacity:0;pointer-events:none;';
  overlay.append(bar(true), bar(false), titleEl, captionEl, skipBtn, timeEl, fadeEl);
  ui.appendChild(overlay);
  // Character intro cards ('intro' steps), drawn under the fade.
  const introCard = createIntroCard(overlay);
  overlay.insertBefore(introCard.el, fadeEl);
  let introShown = false;
  const hideIntro = (): void => {
    if (!introShown) return;
    introShown = false;
    introCard.hide();
  };

  return {
    overlay, titleEl, captionEl, skipBtn, timeEl, fadeEl,
    showIntro(card, opts) {
      introCard.show(card, opts);
      introShown = true;
    },
    hideIntro,
  };
}
