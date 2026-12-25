# W4-3 loop hitch: repro numbers

Numbers from src/loop/hitch.probe.test.ts, 300 ms hitch at frame 60

The probe drives a taxi at full throttle through a chase camera on a fake clock: 60 normal frames (16.7 ms), one 300 ms
frame, then 60 normal frames. A mouse drag turns the camera at 1.2 rad per real second. Normal-frame medians are taken
over frames 10 to 59. The car-distance baseline is the mean of frames 59 and 61, because the taxi is still accelerating.

## Legacy loop (app.ts today: dt = min(0.05, raw), look input raw)

| Metric | Normal median | Hitch frame 60 | Frame 61 (after hitch) | Hitch / normal |
| --- | --- | --- | --- | --- |
| Camera yaw (rad) | 0.0200 | 0.3600 | 0.0200 | 18x |
| Camera distance moved (m) | 0.221 | 1.929 | 0.566 | 8.7x |
| Car distance (m) | 0.109 | 0.579 | 0.196 | 3.0x (neighbour mean 0.190) |

Steer key latency (key-down to end of first frame showing the turn):

| Case | Latency (ms) | Frames |
| --- | --- | --- |
| Key goes down 100 ms into the hitch (frame 60) | 200 | 1 |
| Key goes down in a normal frame before the hitch (frame 20) | 11.7 | 1 |
| Key goes down in a normal frame after the hitch (frame 100) | 11.7 | 1 |

## Clocked loop (frameClock.ts: sub-steps, camera dt cap, look governor)

| Metric | Normal median | Hitch frame 60 | Frame 61 (after hitch) | Hitch / normal |
| --- | --- | --- | --- | --- |
| Camera yaw (rad) | 0.0200 | 0.0400 | 0.0467 | 2.0x on hitch; 2.3x on frame 61 |
| Camera distance moved (m) | 0.220 | 0.492 | 0.402 | 2.2x |
| Car distance (m) | 0.108 | 0.377 | 0.192 | 2.0x (neighbour mean 0.188) |

Steer key latency: same as legacy (200 ms and 1 frame for the key during the hitch; 11.7 ms and 1 frame before and
after). The 200 ms is the rest of the hitch frame: input is only seen when the frame ends.

## What the numbers say

- Car distance on the hitch frame drops from 3.0x a normal frame (legacy) to 2.0x (two sub-steps of 1/60 s).
- Camera distance moved on the hitch frame drops from 8.7x to 2.2x of normal.
- Camera yaw on the hitch frame drops from 0.36 rad to 0.04 rad. The governor then releases the carried 0.32 rad over the
  next 12 frames (0.027 rad each), so the largest later frame turns 0.047 rad, 2.3x a normal frame (6 frames gave 0.073
  rad and failed the 0.05 threshold; fixed by widening to 12). The total yaw matches legacy.
- Latency does not grow after the hitch.
