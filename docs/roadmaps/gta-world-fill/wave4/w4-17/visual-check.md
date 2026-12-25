# W4-17 visual check

Sheet rendered in headless Edge from `logos.svg` (`node tools/brand-sheet.mjs`, then `msedge --headless --screenshot`) to `logos.png`. 18 brands.

## Verdicts

Before the fix: 14 legible, 4 not (plus two weak). After: 18 of 18 legible.

| Brand | Before | Fix |
|---|---|---|
| Hat-Trick Burgers | not legible: Impact text overflowed the awning scallops, cream on bright orange | board shape, sans font, darker orange `#b8420f` |
| Pay 'n' Glaze | not legible: neon glow blurred the display font into a blob | enamel shape, sans font, deeper pink `#c2185b`, near-white text |
| Spoke & Spade Cycles | not legible: banner ribbon clipped the first and last glyphs | enamel shape, sans font |
| Acorn-Cola | weak: Impact squashed the glyphs | sans font |
| Cafe Pardon | weak: text touched the double border | thin border |
| Route South Acorn Diner, The Dry Spoon, Chirp & Crumb, Grounds Keeper Coffee, Dandelion Fizz, Black Dew, Sprig & Dew, Dustpan Dew Stop, Ratchet's Mower and Dew, Poultice & Pestle, First Kiln Bank, Twine's General, Ammu-Gnation | legible | none (Ratchet's wraps "Dew" onto its own line, still readable) |

Only `src/brands/table.ts` changed (palette and theme fields).

## In game (390x844, `?offline&no-intro&debug&drive=arcade&mount=zero-turn&mountat=...`)

- `shots/fuel-east-outer.png`: Dustpan Dew Stop pole sign at 17 m. Legible, red oval with cream serif text. Fault noted, not fixed (not a legibility issue): the oval sits on an opaque black rectangle, so the corners of the board show black.
- `shots/acorn-diner-sign.png`: Route South Acorn Diner pole sign at 16 m. Legible but the text is small at phone size; it reads because of the strong brown and cream contrast.
- `shots/gas-close.png`, `shots/gas-road.png`: the earlier shots by the W4-17 lead, kept.
