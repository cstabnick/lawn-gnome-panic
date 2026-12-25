# W5-5 demo: the golf cart entry with a crawl and sit-up

Four frames of a golf cart entry at 390x844 (phone portrait), in `shots/`. The golf cart has a low canopy, so the climb goes on hands and knees under it, then sits up into the seat.

| frame | what it shows |
|---|---|
| `shots/1-reach-golf-cart.png` | about 2.9 s after `getIn`: the gnome upright at the cart's side, reaching for the rail |
| `shots/2-crawl-golf-cart.png` | about 4.1 s: the crawl. The body is pitched forward and lowered, the arms pointing to the floor, the legs trailing |
| `shots/3-sit-up-golf-cart.png` | about 4.7 s: the sit-up. The body has risen to the seat under the canopy; only the hat shows over the cart's back |
| `shots/4-seated-golf-cart.png` | about 5.6 s: seated, driving (the Putting-Green Cart HUD, brake and gas buttons) |

The frames were looked at with the Read tool. The third is mostly the cart's bonnet in front of the gnome: the chase camera sits behind the gnome and the cart is between them, so the pose reads from the hat and the shoulders only. A side camera would show it better (`chase.yaw` is not overridden by this script; see below).

## Re-record

The dev server must be running (`npm run dev -w games/gnome-theft-auto`, or `npx vite games/gnome-theft-auto --port 10601`). From the repo root:

```
node tools/gta-mount-shots.mjs "http://localhost:10601/" docs/roadmaps/gta-world-fill/wave5/w5-5/shots \
  --kind golf-cart --side right --prefix try \
  --times 0.5,0.8,1.1,1.4,1.7,2.0,2.3,2.6,2.9,3.2,3.5,3.8,4.1,4.4,4.7,5.0,5.3,5.6
```

It loads `?offline&no-intro&debug`, spawns the cart 3.5 m to the gnome's right with `__gta.spawn`, calls `__gta.getIn(v)` and saves a PNG at each time. The headless run is not frame-locked, so which frame is the crawl moves by a few tenths of a second between runs: record a dense list, look at them, and keep the four that show the reach, the crawl, the sit-up and the seat. Other low-roof kinds: `--kind lowrider`, `--kind pot-rod`, `--kind teacup-trundler`.

Nothing is uploaded: the orchestrator uploads the demo for the PR description.
