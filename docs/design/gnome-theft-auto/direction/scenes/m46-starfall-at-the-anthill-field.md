# Director's notes: `m46-starfall-at-the-anthill-field`

Watch it at `http://localhost:5310/?no-intro&cutscene=m46-starfall-at-the-anthill-field`.

| | |
| --- | --- |
| Scene | `m46-starfall-at-the-anthill-field` in `src/cutscene/scenes/story/m46-starfall-at-the-anthill.ts` |
| Played by | quest `m46-starfall-at-the-anthill` (Dean's Leap) as the beat of objective 2 (`beats: { 2: ... }`), when the player reaches Rootwell Field's apron |
| Kind and length | `arrival`, aim 10-35 s; 31.1 s, no faults |
| Where, when | stage `rootwell-field-tower` (the very small tower, the deck chair, the runway); first light (`sky: 'golden'`) |
| Before / after | before: off Dean's Leap and round the mound to the Field. After: the player flies the Crop Duster off the runway and over the Anthill's open dome (FX23, D53), Wally on the radio |

## 1. Purpose in the story

Wind-Sock Wally's first on-screen moment (his intro card), and the hand-over that makes the release the player's own:
he does not fly the lens out, the player does. He stays in his chair (his knees: the character sheet's fear) and talks
them up from there, which is what the bible's arc for him in act III says: the radio voice that talks the player off
Rootwell Field.

## 2. The player's feeling

- **In:** dusty, alive, expecting to be a passenger.
- **Out:** "Me?" and then, yes, me.

## 5. Beat sheet

| # | Beat | What happens (picture first, then words) |
| --- | --- | --- |
| 1 | Hook | Wally in his deck chair at the foot of the tower, binoculars still up on the Anthill; the windsock |
| 2 | Wally | "Saw that. Four seconds of air. Not bad, kid." His intro card. "You're the pilot?" "Was. Am. Knees don't do ladders before nine." |
| 3 | The turn | The binoculars come down; he points; the Crop Duster on the runway, warm, nose north at the Anthill. "She's warm, and she's yours. I'll talk you up from the chair." "Me?" |
| 4 | Button | "You drove a golf cart off a hill. This is easier. It's got wings." The binoculars go back up; cut to the player beside the plane, the engine turning over |

## 6. Shot list

| # | Shot | Lens | Move | On | Motivation |
| --- | --- | --- | --- | --- | --- |
| 1 | `spot` chair | 44 | locked | Wally sitting | the first face of the place |
| 2 | `coverage(wally, player)` singles, mcu | 35 | locked | the exchange | one side of the line; the intro card on an mcu |
| 3 | `spot` runway | 46 | locked | the plane | what he is giving away |
| 4 | `spot` chair again | 44 | locked | the binoculars up | the ellipsis: the camera looks away from the runway while the player walks out |
| 5 | cut by the wing | 44 | locked | the player at the plane | ready |

## 7. Dialogue pass

| Who | Line | Note |
| --- | --- | --- |
| Wally | Saw that. Four seconds of air. Not bad, kid. | "kid", a number |
| You | You're the pilot? | |
| Wally | Was. Am. Knees don't do ladders before nine. | his fear, as a schedule; his secret (which plane he flew) stays untouched |
| Wally | She's warm, and she's yours. I'll talk you up from the chair. | the hand-over |
| You | Me? | the straight man's one word |
| Wally | You drove a golf cart off a hill. This is easier. It's got wings. | the comfort, in his logic; no stall speed here (that is on the radio, in the flight step's call) |

## 8. Music and sound

`wind` bed, no music (the music waits for the take-off and the outro); `flutter` for the windsock, `engine-rev` as
the plane turns over.

## 9. Blocking and vehicles

Wally sits in the deck chair (1231.2, 510.6) with `field-binoculars`; the player stands at (1235, 514.5) with the lens.
A scene-only `plane` on the runway at (1300, 516), nose north: the scene removes it and the flight step spawns the real
one on the same spot. The player is left at (1292, 518), beside it.

## 10. The button

The engine turning over, the player at the wing.

## 11. Self-check

- [x] Wally's intro card, once, after his first line, on an mcu.
- [x] He does not stand: nothing is in the air yet (he stands in the outro).
