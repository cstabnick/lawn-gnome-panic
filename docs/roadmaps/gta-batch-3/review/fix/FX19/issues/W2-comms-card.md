Epic: FX19 workers (parallel)
Depends on: none
Agent: haiku-worker · Port 5592

(Paste of `issues/_env.md` goes here when launched.)

## Goal
The mission comms card (the talking-head call, `#gta-briefing .gb-card`) stops covering the HUD on a portrait phone,
sits on the shared z-order scale, and folds down to a one-line strip while the big map or the Gnomlet tablet is open
(findings G9#19 and G9#12). CSS only, in one file.

## Read first
- `src/briefing/briefing.ts` lines 60-125 (`STYLE`: the card, the portrait rule `@media (max-width:700px) and (orientation:portrait)`, the landscape rule `@media (max-height:500px)`) and the DOM it builds (search `gb-card`, `gb-head`, `gb-text`, `gb-actions`, `gb-chip`).
- `src/ui/layers.ts` (the `Z` table).

## Change
- `src/briefing/briefing.ts`, the `STYLE` string only (plus one import line):
  1. `import { Z } from '../ui/layers';` and make `STYLE` a template that uses `z-index:${Z.comms}` instead of `z-index:45`.
     (If `STYLE` already contains `${` anywhere, escape nothing else; it is a plain template literal today.)
  2. Portrait (`@media (max-width:700px) and (orientation:portrait)`): anchor the card at the BOTTOM, just above the
     touch buttons, instead of under the minimap: `top:auto; bottom:calc(env(safe-area-inset-bottom,0px) + 280px);`
     keep `left`/`right` 8px, `max-height:28vh`, and the 44 px icon buttons. Phone portrait touch buttons fill the
     bottom ~265 px, so the card ends above them, and the top of the screen (objective text, minimap, ammo) stays
     readable.
  3. Collapsed strip while the big map or the tablet is open: add rules for
     `body.gta-bigmap-open #gta-briefing .gb-card, body[data-more="open"] #gta-briefing .gb-card` (also inside each media
     query if a media rule would otherwise win; put the collapse rules LAST in the string): `top:calc(env(safe-area-inset-top,0px) + 6px); bottom:auto;
     left:50%; right:auto; transform:translateX(-50%); width:auto; max-width:min(420px,calc(100vw - 24px));
     max-height:none; padding:4px 12px 4px 6px; border-radius:999px; pointer-events:none;` and hide everything but the
     head: `.gb-text, .gb-actions, .gb-chip, .gb-tag {display:none !important;}`; the ring shrinks to 28x28 (portrait
     26x26), `.gb-head{margin:0;}`, and `.gb-name::before{content:'📞 ';}` so it reads "📞 Pip Potsworth".
     Use selectors specific enough to beat the media-query rules (for example prefix with `body.gta-bigmap-open`,
     which already adds specificity) and use `!important` only where a media rule still wins.

## Contract
No change to any exported function or to the DOM structure. Only `STYLE` and one import.

## Done when
- `cd games/gnome-theft-auto && npx tsc --noEmit -p .` has no errors in `src/briefing/briefing.ts`.
- `cd games/gnome-theft-auto && npx vitest run src/briefing` passes.
- With your server on 5592 (`?briefing=prologue-fresh-kiln` opens the first call 1.2 s after load):
  `URL=http://localhost:5592/ node tools/gta-touch-check.mjs C:\Users\cpsai\AppData\Local\Temp\fx19-W2 "port|briefing=prologue-fresh-kiln|390x844|1|12" "land|briefing=prologue-fresh-kiln|844x390|1|12" "desk|briefing=prologue-fresh-kiln|1280x800|0|12" "portmap|briefing=prologue-fresh-kiln|390x844|1|12|document.body.classList.add('gta-bigmap-open')" "deskmap|briefing=prologue-fresh-kiln|1280x800|0|12|document.body.classList.add('gta-bigmap-open')"`
  - `port.png`: the card sits low, above the touch buttons; the minimap, ammo and objective at the top are uncovered; no
    overlaps reported between the card's buttons and the touch buttons.
  - `portmap.png` / `deskmap.png`: the card is a one-line pill at the top centre ("📞 <name>" with the small portrait).
    (The class alone does not open the map, it only shows the collapsed style.)
  - `land.png` and `desk.png` look as before (desktop comms card is on the keep-list: do not restyle it).

## Out of scope
Every other file. Do not change the briefing logic, its timing or text.
