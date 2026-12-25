// Story row 50 (docs/design/gnome-theft-auto/story-outline.md): Trellisdown Tasting, act III, chapter 3. Part 3 of 4 of the
// Grand Combine, the money. Juniper calls (a giver at the Burrow Door, where row 49 ends): Countess Wisteria Brassknock holds a
// grape-dew tasting for the Combine's backers, and her ledger is there to be photographed. The player drives to Brassknock
// Manor (E16: country/manor.ts), goes in by the waiters' side door (the back door; Chicory Snips has the list) and carries a
// tray through the tasting hall (interior-visit). The one real constraint (D54): out on the forecourt Chicory's lantern circles,
// so the way to the ledger is a timed on-foot checkpoints run (a timeout puts the run back to its first gate: the retry), ending
// at a guarded side table under the terrace awning, where the open ledger waits to be photographed (inspect), with Vesper in
// the same frame (he has met the player before: at the diner and the penthouse). Then the player slips out past Chicory at the
// gate. The ledger room was never built, so the tasting spills onto the terrace and the forecourt (the outline's fallback): the
// hall is walked, the ledger is read outside. The tray is carried in play too (each objective's `wear`: hand). Scenes:
// cutscene/scenes/story/m50-trellisdown-tasting.ts.
import { brief, call, type StoryFile } from './kit';

/** Where Juniper's call is answered: the grass east of the Burrow Door (societies/config.ts BURROW_DOOR), clear of Nubbin's spot. */
const BURROW_CALL: [number, number] = [-989.5, 296.8];

export const STORY: StoryFile = {
  quests: [
    {
      id: 'm50-trellisdown-tasting',
      title: 'Trellisdown Tasting',
      giver: 'juniper-call',
      prereq: 'm49-loamdeep',
      chapter: 3,
      rewardAcorns: 650,
      radioBulletin: 'm50-trellisdown-tasting',
      // A waiter with a tray and a camera: the Hat Watch has no business at a tasting.
      hoa: 'off',
      cutscene: { kind: 'script', script: 'm50-trellisdown-tasting-intro' },
      outro: { kind: 'script', script: 'm50-trellisdown-tasting-outro' },
      objectives: [
        {
          kind: 'visit',
          wear: { hand: 'tasting-tray' },
          text: "Drive west to Trellisdown and pull up at Brassknock Manor's gate",
          at: [-1150, -24],
          radius: 7,
          hint: 'The vineyard lane, west past Mossy Wood, the manor gate on the hill',
        },
        {
          kind: 'visit',
          wear: { hand: 'tasting-tray' },
          text: "Go in by the waiters' side door and carry a tray through the tasting hall",
          at: [1.6, 3.2],
          radius: 2.6,
          interior: 'brassknock-manor',
          hint: 'The back door of Brassknock Manor, by the path down the west side of the house',
          toastOnEnter: 'Footman Pell hands you a tray of thimble glasses. "Walk slowly. Everybody here does."',
        },
        {
          kind: 'checkpoints',
          wear: { hand: 'tasting-tray' },
          text: "Slip along the forecourt behind Chicory's lantern to the side table under the awning, before he comes round again",
          points: [
            { at: [-1176, 12], radius: 4, label: "The west path's end: Chicory's lantern is crossing the forecourt" },
            { at: [-1166, 6.5], radius: 4, label: 'Behind the box hedge while the lantern turns' },
            { at: [-1157, 12.5], radius: 3.5, label: 'Past the fountain, keeping the guests between you and the light' },
            { at: [-1149, 16], radius: 3, label: 'The side table, under the terrace awning' },
          ],
          seconds: 45,
          hint: 'The west path round the house, then along the forecourt to the awning at the west end of the terrace. Too slow and the lantern finds you: start the run again',
        },
        {
          kind: 'inspect',
          wear: { hand: 'tasting-tray' },
          text: "Photograph the Countess's ledger, open on the guarded side table under the terrace awning",
          verb: 'Photograph',
          points: [
            {
              at: [-1146, 16.4],
              label: "The Countess's ledger, open on the side table",
              note: "Six harvests, one column, one signature: Brassknock money, paid to the Combine. It is dated, and it is hers.",
              prop: 'ledger-book',
              radius: 4,
            },
          ],
          hint: 'The side table under the awning at the west end of the terrace, with the party between you and the lantern',
          scene: 'm50-trellisdown-tasting-mid',
        },
        {
          kind: 'visit',
          wear: { hand: 'tasting-tray' },
          text: 'Slip out of the gate past Chicory Snips',
          at: [-1150, -12.5],
          radius: 3.5,
          hint: 'The manor gate, north end of the drive',
        },
      ],
      doneText: "You have the Countess's signature on film: the money part of the Grand Combine is a vineyard's. Juniper is already drafting the letter.",
    },
  ],
  comms: {
    'm50-trellisdown-tasting': {
      0: brief(
        ['juniper', "Granny's Dew went west. Now the Countess hosts a tasting for the Combine's backers."],
        ['juniper', "She pays for its money part. Slip in with the waiters and photograph her ledger."],
        ['juniper', "Drive west to Trellisdown. Vesper will be there, so keep your face quiet."],
      ),
      1: call(['chicory', "Waiters use the side door. Round the back, and walk like you're carrying something."]),
      2: call(['juniper', "Chicory's lantern circles the forecourt. Go on his back, and don't dawdle."]),
      3: call(['juniper', "The ledger's on a side table under the awning. Tray high, face quiet."]),
      4: call(['chicory', 'You. Stop. I count one waiter more than the Countess ordered.']),
    },
  },
  plans: {
    'm50-trellisdown-tasting': { suite: 'story', expect: 'pass' },
  },
  givers: {
    'juniper-call': {
      id: 'juniper-call',
      name: "A call from Juniper, at the Burrow Door",
      label: "Answer Juniper's call",
      x: BURROW_CALL[0],
      z: BURROW_CALL[1],
      exit: { x: BURROW_CALL[0] + 1.8, z: BURROW_CALL[1], yaw: Math.PI / 2 },
      room: 'street',
      letter: '!',
    },
  },
  bulletins: {
    'm50-trellisdown-tasting': [
      'Trellisdown reports a well-attended tasting and one waiter more than the list allowed. The head gardener declined to count again.',
      'Councillor Vance has no comment on the Brassknock accounts, and a very long one on the Brassknock handwriting.',
    ],
  },
};
