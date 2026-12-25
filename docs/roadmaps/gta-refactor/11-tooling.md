# Issue 11: audit move, WASM drift check, cull parity test

Epic: 11 Dev tooling and WASM. Depends on: none.

## Environment
Repo root `C:\Users\cpsai\orca\workspaces\lawn-gnome-panic\anhinga`, game `games/gnome-theft-auto` (all paths below are relative to `games/gnome-theft-auto/src/` unless they start with docs/ or tools/). In Git Bash, if `node` is not found: `export PATH="/c/Program Files/nodejs:$PATH"`. Other workers edit other files of the same game at the same time: touch ONLY the files this issue names. Do NOT commit, push or open a PR. Do NOT run the full test suite (7+ minutes); run only the commands under "Done when". Behaviour must not change: this is a refactor.

## Goal
Three small safety nets: the audit folder moves under testing/, a hash proves `wasm/kernelBytes.ts` matches `assembly/kernel.ts`, and a parity test covers the cull kernel.

## Read first
- `../scripts/build-wasm.mjs` (writes `wasm/kernelBytes.ts` from `../assembly/kernel.ts`)
- `wasm/` (the kernel bytes, `gtaWasm.ts`, existing parity tests such as `gtaWasm.test.ts`)
- `engine/cull.ts` (`updateCull`, `updateCullWasm`) and `engine/cull.test.ts`
- `audit/` (nothing in production imports it)

## Change
1. `git mv audit testing/audit` (and fix any imports inside it; `grep -rn "audit/" . --include=*.ts` for importers, including package.json scripts and docs).
2. Drift check: make `../scripts/build-wasm.mjs` also write a constant `KERNEL_SOURCE_HASH` (hex SHA-256 of `../assembly/kernel.ts` text with CRLF normalised to LF) into `wasm/kernelBytes.ts` next to the bytes. Do NOT rebuild the wasm. Compute the current hash yourself with node and hand-add the constant to `wasm/kernelBytes.ts` (leave the bytes untouched). Add `wasm/kernelDrift.test.ts`: reads `assembly/kernel.ts` (load node:fs untyped as other tests do: `const NODE_FS = 'node:fs'; await import(/* @vite-ignore */ NODE_FS)`), recomputes the hash with node:crypto the same way, and fails with the message "assembly/kernel.ts changed: run npm run build:wasm -w games/gnome-theft-auto" when it differs.
3. Cull parity: add `engine/cullParity.test.ts` that runs the TypeScript cull and `updateCullWasm` (look at how `gtaWasm.test.ts` initialises the wasm and compares other kernels) over a fixed set of entries and camera positions and asserts the same visible/hidden outcome for each. If the wasm cull cannot be driven from a test (needs the browser), write the test as `it.skip` with a comment saying why and report that.

## Done when
- `npx tsc --noEmit -p . 2>&1 | head` prints nothing.
- `npx vitest run src/wasm src/engine/cull src/testing` passes.
- Report the hash and whether the cull parity test runs or is skipped.

## Out of scope
`assembly/kernel.ts` content, every other folder.
