# W2-3 origin check: can Gnome Theft Auto read Giant Pup's save?

Answer: yes in production, no in the dev servers. The read is built and falls back to neutral when the key is missing.

## Evidence

- `tools/build-site.mjs` builds every game into one static `site/` and serves each at `/<game>/` (`/giant-pup/`,
  `/gnome-theft-auto/`). Both games have `base: './'` in their `vite.config.ts`.
- `deploy/site.Dockerfile` copies `site/` into one nginx server (`deploy/nginx.conf`, port 8080, one `server` block,
  no per-game host). It is served as one host (gnome.whalenet.app per the Dockerfile header).
- `localStorage` is per origin (scheme + host + port), not per path. One host, one scheme, one port means Giant Pup
  and GTA share one origin, so GTA can read `giant-pup.save.v1` (`games/giant-pup/src/config.ts` `SAVE_KEY`).

## Where it does not work

- `npm run dev -w games/<name>`: Giant Pup is on port 5196, GTA on 5198. Different origins, so Big Dog is neutral in
  dev. Test the live path by opening both games from one `npm run site` build, or by setting the key by hand.
- Cloud save (`packages/cloudsave`) is not involved: GTA only reads the browser key. A player on two devices has two
  Giant Pup saves; the GTA mood follows whichever device they are on. If that is not wanted, a decision is needed to
  add Giant Pup to the cloud save or the platform profile. Not built.

## What was built

`games/gnome-theft-auto/src/guide/bigDogMood.ts` reads only. It never writes the key. Missing or unparsable key gives
`neutral`. It copies the field names and the happiness formula from `games/giant-pup/src/sim.ts` and does not import it.
