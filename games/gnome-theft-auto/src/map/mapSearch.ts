// Big-map search: pure, no DOM. Matches the names the markers already carry (quest title, label, place-kind name).
import type { Blip } from '../types';

export interface MapSearchHit {
  /** Index into the blip list that was searched. */
  index: number;
  blip: Blip;
  /** The name that matched (shown in the result list). */
  name: string;
  /** Lower is better. */
  rank: number;
}

export interface MapSearchOpts {
  /** Max hits. Default 12. */
  max?: number;
  /** Display name of a place kind (e.g. 'hospital' -> 'Hospital'), used when a blip has no quest or label. */
  kindName?: (kind: string) => string | undefined;
  /** Blips to skip (hidden legend kinds). Default: none. */
  skip?: (b: Blip) => boolean;
}

const DEFAULT_MAX = 12;
const WORD_SPLIT = /[^\p{L}\p{N}']+/u;

/** The name a blip is searched by, or undefined when it has none. */
function blipName(b: Blip, opts: MapSearchOpts): string | undefined {
  const name = b.quest ?? b.label ?? (b.kind ? opts.kindName?.(b.kind) : undefined);
  if (name === undefined || name.trim() === '') return undefined;
  return name;
}

/** Ranked matches for `query`, best first, at most opts.max (12). Empty or blank query: []. */
export function searchBlips(blips: readonly Blip[], query: string, opts: MapSearchOpts = {}): MapSearchHit[] {
  const tokens = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return [];
  const whole = tokens.join(' ');
  const max = opts.max ?? DEFAULT_MAX;

  const hits: (MapSearchHit & { len: number })[] = [];
  blips.forEach((blip, index) => {
    if (opts.skip?.(blip)) return;
    const name = blipName(blip, opts);
    if (name === undefined) return;

    const lower = name.toLowerCase();
    const words = lower.split(WORD_SPLIT).filter(Boolean);
    let allWordPrefix = true;
    for (const token of tokens) {
      if (words.some((w) => w.startsWith(token))) continue;
      allWordPrefix = false;
      // Weaker fallback: the token appears somewhere inside the name.
      if (!lower.includes(token)) return;
    }

    const rank = lower.startsWith(whole) ? 0 : allWordPrefix ? 1 : 2;
    hits.push({ index, blip, name, rank, len: name.length });
  });

  hits.sort((a, b) => a.rank - b.rank || a.len - b.len || a.index - b.index);
  return hits.slice(0, max).map(({ index, blip, name, rank }) => ({ index, blip, name, rank }));
}
