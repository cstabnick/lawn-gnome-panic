// The Rutbottom Dirt Bowl's plan: everything inside the site, clear of the road, the pit gap kept, the stories told, and
// createRutbottom builds into a scene with colliders.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { installFakeDom } from '../testing/fakeDom';
import { siteRect } from '../worldBuild/sites';
import { TRACKS } from '../raceTrack/tracks';
import { CLARY_SPOT, PIT_GAP, TEASEL_SPOT } from './spots';

installFakeDom();
const { buildBowlPlan, jumpLips, IMPOUND_RECT } = await import('./plan');
const { createRutbottom } = await import('./index');

const T = TRACKS.rutbottom;
const R = siteRect('dirt-track');
const plan = buildBowlPlan();
const inside = (x: number, z: number): boolean => x >= R.minX && x <= R.maxX && z >= R.minZ && z <= R.maxZ;

describe('rutbottom plan', () => {
  it('keeps every prop, barrier, sign and resident inside the site', () => {
    for (const p of [...plan.barriers, ...plan.props, ...plan.signs, ...plan.residents, ...plan.stands]) {
      expect(inside(p.x, p.z), `${'id' in p ? p.id : 'sign'} at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`).toBe(true);
    }
  });

  it('keeps props (not barriers or signs) off the road', () => {
    for (const p of plan.props) {
      const l = T.locate(p.x, p.z, 60);
      if (l) expect(l.dist, `${p.id} at ${p.x}, ${p.z}`).toBeGreaterThan(T.def.width / 2 + 1);
    }
  });

  it('lines both sides with hay bales and leaves the pit gap open', () => {
    const bales = plan.barriers.filter((b) => b.id === 'hay-bale');
    expect(bales.length).toBeGreaterThan(300);
    expect(plan.barriers.filter((b) => b.id === 'speedway-tyre-stack').length).toBeGreaterThan(10);
    let outside = 0, inGap = 0;
    for (const b of bales) {
      const l = T.locate(b.x, b.z, 30);
      if (!l) continue;
      if (l.lat > 0) outside++;
      if (l.lat > 0 && l.s >= PIT_GAP.from + 2 && l.s <= PIT_GAP.to - 2) inGap++;
    }
    expect(outside).toBeGreaterThan(100);
    expect(inGap).toBe(0);
    // ... while the infield side is unbroken there.
    expect(bales.some((b) => { const l = T.locate(b.x, b.z, 30); return !!l && l.lat < 0 && l.s >= PIT_GAP.from && l.s <= PIT_GAP.to; })).toBe(true);
  });

  it('tells its stories: vignettes, signs, residents', () => {
    expect(plan.vignettes.length).toBeGreaterThanOrEqual(4);
    for (const v of plan.vignettes) expect(v.story.length, v.id).toBeGreaterThan(30);
    expect(plan.signs.length).toBeGreaterThanOrEqual(6);
    expect(plan.residents.length).toBeGreaterThanOrEqual(3);
    const text = plan.signs.map((s) => s.text).join('\n');
    for (const t of ['WHOOPS', 'THE BERM', 'Spectators WILL get muddy', 'Knobblies only', 'hosing down', 'est. the year it rained']) {
      expect(text).toContain(t);
    }
  });

  it('names every corner on a board, with cow pats at Cowpat Corner', () => {
    const text = plan.signs.map((s) => s.text).join('\n');
    for (const n of ['HAY FEVER', 'THE BERM', 'GRAVEL HAT', 'MUDGUARD DIP', 'COWPAT CORNER', 'LAST ORDERS']) expect(text).toContain(n);
    const pats = plan.props.filter((p) => p.id === 'cow-pat');
    expect(pats.length).toBeGreaterThanOrEqual(2);
    for (const p of pats) {
      expect(Math.hypot(p.x - 1075, p.z + 762), 'cow pat by Cowpat Corner').toBeLessThan(30);
      const l = T.locate(p.x, p.z, 30);
      if (l) expect(l.dist).toBeGreaterThan(T.def.width / 2 + 1);
    }
  });

  it('marks both jumps: a board before each, a tyre wall each side of the lip, lips for the lip line', () => {
    const text = plan.signs.map((s) => s.text).join('\n');
    expect(text).toContain("CLARY'S HUMP");
    expect(text).toContain("TEASEL'S TABLE");
    const lips = jumpLips();
    expect(lips.map((l) => l.id)).toEqual(T.def.jumps.map((j) => j.id));
    for (const lip of lips) {
      const walls = plan.barriers.filter((b) => {
        if (b.id !== 'tyre-wall') return false;
        const l = T.locate(b.x, b.z, 20);
        return !!l && Math.abs(l.s - lip.s) < 3 && Math.abs(l.lat) < T.def.width / 2 + 3;
      });
      expect(walls.some((w) => T.locate(w.x, w.z, 20)!.lat > 0), `${lip.id} wall outside`).toBe(true);
      expect(walls.some((w) => T.locate(w.x, w.z, 20)!.lat < 0), `${lip.id} wall infield`).toBe(true);
    }
  });

  it('breaks the bale rows with tyre walls, sponsor boards and marshal posts', () => {
    expect(plan.barriers.filter((b) => b.id === 'tyre-wall').length).toBeGreaterThan(20);
    expect(plan.barriers.filter((b) => b.id === 'marshal-post').length).toBeGreaterThan(3);
    expect(plan.props.filter((p) => p.id === 'speedway-banner').length).toBeGreaterThan(8);
    // No two bales of one side are further apart than a bike gap except at a break (<= 12 m, measured on the centre line) or the pit gap.
    const bales = plan.barriers.filter((b) => b.id === 'hay-bale').map((b) => ({ b, l: T.locate(b.x, b.z, 30) })).filter((e) => e.l && e.l.lat > 0);
    bales.sort((a, c) => a.l!.s - c.l!.s);
    for (let i = 1; i < bales.length; i++) {
      const gap = bales[i].l!.s - bales[i - 1].l!.s;
      const inGap = bales[i - 1].l!.s < PIT_GAP.to && bales[i].l!.s > PIT_GAP.from;
      if (!inGap && gap < 30) expect(gap, `outside bale gap at s ${bales[i - 1].l!.s.toFixed(0)}`).toBeLessThan(20);
    }
  });

  it('stands a gate frame across the lane, lettered on both faces, with solid posts and a ticket barrel', () => {
    const frame = plan.props.find((p) => p.id === 'rutbottom-gate-frame');
    expect(frame).toBeDefined();
    expect(Math.min(...plan.lane.map(([x, z]) => Math.hypot(x - frame!.x, z - frame!.z)))).toBeLessThan(2);
    expect(frame!.solid).toBeUndefined();
    const lettered = plan.signs.filter((s) => s.text.startsWith('RUTBOTTOM DIRT BOWL') && Math.hypot(s.x - frame!.x, s.z - frame!.z) < 1);
    expect(lettered.length).toBe(2);
    const posts = plan.colliders.filter((c) => c.h > 4 && Math.hypot(c.x - frame!.x, c.z - frame!.z) > 3 && Math.hypot(c.x - frame!.x, c.z - frame!.z) < 4);
    expect(posts.length).toBe(2);
    expect(plan.props.some((p) => p.id === 'ticket-barrel')).toBe(true);
  });

  it('puts the Carburettors camp deep in the infield and a muddy bucket at the bike wash', () => {
    expect(plan.vignettes.some((v) => v.story.includes("Carburettors' summer home"))).toBe(true);
    const camp = plan.props.filter((p) => ['caravan', 'trailer-home', 'hunter-tent', 'campfire', 'euro-washing-line'].includes(p.id));
    expect(camp.length).toBeGreaterThanOrEqual(6);
    for (const p of camp) {
      const l = T.locate(p.x, p.z, 80);
      expect(l ? l.dist : 80, `${p.id} from the road`).toBeGreaterThan(15 + T.def.width / 2);
    }
    expect(plan.props.some((p) => p.id === 'tin-pail')).toBe(true);
    expect(plan.props.some((p) => p.id === 'glaze-stage-bucket' || p.id === 'glaze-mud-bucket')).toBe(false);
  });

  it('keeps the Impound rectangle free of every prop and collider', () => {
    const r = IMPOUND_RECT;
    const hit = (x: number, z: number, pad: number): boolean => x > r.minX - pad && x < r.maxX + pad && z > r.minZ - pad && z < r.maxZ + pad;
    for (const p of plan.props) {
      const pad = p.solid ? ('r' in p.solid ? p.solid.r : Math.max(p.solid.w, p.solid.d) / 2) : 0.3;
      expect(hit(p.x, p.z, pad), `${p.id} at ${p.x}, ${p.z}`).toBe(false);
    }
    for (const b of plan.barriers) expect(hit(b.x, b.z, 0.5), `${b.id} at ${b.x}, ${b.z}`).toBe(false);
    for (const c of plan.colliders) expect(hit(c.x, c.z, Math.max(c.hw, c.hd)), `collider at ${c.x}, ${c.z}`).toBe(false);
  });

  it('keeps colliders and residents clear of the quest givers', () => {
    for (const [x, z] of [[CLARY_SPOT.x, CLARY_SPOT.z], [TEASEL_SPOT.x, TEASEL_SPOT.z]] as const) {
      for (const p of plan.props) {
        if (!p.solid) continue;
        expect(Math.hypot(p.x - x, p.z - z), `${p.id} by (${x}, ${z})`).toBeGreaterThan(2);
      }
      for (const c of plan.colliders) expect(Math.hypot(c.x - x, c.z - z)).toBeGreaterThan(c.hw + 1.5);
    }
  });
});

describe('createRutbottom', () => {
  it('builds the bowl into a scene and adds colliders', () => {
    const scene = new THREE.Scene();
    const world = { boxes: [] } as unknown as Parameters<typeof createRutbottom>[1];
    const toasts: string[] = [];
    const area = createRutbottom(scene, world, { toast: (t) => toasts.push(t), unlock: () => undefined, increment: () => undefined });
    expect(world.boxes.length).toBeGreaterThan(300);
    const names = scene.children.map((c) => c.name);
    for (const n of ['rutbottom-road', 'rutbottom-runoff', 'rutbottom-line', 'rutbottom-grid', 'rutbottom-pit-lane']) expect(names).toContain(n);
    expect(area.blips()[0]).toMatchObject({ x: 1200, z: -650, label: 'Rutbottom Dirt Bowl' });
    area.update(0.016, 1200, -650, 0);
  });
});
