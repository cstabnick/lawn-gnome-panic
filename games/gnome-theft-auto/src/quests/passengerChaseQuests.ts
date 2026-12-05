// "Change for a Twenty" (S1): Mabel Kerbstone drives the player round the Ring Blocks with Red Cap lowriders on her
// tail, and the player shoots from the passenger seat (the `passenger-shoot` objective, objectivesPassengerShoot.ts).
// Mabel's lore: docs/lore/entries/apocrypha/mabel-kerbstone.md (warm, brisk, "dear", the meter mentioned in passing;
// she turns the crew down on every job, so this one is a favour to a friend, not a job). The Red Caps' cousin is a
// fare who left without paying. Handed out from her Newcomers' Card desk (NEWCOMERS_GIVER) but not a stamp.
import { NEWCOMERS_GIVER } from './newcomerQuests';
import type { QuestDef } from './types';

const MABEL = 'Mabel Kerbstone';
/** The Central Bus Stop (Mabel's desk), the same point newcomerQuests.ts uses. */
const BUS_STOP: [number, number] = [-13, 28];

export const PASSENGER_CHASE_QUESTS: readonly QuestDef[] = [
  {
    id: 'sq-change-for-a-twenty',
    title: 'Change for a Twenty',
    giver: NEWCOMERS_GIVER,
    rewardAcorns: 220,
    cutscene: {
      kind: 'dialogue',
      room: 'street',
      lines: [
        { speaker: MABEL, text: "A fare ran off without paying, dear, and his cousins took it personally. On MY meter. Hop in the front, the seat's yours." },
        { speaker: 'You', text: 'You want me to shoot at people?' },
        { speaker: MABEL, text: 'I want you to discourage them. Politely. With lead. And whatever you do, dear, do not get out of the car.' },
      ],
    },
    objectives: [
      {
        kind: 'passenger-shoot',
        text: 'Ride shotgun with Mabel and shake off the Red Cap lowriders',
        driverName: MABEL,
        driverWho: 'mabel',
        rideKind: 'ride-on',
        start: [-60, 0, 0],
        route: [[-60, 60], [0, 60], [60, 60], [60, -60], [-60, -60], [-60, 0]],
        speed: 15,
        chaserKind: 'lowrider',
        chasers: 3,
        kills: 3,
        range: 32,
        endAt: [0, 0],
        hint: 'Passenger seat: shoot the lowriders chasing Mabel',
        banter: [
          'Mind the upholstery, dear, I only just had it wiped.',
          "That one's cousin owes me four acorns. Four! I counted. Twice.",
          'Left side, dear! No, YOUR left. The other left.',
          'The meter is still running, and I am not charging you. Remember that.',
          'Forty years I have driven this town and nobody has honked at my turns. They are honking now.',
          'Another one! Lovely. Keep the change, dear, it is all lead.',
        ],
        onStart: "Seat belt, dear. It's decorative, but wear it.",
        onEnd: "That's the last of them. Ooh, I could use a sit-down and a biscuit.",
      },
      {
        kind: 'visit',
        text: 'Walk back to Mabel at the Central Bus Stop for your fare',
        at: BUS_STOP,
        radius: 6,
        hint: 'Central Bus Stop (Downtown)',
        toastOnEnter: 'Mabel counts out your reward in exact change. She has never once been short of it.',
      },
    ],
    doneText: 'Mabel keeps the meter at zero. The Red Caps send a card. It says "sorry about the cousin."',
  },
];
