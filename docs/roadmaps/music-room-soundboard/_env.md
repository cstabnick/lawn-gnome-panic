## Environment (every issue)
- Working directory: /home/user/lawn-gnome-panic (Linux, bash). Node and `npm install` are already done; run every command from the repo root.
- Six other workers are editing OTHER files of games/music-room (and packages/achievements) at the same time. Edit only the files your issue names. Never edit any game other than games/music-room; other games' files are read-only for you.
- Never commit, push or open a PR. Never run `vite build` or start a dev server (the planner does that at the end).
- Type-check: `npx tsc --noEmit -p games/music-room`. Errors in files you do not own may be another worker's in-progress edit: ignore those, fix yours.
- Catalog test: `npm test -w games/music-room` (checks ids unique, `id` starts with `${group}:`, ≤80 chars, one groupName per group).

## The contract (games/music-room/src/soundboard/types.ts, already written, do not edit)
```ts
/** Plays the sound once, at once. Must not throw; must not start music or a loop that never stops. */
export type SoundTrigger = () => void;
export interface SoundboardSound {
  id: string;        // '<group>:<sound>', e.g. 'campy:sad-trombone', 'gnome-golf:cup'. ≤80 chars.
  group: string;     // game workspace folder name (e.g. 'gnome-golf'), or 'campy'
  groupName: string; // heading, e.g. 'Gnome Golf' (use the game's index.html <title>)
  title: string;     // tile text, e.g. 'Ball in cup'
  icon?: string;     // optional single emoji
  load(): Promise<SoundTrigger>; // called from a user gesture; result cached by the panel
}
export const CAMPY_GROUP = 'campy';
```
