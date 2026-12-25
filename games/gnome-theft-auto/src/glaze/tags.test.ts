// W4-6: the Pay 'n' Glaze menu shows exactly what a vehicle's `customize` tags say, and no menu code names a vehicle.
import { describe, expect, it } from 'vitest';
import { VEHICLES } from '../config';
import { glazePanelsFor } from './glazePanels';
import { CUSTOMIZE_TAGS, type CustomizeTag, type VehicleKind, type VehicleSpec } from '../types';
import { OPTION_FOR_TAG, customizationsFor, offers } from './tags';
import { registerCraftPanels } from '../craft/craftPanels';

registerCraftPanels();

const kinds = Object.keys(VEHICLES) as VehicleKind[];
// node:fs is loaded untyped: the game's tsconfig has no node types (the browser build never sees this file).
const NODE_FS = 'node:fs';
type Fs = { readFileSync(p: URL, enc: 'utf8'): string };

describe('customize tags (W4-6)', () => {
  it('every tag has exactly one option and every option has a tag', () => {
    expect(Object.keys(OPTION_FOR_TAG).sort()).toEqual([...CUSTOMIZE_TAGS].sort());
    for (const t of CUSTOMIZE_TAGS) expect(OPTION_FOR_TAG[t].tag).toBe(t);
  });

  it('every vehicle declares its tags and they are real tags', () => {
    for (const k of kinds) {
      const tags = VEHICLES[k].customize;
      expect(tags, k).toBeDefined();
      for (const t of tags ?? []) expect(CUSTOMIZE_TAGS, `${k}:${t}`).toContain(t);
      expect(new Set(tags).size, `${k} has a duplicate tag`).toBe(tags?.length);
    }
  });

  it("each vehicle's options equal its tags exactly", () => {
    for (const k of kinds) {
      const spec = VEHICLES[k];
      const got = customizationsFor(spec).map((o) => o.tag).sort();
      expect(got, k).toEqual([...(spec.customize ?? [])].sort());
    }
  });

  it('a vehicle without a tag shows no option of that kind', () => {
    const lacking = (t: CustomizeTag): VehicleSpec[] => kinds.map((k) => VEHICLES[k]).filter((s) => !s.customize?.includes(t));
    for (const t of CUSTOMIZE_TAGS) {
      for (const spec of lacking(t)) {
        expect(customizationsFor(spec).some((o) => o.tag === t), `${spec.kind} ${t}`).toBe(false);
        expect(offers(spec, t)).toBe(false);
      }
    }
    expect(customizationsFor({})).toEqual([]);
    expect(customizationsFor({ customize: [] })).toEqual([]);
  });

  it('the menu tabs are the panels of the vehicle options, nothing more', () => {
    for (const k of kinds) {
      const spec = VEHICLES[k];
      const wanted = [...new Set(customizationsFor(spec).map((o) => o.panel))].sort();
      const tabs = glazePanelsFor(spec).map((p) => p.id).sort();
      expect(tabs, k).toEqual(wanted);
    }
  });

  it('different vehicles show different lists (a sports-style car vs a golf cart)', () => {
    const car = customizationsFor(VEHICLES['euro-hatch']).map((o) => o.tag);
    const cart = customizationsFor(VEHICLES['golf-cart']).map((o) => o.tag);
    expect(car).toContain('spoiler');
    expect(cart).not.toContain('spoiler');
    expect(cart).toContain('paint');
    expect(customizationsFor(VEHICLES.taxi).map((o) => o.tag)).toEqual(['repair']);
  });

  it('the menu code has no vehicle-name or kind checks left', async () => {
    const fs = (await import(/* @vite-ignore */ NODE_FS)) as Fs;
    const root = new URL('../', import.meta.url);
    const files = [
      'glaze/glazePanels.ts', 'glaze/glazeShop.ts', 'glaze/glazeUi.ts', 'glaze/glazePanelPaint.ts', 'glaze/glazePanelWheels.ts', 'glaze/glazePanelLights.ts',
      'glaze/glazePanelBody.ts', 'glaze/glazePanelTrim.ts', 'glaze/glazePanelRepair.ts', 'craft/craftPanels.ts', 'craft/craftShop.ts', 'glaze/tags.ts',
    ];
    const forbiddenWords = ['isGlazeKind', 'isCraftKind', 'GLAZE_KINDS', 'CRAFT_GLAZE_KINDS', 'NO_RIG_PANELS', 'appliesTo', 'tuneApplies'];
    const quotedKind = new RegExp(`['"\`](${kinds.map((k) => k.replace(/[-]/g, '\\-')).join('|')})['"\`]`);
    for (const f of files) {
      // Drop comments: they may name a vehicle as an example.
      const code = fs.readFileSync(new URL(f, root), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
      for (const w of forbiddenWords) expect(code.includes(w), `${f} uses ${w}`).toBe(false);
      expect(/\bkind\s*===|===\s*[\w.]*kind\b|\bkind\s*!==|\.name\s*===/.test(code), `${f} compares a kind or name`).toBe(false);
      const m = quotedKind.exec(code);
      expect(m, `${f} names a vehicle: ${m?.[0]}`).toBeNull();
    }
  });
});
