# Guide, Big Dog, map legend and quest flow

Request (user, paraphrased from the session):
1. Map legend: toggle items on and off, and search the map.
2. A tutorial/guide in the tablet explaining the mechanics. Big Dog (from Giant Pup) is the mascot who teaches.
3. Treat Big Dog well in Giant Pup and he is happier in GTA too.
4. Controls tutorial with a skip option (with a confirm), one for mobile and one for computer, mention controller support where it applies.
5. De-mystify the systems without explaining everything: players learn what exists to experiment with, not how it all works.
6. More quest flow features like the existing "before a quest" flow, to keep it immersive.

## Epic A: Map legend toggles and search (Engine + UI)
- Legend in the big map (`src/map*`, the Gnomlet map app): every legend entry is a toggle; a state per category kept in the
  options registry (`registerOption`), not a new save key where avoidable.
- A search box in the map view: matches places, quests, homes, shops and vehicles by name; results centre the map.
- Phone: the legend folds into a sheet; targets at least 44 px; checked at 390x844 and 844x390.

## Epic B: Big Dog and the guide (Story + UI + Mobile)
- Big Dog is a townsgnome-style character model: the Giant Pup dog's look reused as a prefab or a gnome look. Check the
  Giant Pup model in `games/giant-pup/src` first. Reuse the existing prefab if one fits (`packages/prefabs`).
- The guide is a Gnomlet app (`registerGnomletApp`). It has a Controls page and a Systems page. The Systems page lists
  each system by name and one line on where to find it (no how-to), so players know what exists.
- Controls tutorial: a short scripted walk-through with Big Dog, first start only, with a visible Skip. Skip asks to
  confirm. Two versions: touch (mobile) and keyboard/mouse (computer), with a line about controller support where a
  gamepad works (check `packages/gamepad` for what the game already maps).
- Happiness across games: Giant Pup keeps its save in `localStorage` under `giant-pup.save.v1` (`games/giant-pup/src/save.ts`).
  Browser storage is per origin, so if the games are served from one site this key is readable from GTA. Verify the
  deployment origin first. If they are not on one origin, use the cloud save (`packages/cloudsave`) or the platform
  profile instead. Read-only: GTA reads the affection value and shows Big Dog's mood; it never writes to Giant Pup's save.
  Fallback when the key is missing: a neutral mood.

## Epic C: Quest flow (Story + Engine)
- The existing "flow into the right time before quests" works: extend the same mechanism to more quests (a lead-in
  scene, a townsgnome who says where to go, a sign-off line after the mission, a cutscene that picks up the next step).
- Keep it to the scripted-event and quest systems that exist. Lore: follow `docs/lore/` (`npm run lore -- find <word>`).

## Checks (each epic)
Build and `npm test -w games/gnome-theft-auto`. `bash tools/smoke.sh <url> gta-gnomlet`. Phone viewport checks for every
UI piece (390x844, 844x390). No new save keys without a migration note in the PR.

## Order
A (map) and B (guide) can run in parallel; B's happiness link needs the origin check first. C after A and B.
