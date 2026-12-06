// The Pay 'n' Glaze tab registry: which panels the shop shows, in what order, for which vehicle (by its customize tags).
// Extension point: a new tab (e.g. boat or plane tuning) is a Panel (glazeUi.ts) plus one registerGlazePanel call; the shop
// (glazeShop.ts) asks glazePanelsFor(spec) on every open and builds only those tabs. Panel.tags names what a tab sells; the vehicle's own `customize` tags decide.
import type { Panel } from './glazeUi';
import { paintPanel } from './glazePanelPaint';
import { wheelsPanel } from './glazePanelWheels';
import { lightsPanel } from './glazePanelLights';
import { bodyPanel } from './glazePanelBody';
import { trimPanel } from './glazePanelTrim';
import { repairPanel } from './glazePanelRepair';
import { customizationsFor } from './glaze/tags';
import type { VehicleSpec } from './types';

const registry: { panel: Panel; order: number }[] = [];

/** Add a tab (or replace the one with the same id). Lower `order` comes first; the built-ins use 10, 20, 30, 40, 50. */
export function registerGlazePanel(panel: Panel, order = 100): void {
  const i = registry.findIndex((r) => r.panel.id === panel.id);
  if (i >= 0) registry.splice(i, 1);
  registry.push({ panel, order });
  registry.sort((a, b) => a.order - b.order);
}

/** The tabs for this vehicle, in order: a tab shows when the vehicle offers at least one of the tags it sells (glaze/tags.ts customizationsFor). */
export function glazePanelsFor(spec: Pick<VehicleSpec, 'customize'>): Panel[] {
  const panelIds = new Set(customizationsFor(spec).map((o) => o.panel));
  return registry.filter((r) => panelIds.has(r.panel.id)).map((r) => r.panel);
}

registerGlazePanel(paintPanel, 10);
registerGlazePanel(wheelsPanel, 20);
registerGlazePanel(lightsPanel, 30);
registerGlazePanel(bodyPanel, 40);
registerGlazePanel(trimPanel, 50);
registerGlazePanel(repairPanel, 60);
