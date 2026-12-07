// Keyboard, gamepad and touch input folded into one InputFrame. E1 stub; E5.1 fills it, E8.5 adds the drive mode.
import type { InputFrame } from './types';

export function emptyInput(source: InputFrame['source'] = 'keyboard'): InputFrame {
  return {
    moveX: 0, moveY: 0, lookX: 0, lookY: 0,
    sprint: false, crouch: false, jumpVault: false, use: false, attack: false, aim: false,
    map: false, board: false, enterExit: false,
    steer: 0, throttle: 0, brake: 0, handbrake: false, source,
  };
}

export function createInput(host: HTMLElement, ui: HTMLElement): {
  frame(): InputFrame;
  setMode(m: 'foot' | 'drive' | 'menu'): void;
  dispose(): void;
} {
  void host; void ui;
  return { frame: () => emptyInput(), setMode() {}, dispose() {} };
}
