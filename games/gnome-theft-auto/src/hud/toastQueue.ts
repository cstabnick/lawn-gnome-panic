// The toast queue (G9, FX03's hand-off), the toast stack's rect for the speech-bubble clamp, and the bottom column's place
// above the touch cluster. Moved verbatim from hud.ts (epic 5).
import { el } from '../core/dom';
import { touchClusterTop } from '../engine/input';
import { setToastRect } from '../npc/bubbleClamp';
import { fillHint } from '../ui/glyphs';
import { richNodes } from './hudText';

/** Toasts on screen at once (desktop, phone), and the most that may wait. */
const TOAST_MAX = 3;
const TOAST_MAX_PHONE = 2;
const TOAST_QUEUE_MAX = 6;

export interface ToastDeps {
  /** The toast stack (#gta-toasts). */
  toasts: HTMLElement;
  /** The bottom column (boost bar and prompt), lifted above the touch cluster when needed. */
  bottom: HTMLElement;
  /** The loading screen is still up: no toast shows yet. */
  loading: () => boolean;
  /** A toast that says what the HUD already shows is dropped. */
  saysWhatHudShows: (text: string) => boolean;
}

export interface ToastQueue {
  /** Queue a toast (a toast already on screen or waiting is not said twice). */
  toast(text: string, ms: number): void;
  /** Show queued toasts as room allows. */
  pump(): void;
  /** Lift the bottom column above the touch cluster, when it would sit on it. */
  placeBottom(): void;
}

export function createToastQueue(d: ToastDeps): ToastQueue {
  const { toasts, bottom, loading, saysWhatHudShows } = d;

  // ---- Toast queue (G9, FX03's hand-off) ---------------------------------------------------------------------------
  // Toasts take turns instead of piling up: at most TOAST_MAX on screen (fewer on a phone), none while the loading
  // screen is up. A toast that says what the HUD already shows is dropped: the vehicle's name (its pill shows it) and
  // "Entering <region>" (the region card shows it).
  const toastQueue: { text: string; ms: number }[] = [];
  const toastShown = new Set<string>();
  const toastMax = (): number => (window.innerWidth < 600 || window.innerHeight <= 500 ? TOAST_MAX_PHONE : TOAST_MAX);
  function showToast(text: string, ms: number): void {
    const t = el('div', 'gta-pill gta-toast');
    t.append(...richNodes(fillHint(text)));
    toasts.append(t);
    toastShown.add(text);
    setTimeout(() => t.classList.add('out'), Math.max(0, ms - 400));
    setTimeout(() => {
      t.remove();
      toastShown.delete(text);
      pumpToasts();
    }, ms);
    publishToastRect();
  }
  // The toast stack's rect goes to the speech-bubble clamp, only when it changes (G2 N5).
  let toastRectKey = '';
  function publishToastRect(): void {
    let key = '';
    let r: { x: number; y: number; w: number; h: number } | null = null;
    if (toasts.childElementCount > 0) {
      const b = toasts.getBoundingClientRect();
      r = { x: Math.round(b.left), y: Math.round(b.top), w: Math.round(b.width), h: Math.round(b.height) };
      key = `${r.x},${r.y},${r.w},${r.h}`;
    }
    if (key === toastRectKey) return;
    toastRectKey = key;
    setToastRect(r);
  }
  // The boost bar / prompt column sits just above the touch cluster in portrait (G7 N1); landscape lifts it only on overlap.
  let bottomPx = 0;
  let landFrame = 0;
  let landLift = false;
  function placeBottom(): void {
    const top = touchClusterTop();
    let want = 0;
    if (top !== null) {
      if (innerHeight > innerWidth) want = Math.round(innerHeight - top + 10);
      else {
        // Landscape: the cluster is in a side corner. Lift only when the column really overlaps it (both axes); the
        // layout read is throttled to every 30th frame, so no forced layout each frame.
        if ((landFrame++ % 30) === 0) {
          const cl = document.querySelector<HTMLElement>('#gta-touch .gta-cluster');
          const c = cl?.getBoundingClientRect();
          // The column is wide; its pills are centred in it, so test each shown child, not the column. Once lifted, the
          // vertical test no longer applies: stay lifted while a pill is still above the cluster's width.
          const lifted = bottomPx > 0;
          landLift = !!c && [...bottom.children].some((k) => {
            const r = k.getBoundingClientRect();
            return r.height > 0 && (lifted || r.bottom > c.top - 4) && r.right > c.left && r.left < c.right;
          });
        }
        if (landLift) want = Math.round(innerHeight - top + 10);
      }
    } else landLift = false;
    if (want === bottomPx) return;
    bottomPx = want;
    bottom.style.bottom = want > 0 ? `${want}px` : '';
  }
  function pumpToasts(): void {
    publishToastRect();
    if (toastQueue.length === 0 || loading()) return;
    while (toastQueue.length > 0 && toastShown.size < toastMax()) {
      const next = toastQueue.shift()!;
      if (!saysWhatHudShows(next.text)) showToast(next.text, next.ms);
    }
  }

  return {
    toast(text: string, ms: number) {
      // A toast already on screen or waiting is not said twice.
      if (toastShown.has(text) || toastQueue.some((q) => q.text === text)) return;
      toastQueue.push({ text, ms });
      // A long backlog keeps the newest few (old news is dropped, not shown late).
      while (toastQueue.length > TOAST_QUEUE_MAX) toastQueue.shift();
      pumpToasts();
    },
    pump: pumpToasts,
    placeBottom,
  };
}
