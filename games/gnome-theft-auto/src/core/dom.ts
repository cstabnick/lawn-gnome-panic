// The shared DOM kit (docs/roadmaps/gta-refactor-review.md, epic 3): one `el` and one idempotent style injector instead of
// 13 local `el()` helpers and 46 `createElement('style')` sites.

/** Make an element with an optional class name and text. */
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

/** Add a <style id="id"> to the head once; a second call with the same id changes nothing. Returns the element. */
export function injectStyle(id: string, css: string): HTMLStyleElement {
  // Tolerant of the tests' minimal document mocks (no getElementById): a missing lookup just means "not there yet".
  const have = typeof document.getElementById === 'function' ? document.getElementById(id) : null;
  if (have) return have as HTMLStyleElement;
  const s = document.createElement('style');
  s.id = id;
  s.textContent = css;
  document.head.appendChild(s);
  return s;
}
