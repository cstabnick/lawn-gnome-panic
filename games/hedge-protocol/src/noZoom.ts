// Stops accidental page zoom and scroll on phones. iOS Safari ignores user-scalable=no in the viewport meta,
// so pinch (gesture* events, two-finger touchmove) and double-tap zoom are blocked here as well.
export function blockPageZoom(): void {
  const stop = (e: Event): void => { if (e.cancelable) e.preventDefault(); };
  // iOS pinch.
  for (const t of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(t, stop, { passive: false });
  // Pinch on other browsers, and any page scroll/bounce.
  document.addEventListener('touchmove', (e) => { if (e.touches.length > 1 || !isScrollable(e.target)) stop(e); }, { passive: false });
  // Double-tap zoom: swallow a second touchend that lands within 350 ms of the last one.
  let lastEnd = 0;
  document.addEventListener('touchend', (e) => {
    const now = e.timeStamp;
    if (now - lastEnd < 350 && e.touches.length === 0 && !isTappable(e.target)) stop(e);
    lastEnd = now;
  }, { passive: false });
  document.addEventListener('dblclick', stop, { passive: false });
  // Ctrl + wheel / trackpad pinch on desktop.
  addEventListener('wheel', (e) => { if (e.ctrlKey) stop(e); }, { passive: false });
  // Long-press menus on the canvas and buttons.
  document.addEventListener('contextmenu', stop);
}

function isScrollable(t: EventTarget | null): boolean {
  for (let n = t instanceof Element ? t : null; n; n = n.parentElement) {
    const oy = getComputedStyle(n).overflowY;
    if ((oy === 'auto' || oy === 'scroll') && n.scrollHeight > n.clientHeight) return true;
  }
  return false;
}

/** Buttons and fields keep their click: cancelling touchend would drop it on a quick second tap. */
function isTappable(t: EventTarget | null): boolean {
  return t instanceof Element && !!t.closest('button, a, input, select, textarea, label, [role="button"]');
}
