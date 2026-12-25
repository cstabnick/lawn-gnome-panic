## Environment (every issue)

- Repo root: `C:\Users\cpsai\orca\workspaces\lawn-gnome-panic\gannet`. Game: `games/gnome-theft-auto` (GTA). Radio code: `games/gnome-theft-auto/src/radio/`.
- Git Bash: if `node` is not found, `export PATH="/c/Program Files/nodejs:$PATH"`. `npm install` is already done.
- Type-check: `cd games/gnome-theft-auto && npx tsc --noEmit -p .` (safe to run in parallel). Tests: `npx vitest run <path>` from the game folder. Do **not** run `vite build` or `npm run build` (the planner does that at the end).
- Tone.js is **15.1.22** (`import type * as ToneNS from 'tone'`; songs get the Tone module as `T`, never import 'tone' at runtime in game code). `Keep` and `Tone` types come from `@lawn/music`.
- Other workers are editing other files in this game at the same time. Change only the files your issue lists. Keep every exported signature listed under Contract exactly as written, even mid-work, so the others' type-checks pass.
- Do not commit, push or open a PR. Report what you changed and the output of your "Done when" commands.
- Music must never break the game: Tone calls that can throw at runtime go in try/catch.
