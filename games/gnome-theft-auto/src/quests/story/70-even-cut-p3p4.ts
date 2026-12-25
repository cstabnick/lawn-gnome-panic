// Story row 70 "The Even Cut", part 3 and the final (docs/design/gnome-theft-auto/story-outline.md, extended finale).
// The old single finale's objectives are split across the parts in their old order (save migration: questSave.ts
// migrateFinaleSave): p3 The Gilded Lawn-Throne = the deck fight half of old objective 2 (boss-combine phase 'guards');
// the final, which KEEPS THE ID ch5-even-cut (old saves record it done), = the jam half of old objective 2 (phase
// 'jam'), old objective 3 (crack Vesper) and old objective 4 (the choice, Endings A/B). Keep each part's objective
// kinds, count and order.
// - p3 (day): on the road behind the machine (p2 left the player there), the Lawn-Throne rises on the bridge with a top
//   hat showing over its back, and Vesper's PA comes apart ("And to the gnome in that hat: today, it cracks."). Juniper
//   answers over the Combine's own horns with Cam's PA code (row 62's payoff), and the throne's lamp flickers out. The
//   Porcelain Guard down; they sit on the kerb in an even row; the lamp comes back on, and the intake is open.
// - final (day, then dusk): the player runs ahead of the machine to the crew in the street with the Stone and the cigar
//   box: Vesper cannot finish his hat line, the golden kazoo goes off in the silence, the forty-eighth wrench comes out,
//   Tansy says Pip's line and he has nothing. The jam (beat 1, sincere, no gag): the Stone holds, the throne comes down
//   to the road. The hat (beat 2): it comes off, the player picks it up, Vesper is still, and says the hat line one last
//   time and means it; the acorn and the choice. Outro: Clara sits with him on the throne's step; then the epilogue, one
//   of four (D48, ch5.ts evenCutOutro): the ending's own shot (A clover at dusk, B the neon grid) and Cam's beat (row
//   62: freed, or left in his cell). W17 and W19 follow.
// G12#1 (FX24): p3 and the final are `continues` parts: each intro plays where the part before left the player (p3 on
// the road behind the machine, the final at the z = -120 kerb); the giver at the crossing is the reload fallback.
// Kept scenes even-cut-intro / even-cut-outro: cutscene/scenes/story/ch5.ts; new scenes: m70-even-cut-p3p4.ts; stages:
// quests/stages/story/s70-even-cut-p3p4.ts.
import type { GnomeLook } from '@lawn/gnome';
import type { QuestDef } from '../types';
import { brief, call, type StoryFile } from './kit';

const VESPER_LOOK: Partial<GnomeLook> = { hat: 0x18181e, shirt: 0xf4f4f8, skin: 0xfafafa, glasses: true };

const P3 = 'ch5-even-cut-p3';
const FINAL = 'ch5-even-cut';

/** G12#21 (FX24): the finale's completion toast, one per ending, in the act's voice (no money, no numerals). */
const DONE_A = 'Vesper sits on his own step with Clara. The Stone holds. Clover is coming up through the stripe, and the moles are minding it. Side-Valve has forty-eight wrenches, and Pip has a plan about a bowling alley.';
const DONE_B = 'Vesper sits on his own step with Clara. The Stone holds. The meridian lights up at night, and Lulu runs the first race on it. Side-Valve has forty-eight wrenches, and Pip has a plan about a bowling alley.';

const QUESTS: readonly QuestDef[] = [
  {
    id: P3,
    // E23 L103: a squad shoot-out; the Hat Watch may notice (1 hat) but sends no pursuits.
    hoaSteps: { 0: { cap: 1 } },
    title: 'The Gilded Lawn-Throne',
    giver: 'meridian-crossing',
    prereq: 'ch5-even-cut-p2',
    // G12#1 (FX24): starts itself where p2 ends (the giver is the fallback after a reload between parts).
    continues: true,
    chapter: 5,
    rewardAcorns: 500,
    radioBulletin: P3,
    // Day, on the road behind the machine: the throne rises, the PA comes apart, Juniper takes the horns.
    cutscene: { kind: 'script', script: 'even-cut-p3-intro' },
    // Day, on the road: the Guard in an even row on the kerb, the throne's lamp lit.
    outro: { kind: 'script', script: 'even-cut-p3-outro' },
    objectives: [
      {
        kind: 'boss-combine',
        phase: 'guards',
        // G12#7 (FX24): the fight is on the road beside the machine (actors cannot stand on the deck prop): say so.
        text: 'Fight the Porcelain Guard alongside the Combine, up to the throne',
        startZ: -240,
        endZ: -120,
        hint: 'The Grand Combine on the meridian (x = 0)',
      },
    ],
    doneText: 'The Porcelain Guard is down, all three whole, sitting in a row. The throne\'s lamp is lit: the intake is open.',
  },
  {
    id: FINAL,
    title: 'The Even Cut',
    giver: 'meridian-crossing',
    prereq: P3,
    continues: true,
    chapter: 5,
    rewardAcorns: 2500,
    achievement: 'gta-even-cut',
    radioBulletin: FINAL,
    // E23 L103: the last of the HOA on the road may notice (1 hat); nobody comes for the player at the throne.
    hoaSteps: { 0: { cap: 1 }, 1: { cap: 1 }, 2: 'off' },
    // Day, from the z = -120 kerb down the street ahead of the Combine: the Stone, the cigar box, the plan.
    cutscene: { kind: 'script', script: 'even-cut-intro' },
    // Dusk: Clara on the throne's step, then the epilogue round Turfton. Each choice option plays its own variant (D48);
    // this is the fallback (Ending A, Cam freed), the same script as even-cut-outro-a.
    outro: { kind: 'script', script: 'even-cut-outro' },
    // The jam (sincere, no gag) as the crack starts; the hat coming off as the choice starts.
    beats: { 1: 'even-cut-jam', 2: 'even-cut-hat' },
    objectives: [
      {
        kind: 'boss-combine',
        phase: 'jam',
        text: 'Hold the Stopping Stone in the Grand Combine\'s intake',
        startZ: -120,
        endZ: 60,
        hint: 'The Combine\'s front intake, on the meridian (x = 0)',
      },
      {
        kind: 'crack',
        text: 'Knock the top hat off Vesper "The Glazier" Thorne at his throne. Stop him; do not shatter him',
        targets: [
          { id: 'vesper-boss', name: 'Vesper "The Glazier" Thorne', near: [0, 0], hint: 'The Lawn-Throne, at the downtown crossing', look: VESPER_LOOK },
        ],
      },
      {
        kind: 'choice',
        text: 'Decide the fate of the Golden Acorn at the jammed Combine',
        optionA: {
          label: 'The Unmowed Monument',
          at: [-12, 0],
          achievement: 'gta-hat-comes-off',
          endingText: 'Ending A, The Unmowed Monument. The acorn goes into the ground: Bracken plants it, the moles water it, and Juniper files the scar as a park.',
          // D48 (FX24): this ending's epilogue, and its variant for a save that left Cam in his cell (row 62, option B).
          outro: 'even-cut-outro-a',
          outroWhen: { quest: 'm62-cams-cell', is: 'B', outro: 'even-cut-outro-a-left' },
          doneText: DONE_A,
        },
        optionB: {
          label: 'Turfton Rewired',
          at: [12, 0],
          achievement: 'gta-hat-comes-off',
          endingText: 'Ending B, Turfton Rewired. The acorn goes into the grid: Tansy wires it, Lulu races on it, and the Countess merely observes.',
          outro: 'even-cut-outro-b',
          outroWhen: { quest: 'm62-cams-cell', is: 'B', outro: 'even-cut-outro-b-left' },
          doneText: DONE_B,
        },
      },
    ],
    // G12#21 (FX24): the A text; each option carries its own (DONE_A, DONE_B).
    doneText: DONE_A,
  },
];

export const STORY: StoryFile = {
  quests: QUESTS,
  comms: {
    [P3]: {
      // GR4/GR5 (FX24): no fee said; Pip's joy kept, and true to p2's end (the player slid off the deck's tail).
      0: brief(
        ['pip', 'You landed on a moving building! Then slid off the back! I watched the whole thing!'],
        ['tansy', 'Throne\'s up on the bridge. Three of his Guard walk beside it.'],
        ['tansy', 'Crack all three. Keep up with it. Mind the blades.'],
      ),
    },
    [FINAL]: {
      0: brief(
        ['tansy', 'Guard\'s down, lamp\'s lit, intake\'s open. It\'s still rolling south down the meridian.'],
        ['bracken', 'Gnorwin\'s Stone was cut for that mouth. Stand in front of it. Hold it true.'],
        ['tansy', 'Then the hat. Then the acorn. Then we\'re done.'],
      ),
      1: call(['clara', 'He is down at the crossing. Stop him. Please... only the hat.']),
      2: call(['juniper', 'The acorn is loose. Bracken wants a monument. Tansy wants a power grid. Your call.']),
    },
  },
  bulletins: {
    [P3]: [
      'Turfton FM news: a fight beside the Grand Combine. Porcelain was involved. Nobody was swept up.',
      'The HOA says the throne is decorative, and asks that nobody sit on it.',
    ],
    [FINAL]: [
      'THE EVEN CUT: the Grand Combine has stopped at the downtown crossing with a stone in its mouth. Vesper Thorne is unhurt, and has no hat.',
      'Turfton\'s skyline is quiet at last: Side-Valve Salvage is sweeping out the bay, and Mayor Mulch is ordering fresh red paint.',
    ],
  },
  plans: {
    [P3]: { suite: 'story', expect: 'pass' },
    [FINAL]: { suite: 'story', variants: ['A', 'B'], expect: 'pass' },
  },
};
