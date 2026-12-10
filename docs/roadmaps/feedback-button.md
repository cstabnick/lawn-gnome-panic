# Feedback button → GitHub issue

Goal: a Feedback button on every arcade page (next to the Arcade tab, and inside the overlay) that files a GitHub issue
straight away. The browser never holds a token: it POSTs to the matchmaking server (`packages/mp-server`), which
creates the issue with `FEEDBACK_GITHUB_TOKEN`.

Foundation (done by the planner): `FEEDBACK_PATH`, `FEEDBACK_MAX_BYTES`, `FEEDBACK_MAX_CHARS`, `FeedbackRequest`,
`FeedbackResponse` in `packages/mp/src/protocol.ts`; `tools/build-site.mjs` adds `data-feedback="<url>"` to every
overlay script tag and loads `overlay.js` with `data-mode="feedback"` on the game list page.

| Epic | Done when | Issues |
|---|---|---|
| 1. Endpoint and button | `npm test -w packages/mp-server` passes; the button posts and shows the issue link | 2 (parallel) |

## Epic 1

~~~~text
Epic: 1 Endpoint and button
Issue: 1A Server endpoint
Depends on: none

## Environment
Repo root /home/user/lawn-gnome-panic (Linux, node 22 on PATH; `npm install` already done). Another worker is editing
tools/shell/overlay.js at the same time; do not touch it. Do not commit.

## Goal
packages/mp-server answers POST /t/feedback by creating a GitHub issue and replying 201 { number, url }.

## Read first
- packages/mp/src/protocol.ts: FEEDBACK_PATH ('/t/feedback'), FEEDBACK_MAX_BYTES (8192), FEEDBACK_MAX_CHARS (2000),
  interfaces FeedbackRequest and FeedbackResponse (already written; do not change them).
- packages/mp-server/src/index.ts: the HTTP handler `createServer(...)`, `readBody`, `handleTelemetry` (rate limit by
  `fly-client-ip` header or socket address, `telemetryHits` Map cleared each minute, span + metrics.httpRequest), and the
  CORS block for TELEMETRY_PATH. Copy that shape.
- packages/mp-server/src/log.ts / telemetry.ts: `logEvent(source, ev, fields, span)`.
- packages/mp-server/test/server.test.mjs: how tests spawn dist/server.mjs on a port.

## Change
- packages/mp-server/src/feedback.ts (new), pure and testable, no I/O at import:
  - `export interface FeedbackConfig { token: string; repo: string; labels: string[]; api: string }`
  - `export function feedbackConfig(env: NodeJS.ProcessEnv): FeedbackConfig | null` — null when
    `env.FEEDBACK_GITHUB_TOKEN` is empty. repo = `env.FEEDBACK_GITHUB_REPO || 'cstabnick/lawn-gnome-panic'`;
    labels = `(env.FEEDBACK_LABELS ?? 'feedback').split(',').map(trim).filter(Boolean)`;
    api = `(env.FEEDBACK_GITHUB_API || 'https://api.github.com').replace(/\/$/, '')`.
  - `export function cleanFeedback(raw: unknown): FeedbackRequest | null` — object required; `text` a string, trimmed,
    1..FEEDBACK_MAX_CHARS chars, else null. Optional string fields cut (not rejected) to: game 64, title 120, url 500,
    ua 300, contact 120; non-strings become undefined. Strip control chars except \n and \t from all fields.
  - `export function issueFor(f: FeedbackRequest): { title: string; body: string }`:
    - Neutralise mentions and refs in every user string: replace `@` with `@​` and `#` followed by a digit with
      `#​` (so feedback can't ping people or link issues).
    - title: `[Feedback] ${f.title || f.game || 'Arcade'}: ${firstLine(text) cut to 60 chars, with '…' if cut}`.
    - body: the text with every line prefixed by `> `, a blank line, then a markdown table `| | |\n|---|---|` with rows
      Game, Page (url wrapped in backticks), Browser (ua in backticks), Contact — only rows whose value is set — then
      `\n\n_Sent from the in-game Feedback button._`.
  - `export async function createIssue(cfg: FeedbackConfig, f: FeedbackRequest, fetchFn = fetch): Promise<FeedbackResponse>`
    — `POST ${cfg.api}/repos/${cfg.repo}/issues` with headers `authorization: Bearer ${token}`,
    `accept: application/vnd.github+json`, `x-github-api-version: 2022-11-28`, `user-agent: lawn-gnome-feedback`,
    `content-type: application/json`, body `{ title, body, labels }` (omit labels if empty). Use
    `AbortSignal.timeout(10_000)`. Non-2xx: throw Error(`github ${status}`). Return `{ number: json.number, url: json.html_url }`.
- packages/mp-server/src/index.ts:
  - `const feedbackCfg = feedbackConfig(process.env);` near the top; add `feedbackEnabled: Boolean(feedbackCfg)` to
    the startup `logMessage` fields.
  - Route `path === FEEDBACK_PATH` with POST or OPTIONS, BEFORE the telemetry route, with CORS
    `Access-Control-Allow-Methods: POST` and `Access-Control-Allow-Headers: content-type` (OPTIONS → 204).
  - Handler: rate limit 5 per client address per 10 minutes (own Map, cleared by its own `setInterval(..., 600_000)`
    that is `.unref()`'d and cleared in finishShutdown) → 429 `{error:'rate_limited'}`; no config → 503
    `{error:'feedback_disabled'}`; body over FEEDBACK_MAX_BYTES → 413 (write a small readBody variant taking a max,
    or give readBody a `max = TELEMETRY_MAX_BYTES` parameter); bad JSON or cleanFeedback null → 400
    `{error:'bad_feedback'}`; createIssue throws → 502 `{error:'github_failed'}` and logEvent('server',
    'feedback_failed', { error: String(err) }); success → 201 JSON FeedbackResponse and logEvent('server', 'feedback',
    { game, issue: number }). Never log the text, contact, ua or the address. All responses `content-type: application/json`.
    Rate-limit check comes first, then config, so a disabled server still answers 503 to real requests.
- packages/mp-server/test/feedback.test.mjs (new): build already ran (`npm test` builds first). Use port 8798.
  - Start a fake GitHub with `node:http` on port 8797 that records requests and answers 201
    `{"number": 42, "html_url": "https://github.com/x/y/issues/42"}`.
  - Spawn `packages/mp-server/dist/server.mjs` (cwd repo root, same as server.test.mjs) with env PORT=8798,
    FEEDBACK_GITHUB_TOKEN=test-token, FEEDBACK_GITHUB_REPO=x/y, FEEDBACK_GITHUB_API=http://127.0.0.1:8797.
  - Tests: valid POST → 201 with number 42; fake saw path `/repos/x/y/issues`, header `authorization: Bearer test-token`,
    labels ['feedback'], title starting `[Feedback] Gnome Golf:` and `@​` in the body for a text with `@someone`.
    Empty text → 400. OPTIONS → 204 with Access-Control-Allow-Origin *. Sixth POST from the same address → 429 (count
    every POST above, including the 400 one, or put the rate-limit test last with fresh counts in mind).
  - A second spawned server on port 8796 WITHOUT the token answers 503 to a valid POST.
  - Kill everything in `after` (SIGKILL fallback like server.test.mjs).
- packages/mp-server/Dockerfile: nothing to change (protocol.ts is already copied).

## Contract
Request JSON = FeedbackRequest; 201 = FeedbackResponse `{ number, url }`; errors = `{ error: string }` with
400/413/429/502/503. Env: FEEDBACK_GITHUB_TOKEN, FEEDBACK_GITHUB_REPO, FEEDBACK_LABELS, FEEDBACK_GITHUB_API.

## Done when
- `npm test -w packages/mp-server` passes (all old tests too).
- `grep -n "text" packages/mp-server/src/index.ts` shows no logging of the feedback text.

## Out of scope
tools/shell/overlay.js, tools/build-site.mjs, packages/mp/src/protocol.ts, docs.
~~~~

~~~~text
Epic: 1 Endpoint and button
Issue: 1B Feedback button in the arcade shell
Depends on: none

## Environment
Repo root /home/user/lawn-gnome-panic (Linux, node 22, Chromium at /opt/pw-browsers/chromium, `require('playwright')`
works). Another worker is editing packages/mp-server at the same time; do not touch it. Do not commit. Plain browser JS
(no TypeScript, no imports): tools/shell/overlay.js is copied as-is to site/shell/overlay.js.

## Goal
Every page with the arcade shell shows a small Feedback button beside the Arcade pull-tab and a "Feedback" button in the
overlay's action row. Both open a dialog that POSTs to the server and shows a link to the created GitHub issue.

## Read first
- tools/shell/overlay.js (one file, ~1275 lines): the ICONS table, the CSS string (`.tab-hit`, `.tab-pill`, `.btn`,
  `.toast`, `.overlay`), `mount()` (tab-hit + tab-pill, the drag handling on tabHit pointerdown/move/up that saves
  `gnome-shell-tab-x`, the `actions.append(homeLink, fsBtn, restartBtn, copyBtn)` row, the Esc / Shift+Tab keydown
  handlers near the end), and `suppressChrome`.

## Change (tools/shell/overlay.js only)
- Read config from the script tag: `const feedbackMode = scriptEl?.dataset?.mode === 'feedback';` and
  `resolveFeedbackUrl()`: `scriptEl.dataset.feedback` if set; else if `?mp=` is in the page URL, derive it
  (`new URL(mp)`, protocol ws:→http:, wss:→https:, pathname = pathname.replace(/\/ws\/?$/, '') + '/t/feedback',
  no search/hash); else if location.hostname is `localhost` or `127.0.0.1`: `http://localhost:8787/t/feedback`; else ''.
  Allow `?feedback=<url>` to override everything (for testing). When the URL is '', no feedback UI is created at all.
- Add ICONS.feedback: a 24x24 stroke speech-bubble SVG in the same style as the other icons.
- Tab button: a `<button class="fb-tab" type="button" aria-label="Send feedback" title="Send feedback">` holding the icon,
  appended to the SHADOW ROOT (not inside tabHit) and positioned to sit right of the tab: in a function
  `placeFbTab()` read `tabHit.getBoundingClientRect()` and set `fbTab.style.left = rect.right + 4 + 'px'`; call it after
  mount, on resize, and wherever the tab's `style.left` changes during drag/restore. Style: fixed, top
  `env(safe-area-inset-top, 0px)`, 44x44 hit area (transparent) with a 28px-tall rounded-bottom pill inside matching
  `.tab-pill` (same background, border, opacity 0.62, 1 on hover/focus-visible). Hidden when `suppressChrome`.
- Feedback mode (`data-mode="feedback"`, used on the game list page): do NOT create the tab-hit, toast or overlay or
  their key handlers; create only the fb-tab, placed at top-right: `right: calc(8px + env(safe-area-inset-right, 0px))`,
  with the label text "Feedback" next to the icon. Simplest: early in mount(), `if (feedbackMode) { mountFeedback(shadow, null); append host; return; }`.
- Overlay action row: `const fbBtn = createEl('button', 'btn', `${ICONS.feedback}<span>Feedback</span>`)` appended after
  copyBtn (only when the URL is set). Clicking it closes the overlay and opens the dialog.
- Dialog (one per page, inside the shadow root, z-index above .overlay): class `fb-dialog`, role="dialog",
  aria-modal="true", aria-label="Send feedback". Centered card, `width: min(440px, calc(100vw - 24px))`, max-height
  `calc(100dvh - 24px)` with scroll, respects safe-area insets, dark style matching `.toast` / `.topbar`. Contents:
  - heading "Send feedback" and a line "Bugs, ideas, anything. It goes straight to the team as a GitHub issue — don't
    include passwords or personal info."
  - `<textarea>` (required, maxlength 2000, rows 5, font-size 16px so iOS doesn't zoom), placeholder
    "What happened? What would you like?" and a live counter "0 / 2000".
  - optional `<input>` "Name or contact (optional)", maxlength 120, font-size 16px.
  - buttons Cancel and Send (`.btn` / `.btn btn-primary`, min-height 44px). Send disabled while the trimmed text is empty
    or a request is in flight (label "Sending…").
  - status line (aria-live="polite").
- Send: `fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text,
  game: currentGame, title: currentTitle, url: location.href.slice(0, 500), ua: navigator.userAgent.slice(0, 300),
  contact }) })`. 201 → replace the form with "Thanks! Filed as issue #<number>." and an `<a target="_blank"
  rel="noopener">` "View on GitHub" link to `url`, plus a Close button; clear the saved draft. 429 → "Too much
  feedback from here — try again in a few minutes." 503 → "Feedback isn't switched on for this server yet." Other
  status or network error → "Couldn't send. Check your connection and try again." (form stays, text kept).
- Draft: save textarea value to `sessionStorage['gnome-shell-feedback-draft']` on input, restore on open (try/catch).
- Keys: while the dialog is open, Esc closes it (stopPropagation so the overlay's Esc doesn't also act) and the
  overlay's Shift+Tab toggle must not fire. Keydown/keyup/keypress events inside the dialog must call
  `e.stopPropagation()` so the game underneath doesn't receive typed keys (listen on the dialog element). Focus the
  textarea on open; return focus to the opener on close. Clicking the backdrop closes.
- The fb-tab's click must not start a tab drag or toggle the overlay (it is a separate element, so it won't, but check).

## Contract
Script tag attributes: `data-feedback="<absolute url>"` (endpoint, may be absent), `data-mode="feedback"` (button
only). Request body JSON `{ text, game?, title?, url?, ua?, contact? }`; text 1..2000 chars. Responses: 201
`{ number, url }`; errors `{ error }` with 400/413/429/502/503.

## Done when
- `node --check tools/shell/overlay.js` passes.
- A Playwright script in /tmp/claude-0/s/840785166248/scratchpad/fb-check.mjs (scratch, not committed) that:
  writes a test page (scratchpad dir) with `<script defer src="file:///home/user/lawn-gnome-panic/tools/shell/overlay.js"
  data-game="gnome-golf" data-title="Gnome Golf" data-feedback="http://fb.test/t/feedback"></script>`, uses
  `page.route('http://fb.test/**', ...)` to answer 201 `{"number":7,"url":"https://github.com/x/y/issues/7"}`
  (and 204 to OPTIONS with `access-control-allow-origin: *`, and add `access-control-allow-origin: *` to the 201),
  then at viewport 390x844 and 1280x800: clicks the fb-tab inside `document.querySelector('gnome-arcade-shell').shadowRoot`,
  types text, clicks Send, sees "#7", and saves a screenshot at deviceScaleFactor 1. Also a second page with
  `data-mode="feedback"` shows the button top-right and no `.tab-hit`. Print PASS/FAIL. Look at the screenshots and fix
  overlaps (the fb-tab must not cover the Arcade pill).
- No console errors on either page.

## Out of scope
packages/mp-server/**, packages/mp/**, tools/build-site.mjs, any game.
~~~~
