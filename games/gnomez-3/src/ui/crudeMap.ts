// The hand-drawn paper map. E1 stub; E9.4 fills it.
import type { MapKnowledge } from '../sim/rumours';

export function createCrudeMap(ui: HTMLElement): { show(knowledge: MapKnowledge): void; hide(): void } {
  void ui;
  return { show() {}, hide() {} };
}
