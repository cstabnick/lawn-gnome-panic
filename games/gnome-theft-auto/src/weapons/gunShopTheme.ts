import { Z } from '../ui/layers';
// Ammu-Gnation sheet look (W4-7): dark steel, hard edges, warning-orange hazard-stripe sign board, pegboard wall.
// Pure strings so a test can parse them. Everything is scoped under the root id; no dependence on GLAZE_CSS.

export const AMMU_THEME = {
  accent: '#ff7a1a',
  accentInk: '#1a1008',
  steel: '#1c2025',
  steelLight: '#2b3138',
  steelEdge: '#4a525c',
  peg: '#14171b',
  text: '#e6e9ec',
  muted: '#9aa3ad',
  good: '#7be08a',
  bad: '#ff7a7a',
} as const;

/** Class selectors (no root) of every tappable control; each has a min-height of at least 44px. */
export const AMMU_TARGETS: readonly string[] = ['.am-close', '.am-tab', '.am-card', '.am-test', '.am-reset', '.am-buy'];

export function ammuSheetCss(rootId: string): string {
  const T = AMMU_THEME;
  const R = `#${rootId}`;
  const FONT = "Impact,'Arial Narrow Bold',sans-serif";
  return `
${R},${R} *{box-sizing:border-box;}
${R} .am-sheet{position:fixed;left:0;right:0;bottom:0;max-height:70vh;height:70vh;display:flex;flex-direction:column;min-width:0;overflow:hidden;
background:${T.steel};color:${T.text};border-top:3px solid ${T.accent};font:13px/1.3 system-ui,sans-serif;pointer-events:auto;z-index:${Z.panels};
box-shadow:0 -6px 24px rgba(0,0,0,0.55);touch-action:manipulation;}
${R} .am-sign{flex:0 0 auto;display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 8px 6px 12px;min-width:0;
background:repeating-linear-gradient(-45deg,${T.accent} 0,${T.accent} 12px,${T.accentInk} 12px,${T.accentInk} 24px);border-bottom:2px solid ${T.accentInk};}
${R} .am-plate{min-width:0;background:${T.accentInk};padding:3px 10px;border:2px solid ${T.accent};}
${R} .am-title{margin:0;font:22px/1 ${FONT};letter-spacing:1.5px;text-transform:uppercase;color:${T.accent};overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
${R} .am-slogan{font-size:11px;color:${T.text};opacity:0.8;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
${R} .am-close{min-height:44px;min-width:44px;flex:0 0 auto;background:${T.accentInk};color:${T.accent};border:2px solid ${T.accent};border-radius:2px;font:18px ${FONT};cursor:pointer;}
${R} .am-counter{flex:0 0 auto;display:flex;gap:10px;align-items:center;padding:8px 12px;min-width:0;background:${T.steelLight};border-bottom:1px solid ${T.steelEdge};}
${R} .am-portrait{position:relative;flex:0 0 46px;width:46px;height:46px;border:2px solid ${T.steelEdge};background:${T.peg};overflow:hidden;}
${R} .am-hat{position:absolute;left:9px;top:2px;width:0;height:0;border-left:14px solid transparent;border-right:14px solid transparent;border-bottom:18px solid var(--hat,#5b6b2e);}
${R} .am-face{position:absolute;left:13px;top:15px;width:20px;height:18px;border-radius:50%;background:#f1c9a0;z-index:1;}
${R} .am-beard{position:absolute;left:10px;top:24px;width:26px;height:20px;border-radius:2px 2px 13px 13px;background:var(--beard,#e8801f);z-index:2;}
${R} .am-eyes{position:absolute;left:16px;top:21px;width:14px;height:3px;background:repeating-linear-gradient(90deg,#222 0,#222 3px,transparent 3px,transparent 11px);z-index:3;}
${R} .am-says{min-width:0;flex:1 1 auto;}
${R} .am-name{font:14px/1.1 ${FONT};letter-spacing:1px;text-transform:uppercase;color:${T.accent};}
${R} .am-role{font-size:11px;color:${T.muted};}
${R} .am-quip{margin-top:3px;padding:4px 8px;border-left:3px solid ${T.accent};background:rgba(0,0,0,0.3);font-style:italic;font-size:12px;overflow-wrap:anywhere;}
${R} .am-tabs{flex:0 0 auto;display:flex;gap:2px;padding:6px 8px 0;overflow-x:auto;background:${T.peg};border-bottom:3px solid ${T.steelEdge};min-width:0;}
${R} .am-tab{flex:1 0 auto;min-height:44px;display:flex;align-items:center;justify-content:center;gap:6px;padding:4px 12px;
background:${T.steelLight};color:${T.text};border:2px solid ${T.steelEdge};border-bottom:none;border-radius:3px 3px 0 0;font:13px ${FONT};letter-spacing:0.5px;text-transform:uppercase;cursor:pointer;}
${R} .am-tab.active{background:${T.accent};color:${T.accentInk};border-color:${T.accent};}
${R} .am-list{flex:1 1 auto;min-height:0;min-width:0;overflow-y:auto;overflow-x:hidden;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;padding:8px 10px;
background-color:${T.steel};background-image:radial-gradient(circle,${T.peg} 2px,transparent 2.5px);background-size:16px 16px;}
${R} .am-spec{margin-bottom:10px;padding:6px 10px 8px;background:#e9e4d4;color:#1d1d1d;border:2px solid #8b8574;border-radius:2px;box-shadow:inset 0 0 0 1px #fff8;}
${R} .am-spec-h{font:12px ${FONT};letter-spacing:1.5px;text-transform:uppercase;border-bottom:2px solid #1d1d1d;margin-bottom:4px;padding-bottom:2px;}
${R} .am-stats{display:grid;grid-template-columns:1fr 1fr;gap:2px 14px;font-size:12px;min-width:0;}
${R} .am-row{display:flex;justify-content:space-between;align-items:baseline;gap:6px;min-width:0;border-bottom:1px dotted #8b8574;}
${R} .am-lab{opacity:0.75;white-space:nowrap;}
${R} .am-val{white-space:nowrap;font-weight:700;}
${R} .am-up{color:#1f8a35;margin-left:4px;}
${R} .am-down{color:#c4261d;margin-left:4px;}
${R} .am-rail{margin-bottom:10px;min-width:0;}
${R} .am-rail-label{display:inline-block;margin-bottom:4px;padding:2px 8px;background:${T.accent};color:${T.accentInk};font:12px ${FONT};letter-spacing:1px;text-transform:uppercase;}
${R} .am-pegs{display:grid;grid-template-columns:repeat(auto-fill,minmax(112px,1fr));gap:8px;padding:8px 6px 6px;min-width:0;border-top:4px solid ${T.steelEdge};}
${R} .am-card{position:relative;min-height:84px;min-width:0;display:flex;flex-direction:column;align-items:center;gap:2px;padding:14px 6px 6px;
background:${T.steelLight};color:${T.text};border:2px solid ${T.steelEdge};border-radius:2px;font:inherit;text-align:center;cursor:pointer;}
${R} .am-card::before{content:'';position:absolute;top:4px;left:50%;width:8px;height:8px;margin-left:-4px;border-radius:50%;background:${T.peg};border:2px solid ${T.steelEdge};}
${R} .am-card[aria-pressed="true"]{border-color:${T.accent};box-shadow:0 0 0 2px ${T.accent} inset;background:#3a2a1a;}
${R} .am-thumb{display:flex;align-items:center;justify-content:center;min-height:40px;}
${R} .am-card-name{font:12px/1.1 ${FONT};letter-spacing:0.5px;text-transform:uppercase;overflow-wrap:anywhere;}
${R} .am-card-price{font-size:11px;color:${T.accent};}
${R} .am-mark{color:${T.good};font-weight:700;}
${R} .am-foot{flex:0 0 auto;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:6px 10px;padding:8px 12px calc(8px + env(safe-area-inset-bottom,0px));
background:${T.peg};border-top:3px solid ${T.accent};min-width:0;}
${R} .am-pricebox{min-width:0;flex:1 1 160px;}
${R} .am-total{font:17px ${FONT};letter-spacing:1px;color:${T.accent};}
${R} .am-lines{font-size:11px;color:${T.muted};overflow-wrap:anywhere;}
${R} .am-btns{display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end;}
${R} .am-test{min-height:48px;min-width:64px;padding:6px 14px;background:${T.steelLight};color:${T.text};border:2px solid ${T.steelEdge};border-radius:2px;font:14px ${FONT};letter-spacing:1px;text-transform:uppercase;cursor:pointer;}
${R} .am-reset{min-height:48px;min-width:64px;padding:6px 14px;background:${T.steelLight};color:${T.text};border:2px solid ${T.steelEdge};border-radius:2px;font:14px ${FONT};letter-spacing:1px;text-transform:uppercase;cursor:pointer;}
${R} .am-buy{min-height:48px;min-width:64px;padding:6px 14px;background:${T.accent};color:${T.accentInk};border:2px solid ${T.accent};border-radius:2px;font:14px ${FONT};letter-spacing:1px;text-transform:uppercase;cursor:pointer;}
${R} .am-buy:disabled{opacity:0.4;cursor:default;}
${R} button:focus-visible{outline:3px solid #fff;outline-offset:1px;}
@media (max-width:420px){${R} .am-stats{grid-template-columns:1fr;}${R} .am-pegs{grid-template-columns:repeat(auto-fill,minmax(96px,1fr));}}
@media (max-height:500px){
${R} .am-sheet{left:auto;top:0;width:50vw;max-height:none;height:100%;border-top:none;border-left:3px solid ${T.accent};}
${R} .am-sign{padding:3px 6px 3px 10px;}
${R} .am-title{font-size:18px;}
${R} .am-counter{padding:4px 10px;}
${R} .am-quip{font-size:11px;}
${R} .am-foot{padding:4px 10px calc(4px + env(safe-area-inset-bottom,0px));}
}
`;
}
