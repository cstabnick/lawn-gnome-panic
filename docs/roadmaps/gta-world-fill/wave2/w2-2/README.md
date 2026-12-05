# W2-2 / W2-3: Big Dog and the Guide (Gnome Theft Auto)

Goal: a Guide app on the Gnomlet tablet (Controls page, Systems page), a first-start walk-through by Big Dog with a
Skip that asks to confirm, and Big Dog's mood read (read-only) from Giant Pup's save. Origin answer: `../origin.md`.

## Decisions (made by the lead, shared by every issue)

- Big Dog is the Giant Fetch Dog (lore `giant-fetch-dog`, Giant Pup default name Biscuit). Prefab `giant-fetch-dog`
  exists in `packages/prefabs/src/catalog/gnomeokemon-world.ts`: show it with `prefabIconElement('giant-fetch-dog', '🐕', px)`.
  No new mesh.
- No new save key. The existing `gta-intro-seen-v1` gets a second value: `'1'` = intro seen, `'2'` = intro seen and
  guide walk-through done. The lead owns the three existing readers (app.ts, questSim/browser.ts, cloudSave.ts).
- `src/ui/glyphs.ts` `controlsFor(set, mode)` already lists the controls per input set (touch, keyboard, pad families);
  the Controls page reuses it instead of re-typing keys. `src/keys.ts` and `src/gamepad.ts` (header comment) are the truth.

## Shape (one epic, three parallel issues, no shared files)

| Issue | Agent | Owns |
|---|---|---|
| 1 flow + mood | haiku | `src/guide/flow.ts`, `flow.test.ts`, `bigDogMood.ts`, `bigDogMood.test.ts` |
| 2 text | sonnet | `src/guide/guideText.ts`, `guideText.test.ts` |
| 3 UI | sonnet | `src/guide/guideApp.ts`, `src/guide/guideWalk.ts` |

Lead: lore entry, wiring in app.ts, intro key readers, TASKS.md, checks, screenshots.

## Contracts (verbatim in every issue that uses them)

```ts
// src/guide/flow.ts
export type GuideStatus = 'idle' | 'running' | 'confirm-skip' | 'done';
export interface GuideFlow { status: GuideStatus; step: number; total: number }
export function seenCode(raw: string | null): { introSeen: boolean; guideDone: boolean }; // '1' intro; '2' intro+guide
export function withGuideDone(raw: string | null): string;       // always '2'
export function shouldAutoStart(raw: string | null): boolean;    // true only for '1'
export function startFlow(total: number): GuideFlow;             // running, step 0
export function advance(f: GuideFlow): GuideFlow;                // running: step+1; past last step -> done; others unchanged
export function askSkip(f: GuideFlow): GuideFlow;                // running -> confirm-skip
export function cancelSkip(f: GuideFlow): GuideFlow;             // confirm-skip -> running (same step)
export function confirmSkip(f: GuideFlow): GuideFlow;            // confirm-skip -> done; others unchanged
export function isDone(f: GuideFlow): boolean;

// src/guide/bigDogMood.ts
export type BigDogMood = 'neutral' | 'sad' | 'happy' | 'ecstatic';
export interface BigDogState { mood: BigDogMood; known: boolean }  // known=false when no usable save
export function moodFromSave(raw: unknown): BigDogState;           // pure
export function readBigDogMood(storage?: Pick<Storage, 'getItem'>): BigDogState; // try/catch, never writes

// src/guide/guideText.ts
export type GuideSet = 'touch' | 'keyboard' | 'pad';
export interface SystemRow { name: string; where: string }         // where = one line, no how-to
export const SYSTEMS: readonly SystemRow[];
export const WALK_LINES: Record<GuideSet, readonly string[]>;      // one short line per tap, 6 to 8 lines
export const SKIP_CONFIRM: { ask: string; yes: string; no: string };
export const MOOD_LINES: Record<BigDogMood, string>;               // Big Dog's greeting on the guide home
export const CONTROLS_NOTES: Record<GuideSet, string>;             // one line under the table

// src/guide/guideApp.ts
export interface GuideDeps { currentSet(): GuideSet; markDone(): void }
export function registerGuideApp(deps: GuideDeps): void;           // Gnomlet app id 'guide', group 'system', order 5

// src/guide/guideWalk.ts
export interface GuideWalk { readonly active: boolean; start(set: GuideSet): void }
export function createGuideWalk(ui: HTMLElement, deps: GuideDeps): GuideWalk;
```

The full issue texts were pasted into the agent prompts of the run, following the decompose format with the contracts
above.
