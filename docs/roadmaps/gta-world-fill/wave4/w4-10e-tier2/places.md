# W4-10e tier-2 places

Derived place = what `buildSetupScript` (src/setup/prelude.ts) shows for a scene with no `setup` block: `regionCardText` of the biome and district at the first non-player actor's `(at[0], at[1])`; empty for a room scene. Scene location = the quest giver's place (GIVERS, via `worldGiver`) and, where the scene is staged elsewhere, where its camera and actors actually are. Match = the derived text equals that location's region and district.

| Scene | Derived place | Scene location | Match | Reason / action |
|---|---|---|---|---|
| `m29-the-kicked-board-intro` | Cloverfield Farms | Cloverfield Farms (Fence-Post Frank's welcome sign) | yes | |
| `m52-the-test-cut-intro` | Trellisdown | Trellisdown (clubhouse terrace) | yes | |
| `first-contract-intro` | (empty) | Downtown Turfton (The Mulch Club, a room scene) | no | room scene: no world point to derive from. Override "Downtown Turfton. The Mulch Club." |
| `tablet-intro` | Mossy Wood | Mossy Wood (Unmowed Hollow) | yes | |
| `mowers-keepers-intro` | Turfton · Old Brick Quarter | Turfton · Old Brick Quarter (Side-Valve Salvage) | yes | |
| `countess-relents-intro` | Trellisdown | Trellisdown (Brassknock Manor terrace) | yes | actor `at` is 3-part (x, y, z), so the derived z is really the height; still Trellisdown by luck |
| `even-cut-p1-intro` | Snowcap Rise | Downtown Turfton (the downtown crossing) | no | montage opens at the Bobble, but the player and Tansy stand at the crossing. Override "Downtown Turfton. The crossing." |
| `m17-the-dew-buyer-intro` | Cloverfield Farms | Cloverfield Farms (Granny's Barn) | yes | |
| `m44-the-bathtub-queen-intro` | The Dust Flats | Saltbucket Shore (Captain Bilge's tour board) | no | deck actors have 3-part `at`; the derived place read the height (-2.25) as z. Override "Saltbucket Shore. Captain Bilge's tour board." |
| `m47-hedgeworth-links-intro` | Trellisdown | Trellisdown (clubhouse terrace) | yes | |
| `sweepers-wages-intro` | Turfton · Old Brick Quarter | Turfton · Old Brick Quarter (Side-Valve Salvage) | yes | |
| `sprinkler-intro` | Cloverfield Farms | Cloverfield Farms (Granny's Barn) | yes | |
| `m34-forty-seven-wrenches-intro` | Turfton · Old Brick Quarter | Turfton · Old Brick Quarter (Side-Valve Salvage) | yes | |
| `m43-saltbucket-boardwalk-intro` | Saltbucket Shore | Saltbucket Shore (the boardwalk, on camera) | yes | giver "Driftwood's call" maps to Rootwell, but the call is staged on the boardwalk; the camera target is the right place |
| `m52-the-test-cut-p1-intro` | Trellisdown | Trellisdown (clubhouse terrace) | yes | |
| `m52-the-test-cut-p3-intro` | Trellisdown | Trellisdown (clubhouse terrace) | yes | |
| `all-hats-p1-intro` | The Dust Flats | The Dust Flats (Dust Flats Safehouse) | yes | |
| `even-cut-p2-intro` | Frostbite Fells | Downtown Turfton (the downtown crossing; Pip stands on the meridian past the city edge) | no | Override "Downtown Turfton. The meridian." |
| `dew-run-intro` | Cloverfield Farms | Cloverfield Farms (Granny's Barn) | yes | |
| `m66-porcelain-hearts-intro` | Mossy Wood | Mossy Wood (Tall House Porch) | yes | |
| `even-cut-intro` | Turfton | Downtown Turfton (the downtown crossing) | no | Tansy stands at z -99, just outside the downtown box, so the district is lost. Override "Downtown Turfton. The crossing." |
| `m26-the-knot-hole-intro` | Turfton · Old Brick Quarter | Turfton · Old Brick Quarter (Side-Valve Salvage) | yes | |
| `m38-pail-pond-intro` | Snowcap Rise | Snowcap Rise (Woolly Sock Lodge) | yes | |

Totals: 18 match, 5 overridden (`first-contract-intro`, `m44-the-bathtub-queen-intro`, `even-cut-p1-intro`, `even-cut-p2-intro`, `even-cut-intro`). No scene needed a new place name. Test: `src/setup/tier2.test.ts`.

## Found, not fixed (outside this check)

- `firstSpeaker` in `src/setup/prelude.ts` reads `at[0], at[1]` as (x, z), but actors may use a 3-part `at` (x, y, z). Any scene with such a first speaker derives a wrong place (m44 here; tiers 3 to 5 may have more). A fix is `at.length === 3 ? at[2] : at[1]`.
- `buildSetupScript` returns a script with no `actors`, so an authored `shot` that frames an actor id (as `pushIn('loam', ...)` in the tier-1 blocks does) has nothing to frame at runtime unless the director resolves it some other way. The tier-2 overrides use positional `dolly` shots to avoid depending on it. Worth checking in a browser.
