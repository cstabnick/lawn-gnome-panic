Epic: 1 Social (GTA-style lock-on, compliment / taunt, hostile townsgnomes)
Depends on: none

## Environment
- Repo root: /home/user/lawn-gnome-panic (Linux, bash). Game: games/gnome-theft-auto (Vite + TypeScript + three.js). `npm install` is already done.
- Four other workers are editing other files in src/social/ and src/npcs.ts of this same game at the same moment. Touch ONLY the files listed under Change. Every other file in src/social/ is a stub that already exports its final signature: import from it freely, never edit it.
- Do not commit, do not open a PR, do not start a dev server.
- Shared contract (already written, read-only): games/gnome-theft-auto/src/social/types.ts. It defines Temper, SocialAction, Provocation, ReactionKind, SocialMemory, SocialContext, freshMemory(), the SOCIAL tuning table and SOCIAL_ANIMS / PLAYER_ANIMS. Read it first.
- Tone (lore, Turfton setting of Gnome Theft Auto): a cheeky open-town crime parody among garden gnomes. Money is acorns. A gnome shot with a water gun "cracks" apart into clay shards; never "killed", no gore, no swearing, no real-world slurs. Police are the Hat Watch; the HOA is the villain bureaucracy. Insults are about hats, beards, paint, moss, lawns, mowers, garden-centre price tags, being a plastic gnome, etc.

## Goal
games/gnome-theft-auto/src/social/socialHud.ts: the DOM for the lock-on, in the spirit of GTA's ped-interaction prompt: a marker (small downward triangle) over the locked townsgnome's hat with its name, a prompt "2 Compliment · 3 Taunt" on desktop, and two on-screen buttons (Compliment / Taunt) that work by touch and by mouse. Keys 2 and 3 trigger the same actions.

## Read first
- games/gnome-theft-auto/src/social/socialHud.ts: the stub (interfaces SocialMarker and SocialHud, createSocialHud). Keep them exactly.
- games/gnome-theft-auto/src/keys.ts: KEYS.compliment ('Digit2'), KEYS.taunt ('Digit3'), keyLabel(code), isTyping(e).
- games/gnome-theft-auto/src/aimHud.ts: the pattern for a HUD module (own root element appended to the `ui` element, inline styles, update only on change).
- games/gnome-theft-auto/src/input.ts lines 15-30 and 133-152: the touch cluster (#gta-touch, bottom-right, z-index 20) and how its buttons stop pointer events (pointerdown: stopPropagation + preventDefault) so the stick/look handlers on window never see them.

## Change
Only games/gnome-theft-auto/src/social/socialHud.ts (and a new src/social/socialHud.test.ts if you can test it under vitest's jsdom/happy-dom; check games/gnome-theft-auto/vitest.config.ts for the environment, skip the test if there is no DOM environment):
- createSocialHud(ui): append one root `div#gta-social` to `ui` (never restyle or hide `ui` itself), position:fixed; inset:0; pointer-events:none; z-index:21.
- Marker: absolutely positioned at (m.x, m.y), translate(-50%, -100%); a name label (font 700 13px system-ui, white text, dark translucent pill) above a CSS triangle pointing down. Colours: normal #ffd23f, hostile #ff4a3d with the label text "<name> — Hostile!". Hidden when m is null or !m.onScreen. Move it with style.transform or left/top every call (cheap), but only write the name/colour when they change.
- Buttons: a column fixed at right: calc(env(safe-area-inset-right) + 12px); top: 38%; gap 10px; pointer-events:auto. Two <button type="button">: "😊 Compliment" (border #5fd37a) and "😜 Taunt" (border #ff7a33); min-height 48px, min-width 120px, font 700 14px system-ui, white text, background rgba(14,16,22,0.82), border 2px solid, border-radius 12px. On desktop (matchMedia('(pointer: fine)').matches) append the key in a small span: " (2)" / " (3)" from keyLabel(KEYS.compliment) / keyLabel(KEYS.taunt). Shown only while show() gets a non-null marker; hidden otherwise. Each button: pointerdown -> e.stopPropagation(); e.preventDefault(); queue the action. Add `aria-label`s.
- @media (max-height: 500px) (landscape phone): the button column moves to top: 22% so it clears the touch cluster.
- Keyboard: one window keydown listener: ignore e.repeat and isTyping(e); KEYS.compliment -> queue 'compliment', KEYS.taunt -> queue 'taunt' (only while a marker is shown, else ignore).
- take(): returns the queued action (keep only the latest) and clears it. hide(): hides marker and buttons and clears the queue.

## Contract
```ts
export interface SocialMarker { x: number; y: number; name: string; hostile: boolean; onScreen: boolean }
export interface SocialHud { show(m: SocialMarker | null): void; take(): SocialAction | null; hide(): void }
export function createSocialHud(ui: HTMLElement): SocialHud
```

## Done when
- From the repo root: `npx tsc --noEmit -p games/gnome-theft-auto` shows no errors in socialHud.ts.
- `cd games/gnome-theft-auto && npx vitest run src/keys.test.ts` passes (it checks that modules read keys from KEYS, never hard-coded codes).
- Buttons are at least 44 px tall, fit a 390x844 portrait and 844x390 landscape view without covering the top-right minimap.

## Out of scope
input.ts, hud.ts, keys.ts (keys already added), every other file in src/social/, npcs.ts, app.ts.
