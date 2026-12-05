# Director's notes: `m46-starfall-at-the-anthill-outro`

Watch it at `http://localhost:5310/?no-intro&cutscene=m46-starfall-at-the-anthill-outro`.

| | |
| --- | --- |
| Scene | `m46-starfall-at-the-anthill-outro` in `src/cutscene/scenes/story/m46-starfall-at-the-anthill.ts` |
| Played by | quest `m46-starfall-at-the-anthill` (Dean's Leap) as its outro, the moment the player's plane passes the air gate over the Anthill's open dome |
| Kind and length | `outro`, aim 15-45 s; 28.2 s, no faults |
| Where, when | in the air over the Anthill (stage `anthill-forecourt`: Betony and Pip on the summit), and Wally's chair at `rootwell-field-tower`; first light (`sky: 'golden'`) |
| Before / after | before: Wally's field beat, then the player flies the Crop Duster off Rootwell Field and over the dome (FX23, D53). After: Hedgeworth Links (row 47). W12 fires: the dome stands open and empty |

## 1. Purpose in the story

The release, and the row's last picture: part 2 of 4 (guidance) taken, and the player is the one flying (D53). The
people of the row get a goodbye: Pip and Betony on the summit look up; Wally, who sits, stands up in his chair, because
something is in the air. "Where to, kid?" / "The lodge." says where home is now. The dome below is open and empty.

## 2. The player's feeling

- **In:** airborne, a little surprised to be.
- **Out:** lifted; the second part of the Combine is out of reach, and there is somewhere to go back to.

## 5. Beat sheet

| # | Beat | What happens (picture first, then words) |
| --- | --- | --- |
| 1 | Hook | Over the pilot's shoulder, the mound coming up and the white dome open at the top of it; `triumph` |
| 2 | Over the dome | From the forecourt, looking up: the plane goes over, low |
| 3 | The summit | Pip waves with his whole body: "Bye! Bring the plane back! Not the plane. You!" Betony, sighting it: "Perfectly level. I'll forgive it, just this once." |
| 4 | Wally stands | At the Field, Wally gets up out of his deck chair (he stands only for something in the air): "Dome looks empty from here, kid. Ants have it back." "Where to, kid?" |
| 5 | The answer | Off the nose, back on the pilot: "The lodge." Wally: "Lodge it is. Wind's on your tail the whole way. Lovely." |
| 6 | Button | A long lens from the Field on the Anthill's dome, open and empty in the morning (W12); `turfton-dusk` |

## 6. Shot list

| # | Shot | Lens | Move | On | Motivation |
| --- | --- | --- | --- | --- | --- |
| 1 | `follow` plane, behind and above | 55 | moving | the mound ahead | the player's own view, a little wider |
| 2 | cut from the forecourt, looking at the plane | 54 | locked, eyes follow | the fly-over | what the two left behind see |
| 3 | Pip mcu low | 35 | locked | his goodbye | |
| 4 | Betony mcu low | 35 | locked | her forgiveness | a level line, from her, is a compliment |
| 5 | Wally ms | 40 | locked | he stands | the gesture is the character |
| 6 | `follow` plane, off the nose onto the pilot | 44 | moving | "The lodge." | the face, not the back of the hat |
| 7 | Wally mcu low | 35 | locked | "Lodge it is." | |
| 8 | cut, fov 18, on the dome | 18 | locked | the empty dome | W12, the last image |

## 7. Dialogue pass

| Who | Line | Note |
| --- | --- | --- |
| Pip | Bye! Bring the plane back! Not the plane. You! | his tic: the second sentence undoes the first, and means it |
| Betony | Perfectly level. I'll forgive it, just this once. | her fear, turned into a goodbye |
| Wally | Dome looks empty from here, kid. Ants have it back. | W12 said out loud, once |
| Wally | Where to, kid? | the outline's beat (G11#14) |
| You | The lodge. | two words; the straight man |
| Wally | Lodge it is. Wind's on your tail the whole way. Lovely. | his tic as comfort: a wind reading, once in the scene |

## 8. Music and sound

`wind` bed; `triumph` on the hook, `turfton-dusk` on the empty dome; `engine-rev` on the plane, `static` under Wally's
radio lines.

## 9. Blocking and vehicles

The plane is the player's own (`from: 'player'`): it starts south of the mound at the gate's height, crosses the dome
and flies on north and a little west, climbing, so the player is handed it in the air where the scene leaves it.
Betony and Pip stand on the forecourt marks, facing south where the plane comes from. Wally sits in his deck chair at
(1231.2, 510.6) and stands for the plane.

Known limit (for the lead): the director hands the player's vehicle back with the speed of the final sample, and the
last step of a scene is never "running", so the plane comes back at speed 0, about 70-90 m up; a fixed-wing below stall
sinks until the throttle brings it to 22. One line in `director.ts finish()` (keep the last running speed for the
player's own vehicle) would make the hand-over seamless.

## 10. The button

The dome, open and empty: the Anthill is the ants' again.

## 11. Self-check

- [x] Release: no new threat; the last image is the world change.
- [x] Every close line shows the speaker's face; Wally's radio lines are on Wally.
- [x] "Where to, kid?" / "The lodge." (D53).
