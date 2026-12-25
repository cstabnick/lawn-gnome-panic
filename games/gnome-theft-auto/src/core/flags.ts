// URL flags (docs/roadmaps/gta-refactor-review.md, epic 3): every `?name` the game reads goes through here, parsed once,
// with a doc line, so the README table of flags can be generated from one list.
export type FlagKind = 'dev' | 'player';
export interface FlagDef { name: string; doc: string; kind: FlagKind }

const defs = new Map<string, FlagDef>();
let params: URLSearchParams | null = null;

function search(): URLSearchParams {
  if (!params) params = new URLSearchParams(typeof location !== 'undefined' ? location.search : '');
  return params;
}

/** Test hook: parse this query string instead of location.search (null = reparse location.search). */
export function setFlagSearch(q: string | null): void {
  params = q === null ? null : new URLSearchParams(q);
}

/** Declare a flag (idempotent) and read it: the raw value ('' when present without a value), or null when absent. */
export function flag(name: string, opts: { doc: string; kind: FlagKind }): string | null {
  if (!defs.has(name)) defs.set(name, { name, doc: opts.doc, kind: opts.kind });
  return search().get(name);
}

/** True when the flag is present and not '0' / 'false' / 'off'. */
export function flagOn(name: string, opts: { doc: string; kind: FlagKind }): boolean {
  const v = flag(name, opts);
  return v !== null && v !== '0' && v !== 'false' && v !== 'off';
}

/** A numeric flag, or `fallback` when absent or not a finite number. */
export function flagNumber(name: string, opts: { doc: string; kind: FlagKind }, fallback: number): number {
  const v = flag(name, opts);
  const n = v === null || v === '' ? NaN : Number(v);
  return Number.isFinite(n) ? n : fallback;
}

/** Every flag declared so far (for the generated README table). */
export function declaredFlags(): FlagDef[] {
  return [...defs.values()].sort((a, b) => a.name.localeCompare(b.name));
}
