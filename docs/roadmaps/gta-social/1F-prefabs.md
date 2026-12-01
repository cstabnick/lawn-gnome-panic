Epic: 1 Social (GTA-style lock-on, compliment / taunt, hostile townsgnomes)
Depends on: none

## Environment
- Repo root: /home/user/lawn-gnome-panic (Linux, bash). `npm install` is already done. Do not commit, do not start a dev server.
- Other workers are editing games/gnome-theft-auto at the same time; you touch only the two prefab catalog files below.
- Prefab rules: docs/roadmaps/prefab-library/_common.md (read all of it) and packages/prefabs/README.md.

## Goal
Three new cosmetic reward prefabs for new Gnome Theft Auto achievements (talking to townsgnomes): a buttonhole carnation worn at the neck, a single held boxing mitt, and a small held white truce flag.

## Read first
- docs/roadmaps/prefab-library/_common.md: part shapes, colours, sizes, the examine lines rule.
- packages/prefabs/src/catalog/cosmetics-neck.ts: the `felt-scarf` row (a 'wear-neck' reward: min.y = 0, sits at the chest, `reward` tag).
- packages/prefabs/src/catalog/gta-story-gear.ts: the `chrome-knuckle-glove` row (a held glove reward, uses ['hold', 'wear-hands'], grip).
- packages/prefabs/src/catalog/gta-pardonlin-props.ts: the `pl-tour-flag` row (a held flag: pole + cone pennant, grip near the bottom, `wear: { rot: [0, 0, 180] }`).

## Change
- packages/prefabs/src/catalog/cosmetics-neck.ts: append `gab-carnation`, name 'Silver-Tongue Carnation', category 'trinket', uses ['wear-neck'], tags include 'flower', 'carnation', 'neck', 'reward', 'gta'. A short ribbon loop round the neck (like felt-scarf's ring, thin, cream or 'red') with a pink-red carnation (a few small balls / a flattened cone) and a green stem pinned at the front left of the chest. 5 examine lines in the style of the file (description, saying, tip, joke, detail), about a gnome who compliments every passer-by in Turfton.
- packages/prefabs/src/catalog/gta-story-gear.ts: append
  - `brawler-mitt`, name 'Brawler Mitt', category 'armor', uses ['hold'], tags include 'glove', 'boxing', 'mitt', 'fist', 'reward', 'gta'. A puffy red boxing glove about 0.16 m long: a rounded box/ball body, a thumb ball, a white cuff cylinder; grip at the cuff. 5 examine lines: earned by taunting a townsgnome until it throws a punch.
  - `truce-flag`, name 'Truce Flag', category 'prop', uses ['hold'], tags include 'flag', 'white', 'truce', 'peace', 'reward', 'gta'. A 0.7 m wooden stick with a small white rectangular cloth flag (thin box) near the top; grip near the bottom; copy pl-tour-flag's `wear` if the test needs it. 5 examine lines: earned by talking an angry townsgnome down with a compliment.
  Use only colours and shapes that _common.md and the existing rows use.

## Contract
Prefab ids exactly: 'gab-carnation' (wear-neck), 'brawler-mitt' (hold), 'truce-flag' (hold). The planner references them from achievements as rewards in slots 'neck', 'hand', 'hand'.

## Done when
- `npm test -w packages/prefabs` passes.

## Out of scope
Every other file; packages/achievements (the planner edits it); games/.
