# Epic 3 store adoption: issue template (one issue per module group)

Epic: 3 Save registry adoption. Depends on: none (`save/store.ts` already exists).

## Environment
Repo root `C:\Users\cpsai\orca\workspaces\lawn-gnome-panic\anhinga`, game `games/gnome-theft-auto` (paths below are relative to `games/gnome-theft-auto/src/`). In Git Bash, if `node` is not found: `export PATH="/c/Program Files/nodejs:$PATH"`. Other workers edit other files of the same game at the same time: touch ONLY the modules listed under "Your modules" (and their own test files). Do NOT commit, push or open a PR. Do NOT run the full test suite (7+ minutes); run only the commands under "Done when".

## Goal
Each listed module's hand-rolled load/save of its localStorage key goes through `defineStore` (`save/store.ts`), with the stored JSON byte-for-byte the same shape as before.

## Read first
- `save/store.ts`: `defineStore({ key, sync: 'cloud' | 'device', fallback, parse?, merge?, storage? })` returns `{ load(), save(value), key }`. `load()` returns `fallback()` when the key is absent or the JSON is bad, else `parse(json)` (or the JSON as is). `save()` writes `JSON.stringify(value)` and, for `sync: 'cloud'`, calls `notifySaveChanged()` for you. Storage errors are swallowed.
- `save/saveIO.ts`: `GTA_SAVE_KEYS` and the comment per key; `save/cloudSave.ts`: the `MERGES` table. DO NOT edit either file: the cloud list stays explicit.
- One of your modules as it is now, and its test, before changing it.

## Change
For each module: replace the module's own `localStorage.getItem` + `JSON.parse` + validation code with `defineStore({ key: '<the same key literal>', sync: 'cloud', fallback: () => <the same empty value>, parse: <the same validation/migration code, moved into parse>, storage: <the module's injected storage, if it takes one> })`, and the module's own `localStorage.setItem(... JSON.stringify ...)` + `notifySaveChanged()` with `store.save(value)`. Rules:
1. **The stored text must not change.** Same key, same JSON shape, same field order. A module that stores a raw non-JSON string (e.g. '1') or a Set serialised as an array keeps doing exactly that: pass the array/value you used to pass to JSON.stringify.
2. **Keep every exported function and type of the module unchanged** (importers and tests must not need edits). If a module takes a `storage` argument for tests, the store is created per call with `storage: thatArgument` (or lazily), so injection keeps working.
3. If a module needs behaviour `defineStore` cannot express (writes several keys together, migrates between keys, reads a key it does not own, saves on a throttle with its own timing), LEAVE IT as it is and report it with the reason. Do not force it.
4. Sync is `'cloud'` for every key that is in `GTA_SAVE_KEYS`, and `'device'` for keys that are not (settings, prefs). Do not move a key between lists.
5. Add one round-trip test per converted module (in its existing test file, or a new `<module>.store.test.ts`): write the OLD-shape fixture text into a fake storage, `load` it through the module, `save`, and assert the text in storage is unchanged for an unchanged value.
Do not edit `save/store.ts`, `save/saveIO.ts`, `save/cloudSave.ts`, `save/saveHook.ts`.

## Done when
- `cd games/gnome-theft-auto && npx tsc --noEmit -p . 2>&1 | grep -E "^src/(<your folders>)"` prints nothing (errors in other folders are other workers' mid-edit work).
- `npx vitest run <your folders and the module test files>` passes.
- Report: modules converted, modules left as they were with the reason.

## Out of scope
Every module not listed, `quests/` (the quest save has its own merge), and the four `save/` files named above.
