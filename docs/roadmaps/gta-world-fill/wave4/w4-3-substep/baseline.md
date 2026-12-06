# W4-3 sub-step: baseline and result

Probe: `games/gnome-theft-auto/src/loop/substep.probe.test.ts` (fake clock: 60 frames of 16.7 ms, one 300 ms hitch, 60 frames; a driven taxi, one NPC taxi, one walking townsgnome). Distances are metres moved per frame. "Slice" is the largest dt one integration call got.

## Before (W4-3 loop: the others integrate once per frame with dt up to 1/30 s)

| Thing | Normal-frame median | Largest frame step after the hitch | Largest slice (s) |
|---|---|---|---|
| Driven car (already sub-stepped) | 0.1097 | 0.3766 | 0.01667 |
| NPC car | 0.1104 | 0.3786 | 0.03333 |
| Gnome | 0.0301 | 0.0600 | 0.03333 |

## After (NPC cars, traffic, townsgnomes and the player on foot take two slices of 1/60 s on a long frame)

| Thing | Normal-frame median | Largest frame step after the hitch | Largest slice (s) |
|---|---|---|---|
| Driven car (unchanged, asserted equal) | 0.1097 | 0.3766 | 0.01667 |
| NPC car | 0.1104 | 0.3758 | 0.01670 |
| Gnome | 0.0301 | 0.0600 | 0.01670 |

Reading it: the per-frame distance is the same (the hitch frame is still capped at 2/60 s of simulated time, 2 normal frames' worth). What changed is the integration slice, halved from 1/30 s to 1/60 s, so wall and car collisions, steering response and animation clocks see the same step size as on a normal frame. Frames of at most 1.5/60 s take one slice (no extra cost at 60 Hz).
