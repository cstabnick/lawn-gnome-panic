# W4-13 exit probe

Baseline: the OLD exit, a smoothstep lerp from the seat to the ground, with no limbs placed (no climb plan yet).

Per vehicle, from the driver's seat to the gnome standing at the door (the 'stood' event). Run on the parked vehicle at the origin.
"seat m" is the seat height above the ground (spec seat y). "exit s" is the time from the first frame to the gnome standing.
"hips y at start" and "hips y at end" are the hips height above the ground (the hip pivot, 0.3 m above the pose origin).
"max foot err" / "max hand err" are the worst distance of a planted foot from its step and a gripping hand from its handhold (m).
"max arm pen" / "max foot pen" are the worst penetration into the torso (m, <= 0 is clear). "end distance" is the horizontal distance from the final pose to the exit point (m).

| vehicle | seat m | exit s | hips y at start | hips y at end | max foot err | max hand err | max arm pen | max foot pen | end distance m |
|---|---|---|---|---|---|---|---|---|---|
| golf-cart | 0.72 | 0.87 | 1.10 | 0.30 | none (no foot or hand placed) | none (no foot or hand placed) | -1.00 | -1.00 | 0.00 |
| euro-hatch | 0.40 | 1.35 | 0.70 | 0.30 | none (no foot or hand placed) | none (no foot or hand placed) | -1.00 | -1.00 | 0.00 |
| hoa-van | 0.94 | 1.40 | 1.24 | 0.30 | none (no foot or hand placed) | none (no foot or hand placed) | -1.00 | -1.00 | 0.00 |

## Hips and stage, every 0.25 s

### golf-cart

```
t=0.00  hipsY=1.104  stage=lerp
t=0.25  hipsY=1.707  stage=lerp
t=0.50  hipsY=0.797  stage=lerp
t=0.75  hipsY=0.300  stage=ground
```

### euro-hatch

```
t=0.00  hipsY=0.700  stage=seated
t=0.25  hipsY=0.700  stage=seated
t=0.50  hipsY=0.830  stage=lerp
t=0.75  hipsY=0.672  stage=lerp
t=1.00  hipsY=0.300  stage=ground
t=1.25  hipsY=0.300  stage=ground
```

### hoa-van

```
t=0.00  hipsY=1.240  stage=seated
t=0.25  hipsY=1.240  stage=seated
t=0.50  hipsY=1.320  stage=lerp
t=0.75  hipsY=0.902  stage=lerp
t=1.00  hipsY=0.300  stage=ground
t=1.25  hipsY=0.300  stage=ground
```

