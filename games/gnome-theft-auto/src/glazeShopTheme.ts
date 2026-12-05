// Pay 'n' Glaze showroom theme (W4-7): glossy steel panels, chrome accents, pink neon trim. CSS only; glazeShop.ts builds the DOM.

export const GLAZE_THEME = {
  accent: '#cfd8e3',
  pink: '#ff3b9a',
  steelLight: '#3b4452',
  steelDark: '#12161c',
  font: "'Trebuchet MS','Segoe UI',system-ui,sans-serif",
  /** Tab dot colours, cycled per tab. */
  palette: ['#ff3b9a', '#38bdf8', '#ffd23f', '#34c759', '#a78bfa', '#ff7a1a'],
} as const;

/** Class selectors (no root) of every tappable control; each has a `min-height:44px` rule in glazeSheetCss. */
export const GLAZE_TARGETS: readonly string[] = ['.gz-tab', '.gz-btn', '.gz-card', '.gz-swatch', '.pg-staff'];

const T = GLAZE_THEME;

/** Theme rules, appended after GLAZE_CSS; they override the generic look. */
export function glazeSheetCss(): string {
  return `
#gta-glaze{font-family:${T.font};}
#gta-glaze .gz-frame{
  max-height:66vh;max-width:100vw;overflow-x:hidden;border:2px solid rgba(207,216,227,0.5);border-bottom:none;border-radius:14px 14px 0 0;
  background:linear-gradient(165deg,${T.steelLight} 0%,#232a34 38%,${T.steelDark} 100%);
  box-shadow:0 -10px 34px rgba(0,0,0,0.6),inset 0 1px 0 rgba(255,255,255,0.35);
}
#gta-glaze .gz-frame::before{
  content:'';position:absolute;left:0;right:0;top:0;height:42%;pointer-events:none;border-radius:12px 12px 0 0;
  background:linear-gradient(180deg,rgba(255,255,255,0.14),rgba(255,255,255,0));
}
#gta-glaze .gz-frame>*{position:relative;}
#gta-glaze .gz-head{
  align-items:center;padding:10px 12px 8px;gap:8px;flex-wrap:wrap;
  border-bottom:3px solid ${T.pink};box-shadow:0 2px 10px rgba(255,59,154,0.55);
}
#gta-glaze .gz-title{
  font-size:22px;font-style:italic;font-weight:900;letter-spacing:0.01em;color:#fff;
  text-shadow:0 0 8px rgba(255,59,154,0.8),0 2px 0 rgba(0,0,0,0.5);
}
#gta-glaze .pg-slogan{font-size:12px;font-style:italic;color:${T.accent};margin-top:2px;}
#gta-glaze .pg-brand{flex:1 1 150px;min-width:0;}
#gta-glaze .pg-staff{
  display:flex;align-items:center;gap:8px;flex:1 1 180px;min-width:0;min-height:44px;box-sizing:border-box;
  padding:4px 10px;border-radius:14px;border:1px solid rgba(207,216,227,0.4);
  background:linear-gradient(180deg,rgba(255,59,154,0.28),rgba(255,59,154,0.1));
}
#gta-glaze .pg-face{position:relative;flex:0 0 auto;width:34px;height:36px;}
#gta-glaze .pg-hat{position:absolute;left:4px;top:0;width:26px;height:14px;border-radius:13px 13px 3px 3px;}
#gta-glaze .pg-skin{position:absolute;left:7px;top:10px;width:20px;height:14px;border-radius:7px;background:#f1c9a5;}
#gta-glaze .pg-beard{position:absolute;left:5px;top:17px;width:24px;height:17px;border-radius:4px 4px 12px 12px;}
#gta-glaze .pg-eye{position:absolute;top:15px;width:3px;height:3px;border-radius:50%;background:#222;}
#gta-glaze .pg-eye.l{left:12px;}
#gta-glaze .pg-eye.r{left:19px;}
#gta-glaze .pg-coat{position:absolute;left:3px;bottom:-2px;width:28px;height:7px;border-radius:5px 5px 0 0;}
#gta-glaze .pg-says{min-width:0;font-size:12px;line-height:1.25;}
#gta-glaze .pg-name{font-weight:800;color:${T.accent};font-size:11px;letter-spacing:0.04em;}
#gta-glaze .pg-quip{font-style:italic;opacity:0.92;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;}
#gta-glaze .pg-turntable{
  display:flex;align-items:center;gap:12px;margin:8px 10px 0;padding:4px 12px;min-height:40px;box-sizing:border-box;
  border-radius:14px;border:1px solid rgba(207,216,227,0.35);flex:0 0 auto;
  background:linear-gradient(180deg,rgba(255,255,255,0.2),rgba(255,255,255,0.04) 55%,rgba(0,0,0,0.2));
  box-shadow:inset 0 1px 0 rgba(255,255,255,0.4);
}
#gta-glaze .pg-ring{
  flex:0 0 auto;width:30px;height:30px;border-radius:50%;box-sizing:border-box;
  border:4px solid transparent;border-top-color:#fff;border-right-color:${T.accent};border-bottom-color:#5b6572;border-left-color:${T.accent};
  animation:pg-spin 8s linear infinite;
}
@keyframes pg-spin{to{transform:rotate(360deg);}}
@media (prefers-reduced-motion:reduce){#gta-glaze .pg-ring{animation:none;}}
#gta-glaze .pg-plate{font-size:11px;font-weight:800;letter-spacing:0.1em;text-transform:uppercase;color:${T.accent};}
#gta-glaze .pg-plate b{color:#fff;font-style:italic;}
#gta-glaze .gz-tabs{gap:8px;padding:8px 10px;}
#gta-glaze .gz-tab{
  display:inline-flex;align-items:center;gap:7px;min-height:44px;padding:8px 14px;border-radius:14px;
  border:2px solid rgba(207,216,227,0.3);color:#eef2f6;
  background:linear-gradient(180deg,rgba(255,255,255,0.18),rgba(255,255,255,0.04));
}
#gta-glaze .gz-tab::before{
  content:'';flex:0 0 auto;width:12px;height:12px;border-radius:50%;background:var(--pg-dot,${T.pink});
  box-shadow:0 0 0 2px rgba(255,255,255,0.8),0 0 8px var(--pg-dot,${T.pink});
}
#gta-glaze .gz-tab.active{
  border-color:#fff;color:#12161c;font-style:italic;
  background:linear-gradient(180deg,#fff 0%,${T.accent} 55%,#8f9bab 100%);
  box-shadow:0 0 12px rgba(207,216,227,0.6);
}
#gta-glaze .gz-body{overflow-y:auto;overflow-x:hidden;min-width:0;}
#gta-glaze .gz-sec{color:${T.accent};}
#gta-glaze .gz-card{
  min-height:44px;border-radius:14px;border-color:rgba(207,216,227,0.3);
  background:linear-gradient(180deg,rgba(255,255,255,0.16),rgba(255,255,255,0.03));
}
#gta-glaze .gz-card.active{border-color:#fff;background:linear-gradient(180deg,rgba(207,216,227,0.4),rgba(207,216,227,0.1));box-shadow:0 0 10px rgba(207,216,227,0.5);}
#gta-glaze .gz-card-price,#gta-glaze .gz-slider-val{color:${T.accent};}
#gta-glaze .gz-slider{border-radius:14px;}
#gta-glaze .gz-range{accent-color:${T.accent};}
#gta-glaze .gz-swatch{min-width:44px;min-height:44px;border-color:#fff;box-shadow:inset 0 2px 3px rgba(255,255,255,0.5),inset 0 -3px 4px rgba(0,0,0,0.35);}
#gta-glaze .gz-swatch.active{box-shadow:0 0 0 3px #12161c,0 0 0 5px ${T.accent},0 0 10px ${T.pink};}
#gta-glaze .gz-foot{
  padding-bottom:calc(env(safe-area-inset-bottom,0px) + 10px);
  border-top:1px solid rgba(207,216,227,0.35);background:linear-gradient(180deg,rgba(255,255,255,0.06),rgba(0,0,0,0.35));
}
#gta-glaze .gz-price{color:#fff;}
#gta-glaze .gz-btn{
  min-height:44px;border-radius:14px;border-color:rgba(207,216,227,0.5);
  background:linear-gradient(180deg,rgba(255,255,255,0.2),rgba(255,255,255,0.04));
}
#gta-glaze .gz-btn-ghost{background:linear-gradient(180deg,rgba(255,255,255,0.12),rgba(255,255,255,0.02));}
#gta-glaze .gz-btn-buy{
  font-style:italic;color:#12161c;border-color:#fff;
  background:linear-gradient(180deg,#fff 0%,${T.accent} 50%,#8f9bab 100%);box-shadow:0 0 12px rgba(207,216,227,0.5);
}
#gta-glaze .gz-btn:disabled{opacity:0.45;}
#gta-glaze .gz-toast{border-color:${T.pink};color:#fff;}
@media (max-height:500px){
  #gta-glaze .gz-frame{
    left:auto;top:0;width:50vw;max-width:50vw;max-height:none;height:100%;border-radius:0;border:none;
    border-left:2px solid rgba(207,216,227,0.5);padding-top:env(safe-area-inset-top,0px);
  }
  #gta-glaze .gz-frame::before{border-radius:0;}
  #gta-glaze .gz-title{font-size:18px;}
  #gta-glaze .gz-head{padding:6px 10px;}
  #gta-glaze .pg-turntable{margin-top:4px;}
}
`;
}
