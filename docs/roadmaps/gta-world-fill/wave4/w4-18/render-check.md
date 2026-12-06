# W4-18 rendered check

Shots at 390x844 in `render/` (`?offline&no-intro&debug&at=x,z,yaw`, spots from the biome scatter probe). No code change was needed.

| Region | Shot (at x,z,yaw) | Verdict |
|---|---|---|
| Mossy Wood | forest.png (-429,-368,0) | Natural. A mature broadleaf, a tall conifer and small saplings in view, graded by distance; nothing floating or clipping. |
| Cloverfield Farms | farm.png (-56,499,0) | Natural. A big round tree beside the gnome and a smaller one down the row. The orchard is sparse (98 trees, max 1.6 m) so few trees are in any one view; the 2.2 m cap is not the limit, the scatter's base size is. |
| Frostbite Fells | tundra.png (160,-440,3.14) | Natural, the best of the five. Pines from about 3 m to over 12 m side by side, grounded on the slope. (First shot at 175,-456 put the camera inside a tree; spot rejected, not a tree fault.) |
| Dust Flats | desert.png (340,142,-1.57) | Acceptable. Only 6 biome scrub trees (0.3 to 1 m); they read as twigs and sprouts, which suits scrub. The trees visible in frame are hand-placed (round green trees by the road, same size) and palms; they are not varied. |
| North Highlands | highland.png (784,-1782,0) | Natural. A tall spruce next to smaller ones on the ridge; trunk grounded; no floating. |

No floating trees, no building clipping, no cap too small to show a spread. Faults in the biome scatter: none.

## Follow-up (not changed here)

- Hand-placed trees (campus, Pardonlin, west country, desert roadside) look uniform: same round green tree at the same size. Route them through `variedTreeScale` (or a per-region factor) in a later task.
- Desert and farm have few biome trees, so variation is hard to see at phone distance. That is a density question, out of scope for W4-18.
