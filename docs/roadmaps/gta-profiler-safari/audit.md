# Safari (iOS 16+) audit of Gnome Theft Auto

Method: grep of `games/gnome-theft-auto/src`, `index.html` and the shared packages the game loads (profiler, music, mutter, mp). Not run in Safari.

| Feature | Used? | Result |
|---|---|---|
| `OffscreenCanvas` | no | nothing to do |
| `structuredClone` | no | nothing to do |
| `requestFullscreen` / `fullscreen` | no | nothing to do |
| `screen.orientation` | no (only CSS `@media (orientation)`, fine) | nothing to do |
| `navigator.wakeLock` | no | nothing to do |
| `AudioWorklet` | no | nothing to do |
| `SharedArrayBuffer` | no | nothing to do |
| `ResizeObserver` | no in this tree | nothing to do |
| `visualViewport` | no | nothing to do |
| `100dvh` | yes: `index.html`, `city/exchangeApp.ts`, `quests/journal.ts` | OK: `index.html` has a `100vh` line before the `100dvh` one; the two panels use `84dvh` (supported since iOS 15.4) |
| `backdrop-filter` | no in this tree | nothing to do |
| `Array.prototype.at` | no (the `.at(` hits are the game's own `frameOf(...).at`) | nothing to do |
| `Intl` | no | nothing to do |
| `findLast`, `replaceAll`, `toSorted`, `Object.groupBy` | no | nothing to do |
| `navigator.vibrate` | yes, `fishing/fishInput.ts` | OK: `navigator.vibrate?.()` (iOS has none, the call is skipped) |
| `AudioContext` | yes, `audio.ts` | OK: `webkitAudioContext` fallback; created only in `unlockAudio()` |
| `EXT_disjoint_timer_query_webgl2` | yes, profiler `gpu.ts` | OK: guarded, `available: false`; overlay and hitch log now say "GPU n/a (no GPU timer in this browser)" |
| WebAssembly with SIMD | yes, `wasm/gtaWasm.ts` (kernel built with `--enable simd`) | FIXED: iOS before 16.4 has no Wasm SIMD, so `WebAssembly.instantiate` rejected inside the `await Promise.all(...)` in `main.ts` and stopped boot. `initGtaWasm` now catches, warns and uses the TypeScript path. Test: `src/wasm/gtaWasmFallback.test.ts`. There is no separate `simdProbe` in this tree. |

## Audio on iOS

- `audio.ts` creates the context lazily in `unlockAudio()`, never on load. Before: the only triggers were a one-shot `pointerdown` and `keydown` in `app.ts`. iOS Safari counts `touchend` and `click` as gestures that may start audio, and a `once` listener is spent even when the context stays suspended. After: listeners on `touchend`, `pointerup`, `click`, `keydown` stay until `isAudioRunning()`, and come back on `visibilitychange` if the tab returns suspended; `resume()` is called synchronously inside the handler.
- `packages/music` (radio) already arms its own unlock on tap/click/key, handles iOS "interrupted", and keeps the hardware sample rate.
- `packages/mutter` creates its context in `unlock()`, which the game calls from the gesture path.

## Not verified

No Safari or iPhone was available. Behaviour on a real device (audio start, SIMD fallback, overlay layout) is unconfirmed.
