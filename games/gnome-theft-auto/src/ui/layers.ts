// The one z-order scale for the game's DOM layers (R1 FX19, G9#12). Every fixed overlay takes its z-index from here, so
// the layers stop fighting: the world HUD under the prompts, the HUD chrome (minimap, meters, pins, pills) over both, then
// toasts, the big map, the panels and the tablet, the comms card, cutscenes and, on top, modal confirms.
//
// Use it in a CSS string as `z-index:${Z.panels}`, or in code as `el.style.zIndex = String(Z.panels)`. Within a layer,
// a module may add 1..4 for its own sub-order (`Z.hudChrome + 1`), never 5 or more (that is the next layer's room).

export const Z = {
  /** Labels and markers that track the 3D world (speech bubbles, name tags, the touch cluster). */
  worldHud: 10,
  /** Interact prompts and the dock of contextual buttons. */
  prompts: 20,
  /** The HUD itself: minimap, meters, stats card, pins, side-hobby pills. */
  hudChrome: 30,
  /** Toasts and callouts that float over the HUD. */
  toasts: 35,
  /** The big map overlay. */
  bigMap: 40,
  /** Panels, drawers, journals and the Gnomlet tablet. */
  panels: 50,
  /** The comms card (a call); it collapses to a strip while the big map or a panel is open. */
  comms: 55,
  /** Cutscene letterbox and subtitles. */
  cutscene: 60,
  /** Modal confirms that must win over everything. */
  modal: 70,
} as const;

export type UiLayer = keyof typeof Z;

/** The z-index of a layer, plus an optional sub-order 0..4 inside it. */
export function zOf(layer: UiLayer, sub = 0): number {
  return Z[layer] + Math.max(0, Math.min(4, Math.round(sub)));
}
