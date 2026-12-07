// Site script engine: runs the beats of each nearby site (enter area, hold, use, owner, time, flag). E9.2.
import type { PlacedSite, SiteId } from '../game/types';
import type { Area, Beat, ScriptState, SiteHost, SiteScript, Trigger } from './scriptTypes';
import { SITE_PACKS } from './packs';

export interface SiteScripts {
  /** The placed sites of the world (set once; the engine only evaluates sites within 1.5 footprints of the player). */
  setSites(sites: readonly PlacedSite[]): void;
  /** Extra beats (vignette notes) appended to a site's script; call after setSites. */
  addBeats(site: SiteId, beats: SiteScript['beats']): void;
  /** One frame. Returns consumedUse = a `use` beat took this frame's Use press, so main3d must not also search or drink. */
  step(dt: number): { consumedUse: boolean };
  /** The hint for the nearest waiting `use` beat in range (its label), or null. */
  hint(): string | null;
  state(): Partial<Record<SiteId, ScriptState>>;
  load(state: Partial<Record<SiteId, ScriptState>>): void;
}

const COOLDOWN_DEFAULT_S = 5;
const BAG_FULL = 'Your bag is full.';

interface BeatRt { hold: number[]; cooldown: number }

interface SiteRec {
  site: PlacedSite;
  /** Activation radius in tiles (1.5 * the larger footprint side); 0 when the site has no pack. */
  radius: number;
  beats: Beat[];
  ids: Set<string>;
  st: ScriptState;
  rt: Map<string, BeatRt>;
}

type Point = { x: number; y: number };
type Mode = 'step' | 'hint';

export function createSiteScripts(host: SiteHost, scripts: Record<string, SiteScript>): SiteScripts {
  let recs: SiteRec[] = [];
  const pending = new Map<SiteId, Beat[]>();

  function rtOf(rec: SiteRec, beat: Beat): BeatRt {
    let r = rec.rt.get(beat.id);
    if (!r) {
      r = { hold: beat.when.map(() => 0), cooldown: 0 };
      rec.rt.set(beat.id, r);
    }
    return r;
  }

  function addTo(rec: SiteRec, beat: Beat) {
    if (rec.ids.has(beat.id)) return;
    rec.ids.add(beat.id);
    rec.beats.push(beat);
    rtOf(rec, beat);
  }

  function centre(site: PlacedSite, a: Area): Point {
    return { x: site.tileX + a.dx, y: site.tileY + a.dy };
  }

  function inside(site: PlacedSite, a: Area, p: Point): boolean {
    const c = centre(site, a);
    const ddx = p.x - c.x;
    const ddy = p.y - c.y;
    return ddx * ddx + ddy * ddy <= a.r * a.r;
  }

  function isActive(rec: SiteRec, p: Point): boolean {
    if (rec.radius <= 0) return false;
    const ddx = p.x - rec.site.tileX;
    const ddy = p.y - rec.site.tileY;
    return ddx * ddx + ddy * ddy <= rec.radius * rec.radius;
  }

  function timeOk(from: number, to: number): boolean {
    const h = host.hour();
    return from <= to ? h >= from && h < to : h >= from || h < to;
  }

  function ownsOk(site: PlacedSite, who: 'player' | 'any'): boolean {
    const owner = host.owner(site.id);
    if (owner < 0) return false;
    if (who === 'any') return true;
    const pf = host.playerFaction();
    return pf >= 0 && owner === pf;
  }

  /** One trigger. In 'step' mode a use trigger needs `press` and its item; in 'hint' mode it only needs the area. */
  function holds(rec: SiteRec, t: Trigger, rt: BeatRt, i: number, p: Point, mode: Mode, press: boolean): boolean {
    switch (t.kind) {
      case 'enter': return inside(rec.site, t.area, p);
      case 'hold': return rt.hold[i] >= t.seconds;
      case 'use': {
        if (!inside(rec.site, t.area, p)) return false;
        if (mode === 'hint') return true;
        if (!press) return false;
        if (t.item !== undefined && host.count(t.item) < (t.n ?? 1)) return false;
        return true;
      }
      case 'owns': return ownsOk(rec.site, t.who);
      case 'time': return timeOk(t.fromHour, t.toHour) && (t.area === undefined || inside(rec.site, t.area, p));
      case 'flag': return rec.st.flags.includes(t.key);
    }
  }

  function isDone(rec: SiteRec, beat: Beat): boolean {
    return beat.once !== false && rec.st.done.includes(beat.id);
  }

  return {
    setSites(sites) {
      recs = sites.map((site) => {
        const pack = SITE_PACKS.find((p) => p.id === site.id);
        const script = pack ? scripts[pack.script] : undefined;
        const rec: SiteRec = {
          site,
          radius: pack ? 1.5 * Math.max(pack.rules.footprint.w, pack.rules.footprint.h) : 0,
          beats: [],
          ids: new Set(),
          st: { flags: [], done: [] },
          rt: new Map(),
        };
        for (const b of script?.beats ?? []) addTo(rec, b);
        for (const b of pending.get(site.id) ?? []) addTo(rec, b);
        pending.delete(site.id);
        return rec;
      });
    },

    addBeats(site, beats) {
      const rec = recs.find((r) => r.site.id === site);
      if (!rec) {
        const list = pending.get(site) ?? [];
        list.push(...beats);
        pending.set(site, list);
        return;
      }
      for (const b of beats) addTo(rec, b);
    },

    step(dt) {
      // Read the Use press once per frame, even when nothing runs, so the host can clear it.
      let press = host.usePressed();
      let consumedUse = false;
      if (!host.playerActive()) {
        for (const rec of recs) for (const rt of rec.rt.values()) rt.hold.fill(0);
        return { consumedUse: false };
      }
      const p = host.playerTile();

      for (const rec of recs) {
        const active = isActive(rec, p);
        for (const beat of rec.beats) {
          const rt = rtOf(rec, beat);
          if (!active) { rt.hold.fill(0); continue; }
          if (rt.cooldown > 0) rt.cooldown -= dt;
          beat.when.forEach((t, i) => {
            if (t.kind === 'hold') rt.hold[i] = inside(rec.site, t.area, p) ? rt.hold[i] + dt : 0;
          });
          if (isDone(rec, beat)) continue;
          if (beat.once === false && rt.cooldown > 0) continue;
          if (!beat.when.every((t, i) => holds(rec, t, rt, i, p, 'step', press))) continue;

          // Effects first; a full bag stops the beat before it is marked done or any item is taken.
          let ok = true;
          for (const e of beat.then) {
            switch (e.do) {
              case 'say': host.say(e.text, e.ms); break;
              case 'note': host.note(e.title, e.body); break;
              case 'give':
                if (!host.give(e.item, e.n)) { host.say(BAG_FULL); ok = false; }
                break;
              case 'take': host.take(e.item, e.n); break;
              case 'flag':
                if (!rec.st.flags.includes(e.key)) rec.st.flags.push(e.key);
                break;
              case 'lit': host.setLit(rec.site.id, e.on); break;
              case 'rumour': host.hearRumour(rec.site.id, e.quality); break;
            }
            if (!ok) break;
          }
          if (!ok) continue;

          let usesUse = false;
          for (const t of beat.when) {
            if (t.kind !== 'use') continue;
            usesUse = true;
            if (t.take && t.item !== undefined) host.take(t.item, t.n ?? 1);
          }
          if (beat.once !== false) rec.st.done.push(beat.id);
          else rt.cooldown = beat.cooldownS ?? COOLDOWN_DEFAULT_S;
          rt.hold.fill(0);
          if (usesUse) {
            consumedUse = true;
            press = false;
          }
        }
      }
      return { consumedUse };
    },

    hint() {
      if (!host.playerActive()) return null;
      const p = host.playerTile();
      let best: string | null = null;
      let bestD = Infinity;
      for (const rec of recs) {
        if (!isActive(rec, p)) continue;
        for (const beat of rec.beats) {
          if (isDone(rec, beat)) continue;
          const rt = rtOf(rec, beat);
          if (beat.once === false && rt.cooldown > 0) continue;
          beat.when.forEach((t, i) => {
            if (t.kind !== 'use' || !inside(rec.site, t.area, p)) return;
            const others = beat.when.every((o, j) => j === i || holds(rec, o, rt, j, p, 'hint', false));
            if (!others) return;
            const c = centre(rec.site, t.area);
            const d = Math.hypot(c.x - p.x, c.y - p.y);
            if (d < bestD) { bestD = d; best = t.label; }
          });
        }
      }
      return best;
    },

    state() {
      const out: Partial<Record<SiteId, ScriptState>> = {};
      for (const rec of recs) {
        if (rec.st.flags.length === 0 && rec.st.done.length === 0) continue;
        out[rec.site.id] = { flags: [...rec.st.flags], done: [...rec.st.done] };
      }
      return out;
    },

    load(state) {
      for (const rec of recs) {
        const s = state[rec.site.id];
        rec.st = s ? { flags: [...s.flags], done: [...s.done] } : { flags: [], done: [] };
        for (const rt of rec.rt.values()) { rt.hold.fill(0); rt.cooldown = 0; }
      }
    },
  };
}
