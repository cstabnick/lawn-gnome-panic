// Scene setup pref, kept per browser: when you come back after a day or more, a short place-and-who intro plays before a
// story scene. Changing it fires `gta:scene-setup`. The Options row is registered at import time.
import { registerOption } from '../engine/optionsRegistry';

const SETUP_KEY = 'gta.sceneSetup';

function read(key: string): string | null {
  try { return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null; } catch { return null; }
}
function write(key: string, value: string): void {
  try { if (typeof localStorage !== 'undefined') localStorage.setItem(key, value); } catch { /* per-session only */ }
}

let setup = read(SETUP_KEY) !== 'off';

const changed = (): void => {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event('gta:scene-setup'));
};

export const getSceneSetup = (): boolean => setup;
export function setSceneSetup(on: boolean): void {
  setup = on;
  write(SETUP_KEY, on ? 'on' : 'off');
  changed();
}

registerOption({
  section: 'world', id: 'scene-setup', label: 'Scene setup', order: 50, kind: 'toggle', watch: 'gta:scene-setup',
  desc: 'A short place-and-who intro before a story scene when you come back after a day or more.',
  get: getSceneSetup,
  set: setSceneSetup,
});
