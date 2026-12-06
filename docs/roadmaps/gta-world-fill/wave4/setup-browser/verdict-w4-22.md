# W4-22: weak authored setup shots, re-captured

Only the `setup.shot` of each scene changed (place and card text untouched, no steps touched). Captured with `tools/gta-setup-shots.mjs` at 390x844, `?cutscene=<id>&setup=100`. Before: `shots-w4-22/before/`, after: `shots-w4-22/after/`.

| Scene | Before | Change | After | Shows the place? |
|---|---|---|---|---|
| m31-granny-cracks-intro | A tree fills the right half; the cellar mouth hidden, barn behind. | `shot('bramble', 'ws', { toward: 'player', side: 40, height: 'high' })`: frames Bramble on his own cellar mark, high and at an angle. The old `cellar-wide` camera is no longer used for the setup. | Bramble stands at the cellar mouth in the yard with the pumpkin patch behind; the large tree no longer covers him. | Partly. No cellar structure is built in the world (the cellar is only Bramble's mark in the scene), so the frame shows the spot and its occupant, not a hatch. |
| m48-the-groundskeepers-secret-intro | Empty green and sky, hedge on the horizon. | `cut` from (-1048, 2.4, 626) to (-1065, 0.2, 640), fov 52: the scene's own `ninth-wide` position, lowered and aimed at the green. | Flag and cup, bunker and the green fill the frame, molehill in the foreground. | Yes. |
| m50-trellisdown-tasting-intro | Lamp post and parking sign; the terrace not clear. | `cut` from (-1166, 3, 0) to (-1146, 3.5, 22), fov 58: the Brassknock Manor front from the forecourt (the `manor-terrace-night` stage). | Manor front with the knocker door, steps, chimneys and the raised terrace rail. | Yes: it reads as Brassknock Manor's terrace. |
| m67-emergency-assessment-intro | Park, sign and a lamp; City Hall not identifiable. | `cut` from (3, 1.5, -61) to (14, 4, -73), fov 54: the scene's own City Hall steps shot. | The CITY HALL sign over the doors, the domed hall, a cone, the steps. Hedda is not in frame (the shot is a fixed point; the card names her). | Yes. |
