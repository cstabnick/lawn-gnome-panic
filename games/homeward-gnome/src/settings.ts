import { SETTINGS_KEY } from './config';
export interface Settings { tiltLean: boolean; grass: 0 | 1 | 2; camSens: number; music: number; sfx: number }
export const DEFAULT_SETTINGS: Settings = { tiltLean: false, grass: 1, camSens: 1, music: 0.5, sfx: 0.8 };
export function loadSettings(): Settings {
  try { return { ...DEFAULT_SETTINGS, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? '{}') }; }
  catch { return { ...DEFAULT_SETTINGS }; }
}
export function saveSettings(s: Settings): void {
  try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(s)); } catch { /* private mode */ }
}
