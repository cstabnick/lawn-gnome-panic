// The shared icon set: self-drawn (CC0, part of this repo), 24x24, one 2 px stroke, round caps, currentColor.
// One weight and one style everywhere, so icons read as one family. Add a new one here (and to ICON_NAMES) rather than
// reaching for an emoji: see docs/ui-standards.md, "Icons".

export type IconName =
  | 'close'
  | 'back'
  | 'chevron-down'
  | 'chevron-up'
  | 'chat'
  | 'send'
  | 'emote'
  | 'map'
  | 'user'
  | 'gnome-hat'
  | 'help'
  | 'acorn'
  | 'chip'
  | 'play'
  | 'eye'
  | 'check';

/** Inner SVG markup for each icon, drawn on a 24x24 grid. */
const PATHS: Record<IconName, string> = {
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  back: '<path d="M19 12H5M12 19l-7-7 7-7"/>',
  'chevron-down': '<path d="M6 9l6 6 6-6"/>',
  'chevron-up': '<path d="M6 15l6-6 6 6"/>',
  chat: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1.1-4.4A8 8 0 1 1 21 12z"/>',
  send: '<path d="M22 2L11 13M22 2l-7 20-4-9-9-4z"/>',
  emote: '<circle cx="12" cy="12" r="9"/><path d="M8.5 14.5a4.5 4.5 0 0 0 7 0M9 9.5h.01M15 9.5h.01"/>',
  map: '<path d="M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15M15 6v15"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  'gnome-hat': '<path d="M12 3L6 18h12zM3 18h18"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.8.4-1 1-1 1.7v.5M12 17h.01"/>',
  acorn: '<path d="M5 10c0-3.3 3.1-5 7-5s7 1.7 7 5zM12 5V2.5M6.5 10c0 5 2.5 9 5.5 11 3-2 5.5-6 5.5-11"/>',
  chip: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4.5"/><path d="M12 3v3.5M12 17.5V21M3 12h3.5M17.5 12H21"/>',
  play: '<path d="M7 4l13 8-13 8z"/>',
  eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  check: '<path d="M5 12l5 5 9-10"/>',
};

export const ICON_NAMES = Object.keys(PATHS) as readonly IconName[];

/** The icon as an SVG string (decorative: aria-hidden). Size in CSS px. */
export function iconSvg(name: IconName, size = 20): string {
  return (
    `<svg class="lui-icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" ` +
    `stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${PATHS[name]}</svg>`
  );
}

const BASE_CSS =
  '.lui-icon{display:inline-block;flex:none;vertical-align:-0.18em;}' +
  '.lui-il{display:inline-flex;align-items:center;justify-content:center;gap:0.4em;}';

/** Adds the two tiny base rules once per document. Called by icon() and setIconLabel(). */
export function ensureUiStyle(doc: Document = document): void {
  if (doc.getElementById('lui-style')) return;
  const s = doc.createElement('style');
  s.id = 'lui-style';
  s.textContent = BASE_CSS;
  doc.head.appendChild(s);
}

/** The icon as an element, ready to append. */
export function icon(name: IconName, size = 20): SVGSVGElement {
  ensureUiStyle();
  const t = document.createElement('template');
  t.innerHTML = iconSvg(name, size);
  return t.content.firstElementChild as SVGSVGElement;
}

export interface IconLabelOptions {
  /** Icon size in px (default 20). */
  size?: number;
  /** Icon-only control: no visible text; `label` becomes aria-label and title. */
  hideLabel?: boolean;
}

/**
 * Sets a button's (or any element's) content to an icon followed by a text label, or the label alone when `name` is
 * null. Cheap to call every frame: it does nothing when the icon, label and options are unchanged.
 */
export function setIconLabel(target: HTMLElement, name: IconName | null, label: string, opts: IconLabelOptions = {}): void {
  const size = opts.size ?? 20;
  const key = `${name ?? ''}|${size}|${opts.hideLabel ? 1 : 0}|${label}`;
  if (target.dataset.luiKey === key) return;
  target.dataset.luiKey = key;
  target.classList.add('lui-il');
  target.replaceChildren();
  if (name) target.appendChild(icon(name, size));
  if (opts.hideLabel) {
    target.setAttribute('aria-label', label);
    target.title = label;
  } else {
    const span = document.createElement('span');
    span.className = 'lui-label';
    span.textContent = label;
    target.appendChild(span);
  }
}
