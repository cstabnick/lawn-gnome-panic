# W4-8 purchase-flow audit

Purchase and decline call sites (all in `games/gnome-theft-auto/src`):

- `gunShop.ts` Buy & Fit click handler: `deps.spend` fails -> decline toast; success -> `buyMods` + toast. Used by Ammu-Gnation (`gunStore.ts`, passes `quipShop: 'ammu-gnation'`) and the Pocket Kit (`gunModKit.ts`, no quips: not a counter).
- `glazeShop.ts` Buy click handler: `deps.spend` fails -> decline toast; success -> `saveOwnedLoadout` + toast. Client work orders (`order.finish`) charge nothing and stay silent.
- `shops/interiors.ts` talk spots stay as W4-5 left them.

Quips live in `shops/quips.ts` (table, picker, purchase classifiers) and show through `hud.toast` in the interior speech format `Name: "line"`.
