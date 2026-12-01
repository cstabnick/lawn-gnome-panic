Epic: 1 Social (GTA-style lock-on, compliment / taunt, hostile townsgnomes)
Depends on: none

## Environment
- Repo root: /home/user/lawn-gnome-panic (Linux, bash). Game: games/gnome-theft-auto (Vite + TypeScript + three.js). `npm install` is already done.
- Four other workers are editing other files in src/social/ and src/npcs.ts of this same game at the same moment. Touch ONLY the files listed under Change. Every other file in src/social/ is a stub that already exports its final signature: import from it freely, never edit it.
- Do not commit, do not open a PR, do not start a dev server.
- Shared contract (already written, read-only): games/gnome-theft-auto/src/social/types.ts. It defines Temper, SocialAction, Provocation, ReactionKind, SocialMemory, SocialContext, freshMemory(), the SOCIAL tuning table and SOCIAL_ANIMS / PLAYER_ANIMS. Read it first.
- Tone (lore, Turfton setting of Gnome Theft Auto): a cheeky open-town crime parody among garden gnomes. Money is acorns. A gnome shot with a water gun "cracks" apart into clay shards; never "killed", no gore, no swearing, no real-world slurs. Police are the Hat Watch; the HOA is the villain bureaucracy. Insults are about hats, beards, paint, moss, lawns, mowers, garden-centre price tags, being a plastic gnome, etc.

## Goal
games/gnome-theft-auto/src/social/lines.ts holds every line the feature says (the player's compliments and taunts in the style of GTA IV/V's "positive"/"negative" ped lines, townsgnomes' answers, remarks and fight barks) and a picker that never repeats a line twice in a row.

## Read first
- games/gnome-theft-auto/src/social/types.ts: ReactionKind and SocialAction (the bank names).
- games/gnome-theft-auto/src/social/lines.ts: the stub you replace (keep its exports exactly).
- games/gnome-theft-auto/src/app.ts lines 1300-1320 and search "CRACK_LINES": the voice of existing pedestrian lines.

## Change
- games/gnome-theft-auto/src/social/lines.ts: replace the stub body. Keep exactly:
  `export type LineKey = SocialAction | ReactionKind | 'bump' | 'give-up' | 'swing' | 'aimed-at';`
  `export const LINES: Readonly<Record<LineKey, readonly string[]>>`
  `export function sayLine(key: LineKey, r: () => number = Math.random): string`
  Banks and minimum counts (each line one short sentence or two, at most 70 characters, no quote marks inside, ends with . ! or ?):
  - compliment (player to a gnome, 16+): GTA "positive" lines, gnome-flavoured: "Lovely glaze on you today.", "That hat is a real point of pride.", "Has anyone told you your beard is immaculate?"
  - taunt (player to a gnome, 16+): GTA "negative" trash talk: "Nice hat. Garden centre clearance bin?", "You look like you were painted in the dark.", "Is that moss or are you just old?"
  - thanks (8+), flattered (8+), suspicious (8+: a compliment from someone with a gun out, or too many: "Why are you being nice? What did you break?"), shrug (8+), insult-back (12+), scared (8+), attack (8+: the line as it squares up: "Right. Hats off, you and me!"), greet (8+: passing hello), wary (8+: passing "I know your face from the Hat Watch board."), bump (8+: "Oi, watch the paintwork!"), give-up (6+: walking off after a fight), swing (8+: short barks while punching), aimed-at (8+: a gun pointed at them, GTA hands-up panic: "Easy! I've got a family of garden ornaments!").
  - sayLine: picks with `r`, remembers the last index per key in a module Map, re-picks (index+1 wrap) if equal.
- games/gnome-theft-auto/src/social/lines.test.ts (new, vitest): every LineKey has its minimum count; no empty or duplicate line in any bank; every line <= 70 chars; sayLine never returns the same line twice in a row over 200 calls for each key; banned words absent (kill, killed, dead, die, blood, damn, hell, stupid, idiot).

## Contract
The three exports above, verbatim signatures. LineKey must stay assignable from every ReactionKind and SocialAction.

## Done when
- From the repo root: `npx tsc --noEmit -p games/gnome-theft-auto` passes (errors in files other workers own may appear mid-epic; your own files must have none).
- `cd games/gnome-theft-auto && npx vitest run src/social/lines.test.ts` passes.

## Out of scope
Every other file. Do not edit types.ts, npcs.ts, runtime.ts, mood.ts, lockOn.ts, socialHud.ts, docs/lore.
