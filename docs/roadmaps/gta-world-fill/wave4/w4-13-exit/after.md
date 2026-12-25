# W4-13 exit probe

Per vehicle, from the driver's seat to the gnome standing at the door (the 'stood' event). Run on the parked vehicle at the origin.
"seat m" is the seat height above the ground (spec seat y). "exit s" is the time from the first frame to the gnome standing.
"hips y at start" and "hips y at end" are the hips height above the ground (the hip pivot, 0.3 m above the pose origin).
"max foot err" / "max hand err" are the worst distance of a planted foot from its step and a gripping hand from its handhold (m).
"max arm pen" / "max foot pen" are the worst penetration into the torso (m, <= 0 is clear). "end distance" is the horizontal distance from the final pose to the exit point (m).

| vehicle | seat m | exit s | hips y at start | hips y at end | max foot err | max hand err | max arm pen | max foot pen | end distance m |
|---|---|---|---|---|---|---|---|---|---|
| golf-cart | 0.72 | 2.10 | 1.02 | 0.30 | 0.06 | 0.08 | -0.00 | -0.08 | 0.00 |
| euro-hatch | 0.40 | 2.18 | 0.70 | 0.30 | 0.05 | 0.09 | -0.00 | -1.00 | 0.00 |
| hoa-van | 0.94 | 3.23 | 1.24 | 0.30 | 0.06 | 0.09 | -0.00 | -0.10 | 0.00 |

## Hips and stage, every 0.25 s

### golf-cart

```
t=0.00  hipsY=1.019  stage=final
t=0.25  hipsY=0.850  stage=final
t=0.50  hipsY=0.665  stage=final
t=0.75  hipsY=0.522  stage=rise
t=1.00  hipsY=0.359  stage=rise
t=1.25  hipsY=0.300  stage=foot
t=1.50  hipsY=0.300  stage=grip
t=1.75  hipsY=0.300  stage=grip
t=2.00  hipsY=0.300  stage=ground
```

### euro-hatch

```
t=0.00  hipsY=0.700  stage=seated
t=0.25  hipsY=0.700  stage=seated
t=0.50  hipsY=0.650  stage=final
t=0.75  hipsY=0.472  stage=rise
t=1.00  hipsY=0.310  stage=rise
t=1.25  hipsY=0.300  stage=grip
t=1.50  hipsY=0.300  stage=grip
t=1.75  hipsY=0.300  stage=grip
t=2.00  hipsY=0.300  stage=ground
```

### hoa-van

```
t=0.00  hipsY=1.240  stage=seated
t=0.25  hipsY=1.240  stage=seated
t=0.50  hipsY=1.204  stage=final
t=0.75  hipsY=0.984  stage=final
t=1.00  hipsY=0.850  stage=rise
t=1.25  hipsY=0.687  stage=rise
t=1.50  hipsY=0.620  stage=foot
t=1.75  hipsY=0.506  stage=rise
t=2.00  hipsY=0.343  stage=rise
t=2.25  hipsY=0.300  stage=foot
t=2.50  hipsY=0.300  stage=grip
t=2.75  hipsY=0.300  stage=grip
t=3.00  hipsY=0.300  stage=ground
```

