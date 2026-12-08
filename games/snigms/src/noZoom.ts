// Stops the browser zooming or scrolling the page: the game's own camera is the only zoom.
// iOS Safari ignores user-scalable=no in the viewport meta, so pinch (gesture* events, two-finger touchmove)
// and double-tap zoom are blocked here too, plus Ctrl + wheel / trackpad pinch and Ctrl +/-/0 on desktop.
// Text fields and scrolling panels (the start screen) keep working.
export function blockPageZoom(): void {
  const stop = (e: Event): void => {
    if (e.cancelable) e.preventDefault();
  };
  // iOS pinch.
  for (const t of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(t, stop, { passive: false });
  // Pinch on other browsers, and page scroll/bounce outside a scrolling panel.
  document.addEventListener(
    'touchmove',
    (e) => {
      if (e.touches.length > 1 || !isScrollable(e.target)) stop(e);
    },
    { passive: false },
  );
  // Double-tap zoom: swallow a second touchend within 350 ms, except on buttons and fields (that would drop the tap).
  let lastEnd = 0;
  document.addEventListener(
    'touchend',
    (e) => {
      const now = e.timeStamp;
      if (now - lastEnd < 350 && e.touches.length === 0 && !isTappable(e.target)) stop(e);
      lastEnd = now;
    },
    { passive: false },
  );
  document.addEventListener('dblclick', (e) => {
    if (!isField(e.target)) stop(e);
  }, { passive: false });
  // Ctrl + wheel and trackpad pinch on desktop.
  addEventListener('wheel', (e) => {
    if (e.ctrlKey) stop(e);
  }, { passive: false });
  // Ctrl/Cmd + plus, minus or zero.
  addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && ['+', '=', '-', '_', '0'].includes(e.key)) stop(e);
  });
  // Long-press menus, except in text fields (paste).
  document.addEventListener('contextmenu', (e) => {
    if (!isField(e.target)) stop(e);
  });
}

function isScrollable(t: EventTarget | null): boolean {
  for (let n = t instanceof Element ? t : null; n; n = n.parentElement) {
    const oy = getComputedStyle(n).overflowY;
    if ((oy === 'auto' || oy === 'scroll') && n.scrollHeight > n.clientHeight) return true;
  }
  return false;
}

function isField(t: EventTarget | null): boolean {
  return t instanceof Element && !!t.closest('input, textarea, select');
}

/** Buttons and fields keep their click: cancelling touchend would drop it on a quick second tap. */
function isTappable(t: EventTarget | null): boolean {
  return t instanceof Element && !!t.closest('button, a, input, select, textarea, label, [role="button"]');
}
