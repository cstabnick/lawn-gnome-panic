# Director's notes: `tundra-intro`

| | |
| --- | --- |
| Scene | `tundra-intro` in `src/cutscene/scenes/story/ch3c.ts` |
| Played by | quest `ch3-tundra-drift-run` ("The Stopping Stone", story row 53; retitled in FX23) as its intro, given at the Frozen Birdbath Basin |
| Kind and length | `intro`, aim 30-60 s; 49.4 s at Normal text speed, no faults (FX23) |
| Where, when | stage `birdbath-basin` (the parked ice-packed Zero-Turn); dusk, `sky: 'golden'` |
| Before / after | before: the Test Cut and the night the longest day was named (row 52). After: the drive east across the Ring Road with the Stone; then `tundra-outro` |

## 1. Purpose in the story

Loam's reaction to the broadcast, in one breath (the whole Fells heard it), and one sincere beat: Elder Bracken
lends the Stopping Stone. Lent, not given. The only thing that ever stopped one of the machines goes into a Zero-Turn
seat, and Bracken says so in words. Pip, steadier with his glued arm, is told to "hold the arm level": the elder who
shamed him in Mossy Wood now trusts him with a sentence. No jokes near Bracken; the horn gag comes after, and Bracken
does not blink.

## 2. The player's feeling

- **In:** the worst night in the story, still in the legs.
- **Out:** carrying something that is not theirs. The job is careful, not fast.

## 3. Characters: objective, obstacle, tactic

| Character | Objective | Obstacle | Tactic(s) | Change by the end |
| --- | --- | --- | --- | --- |
| Elder Bracken | to lend the Stone and know it comes back | the Stone is all his people have kept | short statements, no softening | trusts Pip with one line |
| Father Loam | to send them off steadied | the day Vesper named | a blessing | none |
| Pip | to be trusted with something | the old shame in front of Bracken | "Yes, Elder." | stands up |
| The player | to take the load | none | a flat promise | none |

## 4. Subtext

- "The last machine that came for the Unmowed met this, and turned round." is Bracken saying what the Stone did, and
  that it is a promise, not a weapon (FX23, G11#20).
- "Hold the arm level" is Bracken forgiving Pip without using the word.

## 5. Beat sheet

| # | Time | Beat | What happens (picture first, then words) |
| --- | --- | --- | --- |
| 1 | 0-6 | Hook | Bracken carries the Stone across the basin ice, slow |
| 2 | 6-13 | Reaction | Loam: the whole Fells heard it (no news repeated) |
| 3 | 13-18 | Loading | The Stone goes into the seat; a thud, a creak; Loam bows |
| 4 | 18-30 | Turn | "I lend it. I do not give it." The player's promise; Bracken's nod |
| 5 | 30-38 | Button | Bracken to Pip; Loam's blessing; Pip honks; Bracken does not blink |

## 6. Shot list

Arrival wide, then a high insert of the loading from the mower's far side; Bracken low mcu (`coverage('bracken',
'player', 1)`), the player's reaction mcu held a pause; Bracken to Pip in `coverage('bracken', 'pip', -1)`; Loam mcu;
Pip ms for the horn; Bracken mcu held, unmoved.

## 7. Dialogue pass

| Who | Line | Note |
| --- | --- | --- |
| Loam | The whole Fells heard it, my child. Even the ice sat up. | a reaction, not a recap (G11#20) |
| Bracken | The last machine that came for the Unmowed met this, and turned round. | what it stopped (G11#20) |
| Bracken | I lend it. I do not give it. Bring it back uncracked. | |
| Player | Uncracked. I will. | |
| Bracken | Potsworth. Hold the arm level, and the load will follow. | |
| Pip | Level. Yes, Elder. | |
| Pip | Bracken made me carry the scarf! All the way down from the wood! | why Pip is at the Basin (G11#31), to the player |
| Pip | I didn't try it on. ...I tried it on once. | his self-undoing second sentence |
| Loam | Go with the Kiln, and keep the ice under you. | |

## 8. Music and sound

| Time | Cue | Why |
| --- | --- | --- |
| 0 | wind bed, `frost`; crunch of Bracken's boots | the ice |
| 15 | thud and creak on the mower | the Stone lands |
| 36 | the Zero-Turn horn | the only joke |

## 9. Blocking and vehicles

Mower parked at the basin mark. Bracken walks in from the west to the mower's west side, Loam stands east of it, Pip
sits on the bench mark, the player arrives from the south. A salt-sack is roped by the seat; the Stone settles in the
seat. The player ends one step from the mower, facing it.

## 10. The button

Bracken's face after the horn: nothing moves. The right last moment: the solemn man does not join the joke and does
not stop it either.

## 11. Self-check

- [x] Loam reacts in the first beat (no spoken recap); Bracken has no joke; Pip's scarf is the one laugh, after the lending.
- [x] Every line is under 16 words.
- [x] One side of the line per conversation.
- [x] `npm run cutscene-report` shows the scene OK.
- [x] `direction.notes` in the scene points at this file.
