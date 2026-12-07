import { describe, expect, it } from 'vitest';
import { TOAST_CSS } from './toast';

describe('toast stack vs the faction board', () => {
  it('stops short of the desktop board (420 px docked right) while the board is open', () => {
    expect(TOAST_CSS).toMatch(/html\[data-gz3-board="open"\] #la-toast-stack \{\s*right: calc\(420px \+ 16px\);\s*\}/);
  });

  it('moves below the board header on a phone, where the board is full width', () => {
    const phone = TOAST_CSS.slice(TOAST_CSS.indexOf('@media (max-width: 600px) {\n  html[data-gz3-board="open"]'));
    expect(phone).toMatch(/top: calc\(env\(safe-area-inset-top, 0px\) \+ 108px\);/);
    expect(phone).toMatch(/html\[data-gz3-board="open"\] #la-toast-stack/);
  });

  it('keeps toasts non-interactive so they never block the board', () => {
    expect(TOAST_CSS).toMatch(/#la-toast-stack \{[^}]*pointer-events: none;/);
  });

  it('leaves the default position alone when the board is closed', () => {
    expect(TOAST_CSS).toMatch(/#la-toast-stack \{\s*position: fixed;\s*top: 16px;\s*right: 16px;/);
  });
});
