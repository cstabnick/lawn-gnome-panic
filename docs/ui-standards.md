# UI standards

How DOM UI (HUDs, panels, menus, buttons, labels, status lines) looks and reads in every game. They apply to all new
work, and to any existing UI you touch. Based on "LLM UI Smells & How to Avoid Them"
(https://gist.github.com/birep/bb865b2799d3f86d55fde62d7911afbb), adapted to games.

## The one rule: the motivated move

Every animation, colour, border, badge, icon and line of copy must either **show state** or **point at the next
thing to do**. If it is there because the screen "looked plain without it", delete it. If a choice exists only to show
that someone knew how to make it, delete it. The UI gets out of the way of the game.

## Chrome and world

Games have two kinds of surface, and only one gets these rules strictly:

- **Chrome** is the interface around the game: HUD bars, buttons, menus, panels, status lines, chat input, wallet,
  dialogs. Chrome is plain, quiet and literal. Everything below applies to it.
- **World** is the game itself: signs and neon in the scene, cards and their suits, slot-reel symbols, the emote a
  player sends, NPC dialogue, item names and blurbs, a jackpot banner. World may have personality, jokes, glyphs and
  colour, because that personality is the content. It still must not leak the build (rule 2).

When unsure which a piece is, ask: "would this exist if the game had no UI?" A slot symbol would; a "🎰 SPIN" button
label would not.

## Rules

### 1. No eyebrows or tactical furniture

No small uppercase, letter-spaced (or monospace) labels above or beside headings: "01 // OVERVIEW", "SYSTEM STATUS",
"PRIVACY", a speaker name in tiny tracked caps over a bubble. A heading is just a heading in sentence case ("Table",
"Cashier"). Monospace is only for things that really are codes (a room code being typed, a seed). Uppercase is only
for codes and for real game calls (the result of a hand: "BUST", "BLACKJACK +15").

### 2. No context leakage

Copy is about the player's task, never about how the game is built: no "processed locally", "real server, no mocks",
"powered by three.js", internal ids or field names turned into labels. Read every string as a player who has never
seen the code.

### 3. Badges and motion only for state that is not the default

- The normal state gets no badge, dot or colour. "Online" is the normal state of an online game: show the useful
  count ("3 here · 12 in the club"), not a green dot.
- Exceptional or in-flight states get one: Connecting…, Reconnecting…, Offline, Out of chips, a turn timer running low.
- Animate only what is happening or has just changed: a timer draining, a value that just changed (one short pop), a
  new action becoming available (one bounce). No infinite pulses on static things; something that wants attention
  (a help button the player has not opened yet) gets a static highlight, not a loop.
- Respect `prefers-reduced-motion` for any animation you keep.

### 4. One accent, flat colours, no aurora

- Each game picks its palette from its own world (the Gnomecino is dark wood and brass; Club Gnome is a dusk-blue
  glass HUD over a green lawn). One accent colour marks the primary action; everything else is neutral surface and
  text with clear contrast (4.5:1 for body text).
- Flat solid fills. No diagonal 135° gradients, no blurred gradient blobs, no default indigo/violet (`#6366f1`,
  `#8b5cf6`) unless the game's world really is purple.
- Shadows only where something floats over the scene (a modal panel, a text bubble over 3D), and one soft one.

### 5. Spacing over boxes

- Group with spacing, dividers and type weight before reaching for another bordered box. No cards inside cards. No
  coloured tabs sticking out of card edges.
- A HUD over a 3D scene needs a translucent surface behind text to stay readable: one surface per group, not one per
  item.
- The main thing on screen (the table, the reels, the walkable world) gets the space; secondary info is compact.

### 6. Icons, not emoji, in chrome

- No emoji in buttons, headings, status lines, labels or system messages. That includes 🟢 status dots, 👤/🗺️/🎨
  button prefixes, 🌰/🪙 currency marks and ✕/▾ typed as text.
- Use the shared set in `@lawn/ui` (`packages/ui`): self-drawn, one 2 px stroke, currentColor, so every icon is one
  family. Need one it lacks? Add it there (24x24 grid, same stroke rules, its test checks them); never mix in a
  different set or an emoji.
- An icon is used only where it helps (a currency, a close button, an icon-only round button). Text buttons that are
  clear without one stay text. An icon-only button always has an `aria-label`.
- World content keeps its glyphs: card suits, reel symbols, the emotes themselves, item pictures (those come from
  `@lawn/prefabs` `prefabIconElement`).

### 7. Plain, literal copy

- Short nouns and verbs: "Spin", "Deal me in", "Back to blackjack", "Free chips +40".
- No marketing words: elevate, unleash, supercharge, seamless, intuitive, empower, unlock your potential.
- No hint that repeats its button's label, no disabled button that explains itself in its label ("[Select items
  first]"): disable it and, if needed, put one short line next to it.
- Sentence case everywhere except real codes and game calls (rule 1).
- Characters may talk in their own voice (that is world, see above); the button you press to talk to them may not.

### 8. Don't swap one cliché for another

Avoiding the generic look is not a reason to reach for the other default ("tasteful" cream backgrounds, editorial
serifs, terracotta). Match the look to the game's own world and setting (`docs/lore/settings.md`).

## Mechanics (already repo rules, repeated here because they are UI)

- Touch first: every control at least 44x44 px, no hover-only UI, safe-area insets on anything at a screen edge
  (`AGENTS.md`, "Mobile by default"). Check a 390x844 portrait and an 844x390 landscape phone viewport.
- UI modules append their own container to `#ui`; never restyle or hide `#ui`.
- Inject CSS once per module (`<style id="...">`), scoped under the module's root id or class prefix.

## Using `@lawn/ui`

```ts
import { icon, setIconLabel } from '@lawn/ui';

setIconLabel(mapBtn, 'map', 'Map');                         // icon + text
setIconLabel(chatBtn, 'chat', 'Open chat', { hideLabel: true }); // icon-only round button, aria-label set
setIconLabel(chipsLine, 'chip', '1,240', { size: 16 });     // currency amount
row.append(icon('acorn', 16), document.createTextNode(' 12 acorns'));
```

`setIconLabel` is cheap to call every frame (it skips unchanged content). Icons: `ICON_NAMES` in
`packages/ui/src/icons.ts`.

## Checklist (before a UI change is done)

| Check | Pass | Red flag |
|---|---|---|
| Motivation | Every animation, border and colour shows state or hierarchy | "It looked too plain" |
| Eyebrows | Sentence-case headings, caps only for codes and game calls | `PRIVACY`, tracked micro-labels |
| Badges | Only non-default or in-flight states | A green dot on "online" |
| Motion | One-shot on change, loops only while something runs | An infinite pulse on a button |
| Leakage | Copy is about the player's task | Stack or server details in the UI |
| Copy | Plain verbs and nouns | Buzzwords, labels that explain themselves |
| Containers | Spacing and type do the grouping | Boxes in boxes |
| Icons | `@lawn/ui` icons, only where they help | Emoji in buttons, headings, status |
| Touch | 44 px targets, safe areas, phone checked | 30 px buttons, hover-only |

## First examples

Club Gnome (`games/club-gnome`) and Gnome Blackjack (`games/gnome-blackjack`), before and after
(plan: `docs/roadmaps/ui-standards.md`).

| Before | After |
|---|---|
| ![Club Gnome before](media/ui-standards/club-desktop-before.png) | ![Club Gnome after](media/ui-standards/club-desktop-after.png) |
| ![Club Gnome map, phone, before](media/ui-standards/club-phone-open-before.png) | ![Club Gnome map, phone, after](media/ui-standards/club-phone-open-after.png) |
| ![Blackjack table menu, phone, before](media/ui-standards/bj-phone-open-before.png) | ![Blackjack table menu, phone, after](media/ui-standards/bj-phone-open-after.png) |
| ![Blackjack before](media/ui-standards/bj-desktop-before.png) | ![Blackjack after](media/ui-standards/bj-desktop-after.png) |

What changed: emoji in buttons, status and wallet became `@lawn/ui` icons; the green "online" dot went (only
Connecting/Reconnecting/Offline are highlighted now); `PRIVACY`, `SEATED AT SEAT 1` and the speech-bubble names lost
their tracked caps; the Help button's endless pulse became a steady ring; the jackpot banner's gradient went flat;
small buttons grew to 44 px. Card suits, reel symbols, emotes and NPC lines were left alone (world content).
