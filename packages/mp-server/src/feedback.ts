// Feedback from the arcade's Feedback button, filed as a GitHub issue. Pure except createIssue (one HTTPS call).
// The token is FEEDBACK_GITHUB_TOKEN, read from the server's environment only; it never reaches the browser.
// Nothing here logs: the caller logs counts and issue numbers, never the text, contact, browser or address.
import { FEEDBACK_MAX_CHARS } from '../../mp/src/protocol';
import type { FeedbackRequest, FeedbackResponse } from '../../mp/src/protocol';

export interface FeedbackConfig {
  token: string;
  repo: string;
  labels: string[];
  api: string;
}

/** The config from the environment, or null when no token is set (feedback is then disabled). */
export function feedbackConfig(env: NodeJS.ProcessEnv): FeedbackConfig | null {
  const token = env.FEEDBACK_GITHUB_TOKEN ?? '';
  if (!token) return null;
  return {
    token,
    repo: env.FEEDBACK_GITHUB_REPO || 'cstabnick/lawn-gnome-panic',
    labels: (env.FEEDBACK_LABELS ?? 'feedback').split(',').map((s) => s.trim()).filter(Boolean),
    api: (env.FEEDBACK_GITHUB_API || 'https://api.github.com').replace(/\/$/, ''),
  };
}

/** Control characters except tab and newline (\r included, so CRLF becomes LF). */
const CONTROL_RE = /[\u0000-\u0008\u000b-\u001f\u007f]/g;

function clean(s: string): string {
  return s.replace(CONTROL_RE, '');
}

/** The first n characters (code points), with the rest dropped. */
function cut(s: string, n: number): string {
  const chars = Array.from(s);
  return chars.length > n ? chars.slice(0, n).join('') : s;
}

/** An optional field: a string, cleaned, trimmed and cut to max. Anything else, or an empty result, is undefined. */
function optional(v: unknown, max: number): string | undefined {
  if (typeof v !== 'string') return undefined;
  const s = cut(clean(v).trim(), max);
  return s || undefined;
}

/** A FeedbackRequest from untrusted JSON, or null when the text is missing or out of range. */
export function cleanFeedback(raw: unknown): FeedbackRequest | null {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return null;
  const o = raw as Record<string, unknown>;
  if (typeof o.text !== 'string') return null;
  const text = clean(o.text).trim();
  const n = Array.from(text).length;
  if (n < 1 || n > FEEDBACK_MAX_CHARS) return null;
  const out: FeedbackRequest = { text };
  const game = optional(o.game, 64);
  const title = optional(o.title, 120);
  const url = optional(o.url, 500);
  const ua = optional(o.ua, 300);
  const contact = optional(o.contact, 120);
  if (game !== undefined) out.game = game;
  if (title !== undefined) out.title = title;
  if (url !== undefined) out.url = url;
  if (ua !== undefined) out.ua = ua;
  if (contact !== undefined) out.contact = contact;
  return out;
}

/** Defuses mentions (@name) and issue or PR references (#123) with a zero-width space. */
function neutral(s: string): string {
  return s.replace(/@/g, '@\u200b').replace(/#(?=\d)/g, '#\u200b');
}

/** Inside a table cell: no pipes, no line breaks, no backticks that would close the code span. */
function cell(s: string): string {
  return s.replace(/\|/g, '\\|').replace(/[\r\n]+/g, ' ');
}

/** The GitHub issue for a piece of feedback: title and markdown body. */
export function issueFor(f: FeedbackRequest): { title: string; body: string } {
  const firstLine = cut(f.text.split('\n')[0].trim(), 60);
  const cutLine = Array.from(f.text.split('\n')[0].trim()).length > 60;
  const title = `[Feedback] ${neutral(f.title || f.game || 'Arcade')}: ${neutral(firstLine)}${cutLine ? '…' : ''}`;

  const quoted = f.text
    .split('\n')
    .map((line) => `> ${neutral(line)}`)
    .join('\n');

  const rows: string[] = [];
  if (f.game) rows.push(`| Game | ${cell(neutral(f.game))} |`);
  if (f.url) rows.push(`| Page | \`${cell(neutral(f.url)).replace(/`/g, "'")}\` |`);
  if (f.ua) rows.push(`| Browser | \`${cell(neutral(f.ua)).replace(/`/g, "'")}\` |`);
  if (f.contact) rows.push(`| Contact | ${cell(neutral(f.contact))} |`);

  const table = rows.length ? `\n\n| | |\n|---|---|\n${rows.join('\n')}` : '';
  const body = `${quoted}${table}\n\n_Sent from the in-game Feedback button._`;
  return { title, body };
}

/** Files the feedback as an issue. Throws Error(`github <status>`) on a non-2xx answer. */
export async function createIssue(
  cfg: FeedbackConfig,
  f: FeedbackRequest,
  fetchFn: typeof fetch = fetch,
): Promise<FeedbackResponse> {
  const { title, body } = issueFor(f);
  const payload: { title: string; body: string; labels?: string[] } = { title, body };
  if (cfg.labels.length) payload.labels = cfg.labels;
  const res = await fetchFn(`${cfg.api}/repos/${cfg.repo}/issues`, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${cfg.token}`,
      accept: 'application/vnd.github+json',
      'x-github-api-version': '2022-11-28',
      'user-agent': 'lawn-gnome-feedback',
      'content-type': 'application/json',
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`github ${res.status}`);
  const json = (await res.json()) as { number: number; html_url: string };
  return { number: json.number, url: json.html_url };
}
