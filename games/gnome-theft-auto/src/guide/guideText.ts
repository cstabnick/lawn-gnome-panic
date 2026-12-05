// The words of the Gnome Theft Auto Guide, spoken by Big Dog. Plain data: no DOM, no logic.
import type { BigDogMood } from './bigDogMood';

export type GuideSet = 'touch' | 'keyboard' | 'pad';
export interface SystemRow { name: string; where: string }

/** What exists in the game and where to find it. No how-to on purpose: players find out by trying. */
export const SYSTEMS: readonly SystemRow[] = [
  { name: 'Map', where: 'Gnomlet, Calls and map' },
  { name: 'Taxi', where: 'Gnomlet, Calls and map' },
  { name: 'Sling-Lift', where: 'Gnomlet, Calls and map' },
  { name: 'Jobs', where: 'Gnomlet, Work' },
  { name: 'Bag', where: 'Gnomlet, Money and home' },
  { name: 'Ledger', where: 'Gnomlet, Money and home' },
  { name: 'Home', where: 'Gnomlet, Money and home' },
  { name: 'Farm', where: 'Gnomlet, Money and home' },
  { name: 'Pocket Kit', where: 'Gnomlet, Money and home' },
  { name: 'Race Club', where: 'Gnomlet, Sport and places' },
  { name: 'Hedgeworth', where: 'Gnomlet, Sport and places' },
  { name: 'Quest journal', where: 'Gnomlet, Journals' },
  { name: 'Birding', where: 'Field journal, in Gnomlet, Journals' },
  { name: 'Fishing', where: 'Catch journal, in Gnomlet, Journals' },
  { name: 'Hunting', where: 'Hunting journal, in Gnomlet, Journals' },
  { name: 'Gnomey Bird', where: 'Gnomlet, Fun' },
  { name: 'Emotes', where: 'Gnomlet, Fun' },
  { name: 'Party', where: 'Gnomlet, Fun' },
  { name: 'Options', where: 'Gnomlet, Settings' },
  { name: 'Save Trainer', where: 'Gnomlet, Settings' },
  { name: 'Garage', where: 'At a garage bay, with the action button' },
];

export const WALK_LINES: Record<GuideSet, readonly string[]> = {
  touch: [
    'Woof! I am Big Dog. I will show you around, tail wagging.',
    'Walk with the left stick. Push it further to run!',
    'Drag on the right side of the screen to look around.',
    'Tap Jump to hop. Tap the action button to get in a ride or talk.',
    'There is a Fire button and an Aim button too. Be gentle with them!',
    'Tap the tablet button, the three bars, to open Gnomlet.',
    'Forgot something? The Guide app on the tablet has me inside.',
    'That is it. Go on, have fun! Fetch me later?',
  ],
  keyboard: [
    'Woof! I am Big Dog. I will show you around, tail wagging.',
    'Move with W A S D, or the arrow keys. Hold Shift to go faster.',
    'Move the mouse to look around.',
    'Space jumps. E gets you in a ride, or talks to a gnome.',
    'Left click fires and right click aims. Be gentle with them!',
    'Tab opens the Gnomlet tablet. Everything lives in there.',
    'Forgot something? The Guide app on the tablet has me inside.',
    'That is it. Go on, have fun! Fetch me later?',
  ],
  pad: [
    'Woof! I am Big Dog. I will show you around, tail wagging.',
    'Move with the left stick. Push it further to run!',
    'Look around with the right stick.',
    'A jumps. Y gets you in a ride, or talks to a gnome.',
    'Right trigger fires and left trigger aims. Be gentle with them!',
    'View or Back opens the Gnomlet tablet. Everything lives in there.',
    'Forgot something? The Guide app on the tablet has me inside.',
    'That is it. Go on, have fun! Fetch me later?',
  ],
};

export const SKIP_CONFIRM: { ask: string; yes: string; no: string } = {
  ask: 'Skip the walk-through? You can find me later in the Guide app.',
  yes: 'Skip it',
  no: 'Keep going',
};

export const MOOD_LINES: Record<BigDogMood, string> = {
  neutral: 'Woof! Hello, friend. What do you want to know?',
  sad: 'Oh, hi. I am a bit droopy today... but I am glad you came by.',
  happy: 'Hello, friend! My tail is wagging. I had a good day!',
  ecstatic: 'YOU ARE HERE! Best day ever! Ask me anything, anything!',
};

export const CONTROLS_NOTES: Record<GuideSet, string> = {
  touch: 'A Bluetooth controller works too, if it is paired. Plug it in and play!',
  keyboard: 'The mouse looks and fires. A controller works too if you plug one in.',
  pad: 'View or Back opens the tablet. Start opens Options.',
};
