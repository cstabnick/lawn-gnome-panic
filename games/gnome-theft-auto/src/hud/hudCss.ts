// Gnome Theft Auto HUD stylesheet: the #gta-hud rules, injected once by createHud. Moved verbatim from hud.ts.
import { Z } from '../ui/layers';

export const HUD_CSS = `
#gta-hud{position:fixed;inset:0;pointer-events:none;font-family:system-ui,sans-serif;font-weight:700;color:#fff;
  z-index:${Z.hudChrome};text-shadow:0 1px 3px rgba(0,0,0,.85);
  --sat:env(safe-area-inset-top,0px);--sar:env(safe-area-inset-right,0px);
  --sab:env(safe-area-inset-bottom,0px);--sal:env(safe-area-inset-left,0px);--m:max(18px,4vw);}
body.gta-bigmap-open #gta-hud{z-index:${Z.bigMap};}
#gta-hud .gta-tl{position:absolute;top:calc(var(--sat) + var(--m));left:calc(var(--sal) + var(--m));max-width:190px;
  padding:8px 10px;border-radius:10px;background:rgba(0,0,0,.25);font-size:12px;box-sizing:border-box;}
#gta-hud .gta-label{font-size:11px;letter-spacing:.08em;opacity:.95;}
/*
 * The right-hand column, top to bottom: the minimap, the button row (the pinned shortcuts, then the Gnomlet button; both
 * gnomlet.ts), then .gta-rcol: the status (Clay and the Hat Watch, which are read-outs, not buttons, so they have no
 * round chrome), the gun with its ammo and the gun's name. --gta-map is the minimap's size in px (gnomlet.ts reads it).
 */
#gta-more-pins{right:calc(env(safe-area-inset-right,0px) + 62px)!important;}
/* The lock-on talk buttons (social/socialHud.ts) go under the right-hand column, never over the ammo. */
#gta-social .gta-social-btns{top:max(38%,calc(env(safe-area-inset-top,0px) + max(18px,4vw) + var(--gta-map,128px) + 250px))!important;}
@media (max-height:500px){#gta-social .gta-social-btns{top:calc(env(safe-area-inset-top,0px) + max(18px,4vw) + var(--gta-map,96px) + 8px)!important;
  right:calc(env(safe-area-inset-right,0px) + max(18px,4vw) + 110px)!important;}}
#gta-hud .gta-rcol{position:absolute;top:calc(var(--sat) + var(--m) + var(--gta-map, 128px) + 58px);right:calc(var(--sar) + var(--m));
  display:flex;flex-direction:column;align-items:flex-end;gap:6px;}
#gta-hud .gta-status{display:flex;flex-direction:column;align-items:flex-end;gap:3px;}
#gta-hud .gta-srow{display:flex;align-items:center;gap:6px;}
#gta-hud .gta-meter{position:relative;display:block;width:30px;height:30px;flex:none;filter:drop-shadow(0 1px 2px rgba(0,0,0,.7));}
#gta-hud .gta-meter img{position:absolute;left:0;top:0;width:30px;height:30px;}
#gta-hud .gta-meter svg{display:block;position:absolute;left:0;top:0;width:100%;height:100%;overflow:visible;}
#gta-hud .gta-meter.hoa{filter:drop-shadow(0 0 5px rgba(212,175,55,.85)) drop-shadow(0 1px 2px rgba(0,0,0,.7));}
#gta-hud .gta-clay{width:64px;height:7px;border-radius:4px;background:rgba(0,0,0,.5);box-shadow:0 0 0 1px rgba(255,255,255,.35);overflow:hidden;}
#gta-hud .gta-clay-fill{height:100%;width:100%;border-radius:4px;transition:width .2s ease-out,background-color .2s;}
#gta-hud .gta-wanted{display:none;}
#gta-hud .gta-wanted.on{display:flex;}
#gta-hud .gta-pips{display:flex;gap:2px;}
#gta-hud .gta-pip{display:block;width:16px;height:18px;}
#gta-hud .gta-pips.hot .gta-pip.lit{animation:gta-pulse .9s ease-in-out infinite;}
#gta-hud .gta-evade{display:none;flex-direction:column;align-items:flex-end;gap:3px;pointer-events:none;
  font-size:13px;color:#fff;text-shadow:0 1px 2px rgba(0,0,0,.9);}
#gta-hud .gta-evade.on{display:flex;}
#gta-hud .gta-evade-bar{width:96px;height:7px;border-radius:4px;background:rgba(0,0,0,.5);overflow:hidden;}
#gta-hud .gta-evade-fill{height:100%;width:0;background:#6fd36f;}
#gta-hud .gta-evade-label{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:min(220px,60vw);}
#gta-hud .gta-hoa{display:none;align-items:center;gap:5px;margin-bottom:4px;padding:3px 8px;border-radius:999px;
  background:#18181f;border:1.5px solid #d4af37;color:#ffd23f;font-size:10px;font-weight:800;letter-spacing:.1em;
  box-shadow:0 0 8px rgba(212,175,55,.45);animation:gta-pulse .9s ease-in-out infinite;width:fit-content;}
#gta-hud .gta-hoa.on{display:inline-flex;}
#gta-hud .gta-gunblock{display:flex;flex-direction:column;align-items:flex-end;gap:2px;}
#gta-hud .gta-gunname{font-size:11px;letter-spacing:.06em;opacity:.9;}
/* The ammo number floats over the left of the gun; the gun shows on the right. */
#gta-hud .gta-gunbox{position:relative;width:92px;height:48px;}
#gta-hud .gta-gunicon{position:absolute;right:0;bottom:0;width:48px;height:48px;display:inline-flex;align-items:center;justify-content:center;}
#gta-hud .gta-gunicon img,#gta-hud .gta-gunicon canvas{width:48px;height:48px;object-fit:contain;
  filter:drop-shadow(0 0 1px #fff) drop-shadow(0 0 2px rgba(255,255,255,.7));}
#gta-hud .gta-gunicon span{font-size:30px;line-height:1;}
#gta-hud .gta-ammo{position:absolute;left:0;top:0;font-size:15px;line-height:1;font-weight:800;
  white-space:nowrap;font-variant-numeric:tabular-nums;text-shadow:0 0 3px rgba(0,0,0,.95),0 1px 2px #000;}
#gta-hud .gta-reload{flex-basis:100%;font-size:12px;line-height:14px;letter-spacing:.08em;color:#ffd84a;
  visibility:hidden;}
#gta-hud .gta-reload.on{visibility:visible;animation:gta-blink .5s ease-in-out infinite;}
#gta-hud .gta-flight{margin-top:6px;margin-bottom:4px;font-size:12px;line-height:1.35;font-variant-numeric:tabular-nums;}
#gta-hud .gta-chute{color:#bff3ff;}
#gta-hud .gta-acorns{font-size:13px;font-weight:800;line-height:1.25;color:#ffd23f;font-variant-numeric:tabular-nums;}
#gta-hud .gta-debt{font-size:11px;line-height:1.25;color:#f5b7b1;margin-top:2px;font-variant-numeric:tabular-nums;}
#gta-hud .gta-cracked{font-size:12px;margin-top:4px;}
#gta-hud .gta-stunts{font-size:11px;margin-top:4px;color:#bff3ff;}
#gta-hud .gta-time{font-size:11px;margin-top:3px;opacity:.85;font-variant-numeric:tabular-nums;}
#gta-hud .gta-fade{transition:opacity .5s ease;}
#gta-hud .gta-fade.gone{opacity:0;}
#gta-hud .gta-buff{margin-top:4px;padding:2px 8px;border-radius:999px;background:rgba(247,230,28,.2);border:1px solid #f7e61c;color:#fff799;font-size:11px;width:fit-content;}
#gta-hud .gta-boost-wrap{width:140px;height:7px;border-radius:999px;background:rgba(0,0,0,.55);border:1px solid rgba(255,255,255,.35);overflow:hidden;display:none;}
#gta-hud .gta-boost-fill{height:100%;width:100%;background:linear-gradient(90deg,#f59e0b,#38bdf8);transition:width .06s linear;}
#gta-hud .gta-callout{position:absolute;left:50%;top:16%;transform:translateX(-50%);text-align:center;pointer-events:none;z-index:2;
  width:max-content;max-width:calc(100vw - 32px);}
#gta-hud .gta-callout-main{font-size:clamp(22px,5vw,42px);font-weight:900;letter-spacing:.04em;color:#ffd23f;text-shadow:0 2px 8px rgba(0,0,0,.95);animation:gta-scale-in .25s ease-out both;}
#gta-hud .gta-callout-sub{font-size:clamp(13px,2.5vw,18px);font-weight:700;color:#bff3ff;text-shadow:0 1px 4px rgba(0,0,0,.95);margin-top:2px;}
#gta-hud .gta-flash{position:fixed;inset:0;background:#fff;opacity:0;pointer-events:none;z-index:4;transition:opacity .28s ease-out;}
#gta-hud .gta-quest{display:none;margin-top:10px;font-size:11.5px;line-height:1.3;}
#gta-hud .gta-qtitle{font-size:9.5px;letter-spacing:.16em;text-transform:uppercase;opacity:.7;}
#gta-hud .gta-qline{margin-top:3px;font-weight:600;animation:gta-qline-in .35s ease-out both;}
#gta-hud .gta-qline::before{content:'';display:inline-block;width:4px;height:4px;border-radius:50%;background:#ffd23f;margin:0 6px 2px 0;vertical-align:middle;}
#gta-hud .gta-name{color:#ffd23f;font-weight:800;}
#gta-hud .gta-quest .gta-demo{display:inline-block;margin-left:6px;padding:0 6px;border-radius:999px;background:#d64541;font-size:10px;letter-spacing:.08em;}
#gta-hud .gta-help{font-size:11px;margin-top:6px;opacity:.95;line-height:1.3;}
#gta-hud .gta-tr{position:absolute;top:calc(var(--sat) + var(--m));right:calc(var(--sar) + var(--m));}
#gta-hud .gta-map{display:block;border-radius:12px;border:2px solid rgba(255,255,255,.75);
  box-shadow:0 2px 6px rgba(0,0,0,.4);pointer-events:auto;cursor:zoom-in;touch-action:none;}
#gta-hud .gta-big{position:absolute;inset:0;display:none;align-items:center;justify-content:center;
  padding:max(8px,env(safe-area-inset-top)) max(8px,env(safe-area-inset-right)) max(8px,env(safe-area-inset-bottom)) max(8px,env(safe-area-inset-left));
  box-sizing:border-box;background:rgba(0,0,0,.78);pointer-events:auto;z-index:3;}
#gta-hud .gta-big.open{display:flex;}
body.gta-bigmap-open #gta-touch,body.gta-bigmap-open #gta-dock,body.gta-bigmap-open #gta-more-btn,
body.gta-bigmap-open #gta-more-pins{visibility:hidden;}
#gta-hud .gta-bigstage{display:flex;gap:12px;align-items:center;max-width:100%;max-height:100%;}
#gta-hud .gta-bigstage.row{flex-direction:row;}
#gta-hud .gta-bigstage.col{flex-direction:column;}
#gta-hud .gta-bigcol{display:flex;flex-direction:column;align-items:center;gap:8px;}
#gta-hud .gta-bigmap{position:relative;border-radius:12px;border:2px solid rgba(255,255,255,.85);overflow:hidden;background:#0b0d10;}
#gta-hud .gta-bigmap canvas{display:block;cursor:grab;touch-action:none;}
#gta-hud .gta-bmbtn{position:absolute;width:44px;height:44px;border-radius:22px;border:2px solid rgba(255,255,255,.8);
  background:rgba(20,20,20,.7);color:#fff;font:700 22px/1 system-ui,sans-serif;padding:0;display:flex;align-items:center;
  justify-content:center;pointer-events:auto;cursor:pointer;touch-action:none;}
#gta-hud .gta-bmbtn:active{background:rgba(255,210,63,.35);}
#gta-hud .gta-bmclose{top:6px;right:6px;}
#gta-hud .gta-bmin{right:6px;bottom:6px;}
#gta-hud .gta-bmout{right:6px;bottom:56px;}
#gta-hud .gta-bmhome{right:6px;bottom:106px;font-size:20px;}
#gta-hud .gta-b3d{min-width:44px;min-height:44px;border-radius:22px;border:2px solid rgba(255,255,255,.8);background:rgba(20,20,20,.7);color:#fff;font:700 14px/1 system-ui,sans-serif;cursor:pointer;touch-action:manipulation;}
#gta-hud .gta-b3d[aria-pressed=true]{background:rgba(255,210,63,.45);}
#gta-hud .gta-bigbar{display:flex;align-items:center;gap:10px;max-width:100%;}
#gta-hud .gta-big .gta-bighint{font-size:12px;opacity:.9;line-height:1.25;}
/* A phone (G9#13): the map fills the safe area; the Legend button floats top-left, the legend is a sheet at the bottom. */
#gta-hud .gta-big.full{padding:max(6px,env(safe-area-inset-top)) max(6px,env(safe-area-inset-right)) max(6px,env(safe-area-inset-bottom)) max(6px,env(safe-area-inset-left));}
#gta-hud .gta-big.full .gta-bigbar{position:absolute;left:6px;top:6px;}
#gta-hud .gta-big.full .gta-bighint{display:none;}
#gta-hud .gta-legendpanel{display:none;overflow:auto;box-sizing:border-box;touch-action:pan-y;overscroll-behavior:contain;}
#gta-hud .gta-legendpanel.on{display:block;}
/* G9 N8: a scroll cue (a fade stuck to the bottom edge) and a close mark of the panel's own. */
#gta-hud .gta-legendpanel.over::after{content:'';display:block;position:sticky;bottom:-6px;height:18px;margin:-18px -8px -6px;background:linear-gradient(transparent,rgba(10,12,16,.92));pointer-events:none;}
#gta-hud .gta-legendclose{display:none;}#gta-hud .gta-legendpanel.over .gta-legendclose{display:block;position:sticky;top:0;float:right;z-index:1;min-width:44px;min-height:44px;margin:-6px -8px 0 0;border:0;border-radius:10px;background:transparent;color:#fff;font:700 18px system-ui,sans-serif;cursor:pointer;touch-action:manipulation;}
#gta-hud .gta-legendpanel.side{align-self:center;}
#gta-hud .gta-legendpanel.over{position:absolute;left:6px;right:60px;bottom:6px;max-height:40%;padding:6px 8px;border-radius:12px;
  background:rgba(10,12,16,.86);}
#gta-hud .gta-lgroup{break-inside:avoid;margin-bottom:8px;display:flex;flex-wrap:wrap;gap:4px 6px;align-items:flex-start;}
#gta-hud .gta-legendpanel.side .gta-lgroup{flex-direction:column;flex-wrap:nowrap;}
#gta-hud .gta-lhead{flex-basis:100%;font:800 10px system-ui,sans-serif;letter-spacing:.12em;text-transform:uppercase;opacity:.7;margin:2px 0 0 2px;}
#gta-hud .gta-chip{display:inline-flex;align-items:center;gap:6px;padding:2px 12px 2px 8px;border-radius:999px;min-height:44px;max-width:100%;
  box-sizing:border-box;background:rgba(20,22,28,.78);border:1px solid rgba(255,255,255,.25);color:#fff;font:600 12px system-ui,sans-serif;white-space:nowrap;
  cursor:pointer;touch-action:manipulation;}
#gta-hud .gta-chip span{overflow:hidden;text-overflow:ellipsis;min-width:0;}
#gta-hud .gta-chip.off{opacity:.45;text-decoration:line-through;}
#gta-hud .gta-chip.allon{padding:2px 14px;border-color:#ffd23f;}
#gta-hud .gta-bmsearch{position:relative;display:flex;align-items:center;}
#gta-hud .gta-bmsearch input{box-sizing:border-box;width:100%;min-height:44px;padding:0 12px;border-radius:22px;border:2px solid rgba(255,255,255,.8);
  background:rgba(20,20,20,.75);color:#fff;font:16px system-ui,sans-serif;pointer-events:auto;}
#gta-hud .gta-bmres{position:absolute;left:0;right:0;top:48px;z-index:5;max-height:calc(44px * 5.5);overflow:auto;border-radius:10px;
  background:rgba(10,12,16,.95);border:1px solid rgba(255,255,255,.3);touch-action:pan-y;overscroll-behavior:contain;display:none;}
#gta-hud .gta-bmres.on{display:block;}
#gta-hud .gta-bmres button{display:flex;align-items:center;gap:8px;width:100%;min-height:44px;padding:4px 12px;border:0;
  border-bottom:1px solid rgba(255,255,255,.12);background:transparent;color:#fff;font:600 14px system-ui,sans-serif;text-align:left;
  cursor:pointer;touch-action:manipulation;}
#gta-hud .gta-bmres button small{flex:none;font-size:11px;opacity:.7;min-width:70px;}
#gta-hud .gta-chip canvas{width:26px;height:26px;flex:none;}
#gta-hud .gta-big .gta-legendbtn{min-width:44px;min-height:44px;padding:0 14px;border-radius:22px;border:2px solid rgba(255,255,255,.8);
  background:rgba(20,20,20,.6);color:#fff;font:700 13px system-ui,sans-serif;pointer-events:auto;cursor:pointer;touch-action:manipulation;}
#gta-hud .gta-big .gta-legendbtn[aria-pressed="true"]{background:rgba(255,210,63,.3);border-color:#ffd23f;}
#gta-hud .gta-toasts{position:absolute;top:calc(var(--sat) + var(--m));left:50%;transform:translateX(-50%);
  display:flex;flex-direction:column;align-items:center;gap:6px;width:max-content;max-width:50vw;z-index:1;}
#gta-hud .gta-pill{background:rgba(0,0,0,.62);border-radius:999px;padding:6px 14px;font-size:14px;
  line-height:1.25;text-align:center;box-sizing:border-box;max-width:100%;}
#gta-hud .gta-toast{transition:opacity .4s ease;}
#gta-hud .gta-toast.out{opacity:0;}
#gta-hud .gta-cross{position:absolute;left:50%;top:50%;width:24px;height:24px;margin:-12px 0 0 -12px;}
#gta-hud .gta-cross svg{width:24px;height:24px;overflow:visible;display:block;}
#gta-hud .gta-biome{position:absolute;left:0;right:0;top:22%;text-align:center;padding:0 16px;box-sizing:border-box;
  font-size:clamp(20px,5.5vw,40px);line-height:1.1;font-weight:800;text-shadow:0 2px 6px rgba(0,0,0,.9);
  opacity:0;transition:opacity .6s ease;}
#gta-hud .gta-biome.show{opacity:1;transition:opacity .15s ease;}
#gta-hud .gta-bottom{position:absolute;left:0;right:0;bottom:calc(var(--sab) + 120px);
  display:flex;flex-direction:column;align-items:center;gap:6px;padding:0 16px;box-sizing:border-box;}
#gta-hud .gta-banner{position:absolute;left:0;right:0;top:38%;transform:translateY(-50%);text-align:center;padding:0 16px;}
#gta-hud .gta-banner-text{display:inline-block;font-size:clamp(28px,7vw,64px);line-height:1.1;font-weight:800;
  text-shadow:0 2px 6px rgba(0,0,0,.9);animation:gta-scale-in .3s ease-out both;}
#gta-hud .gta-banner-text.out{animation:gta-fade-out .4s ease-in both;}
#gta-hud .gta-vhint{font-size:12px;display:flex;flex-wrap:wrap;justify-content:center;gap:4px 10px;
  max-width:min(92vw,640px);}
#gta-hud .gta-online{font-size:12px;}
@keyframes gta-pulse{0%,100%{transform:scale(1);}50%{transform:scale(1.18);}}
@keyframes gta-blink{0%,100%{opacity:1;}50%{opacity:.35;}}
@keyframes gta-scale-in{0%{transform:scale(2.2);opacity:0;}60%{transform:scale(.95);opacity:1;}100%{transform:scale(1);opacity:1;}}
@keyframes gta-fade-out{from{opacity:1;}to{opacity:0;}}
@keyframes gta-qline-in{from{opacity:0;transform:translateX(-6px);}to{opacity:1;transform:none;}}
/* Desktop: the achievement toasts start below the Gnomlet button row (G6), not on top of it. */
@media (min-width:601px) and (min-height:501px){
  #la-toast-stack{top:calc(env(safe-area-inset-top) + max(18px,4vw) + var(--gta-map,128px) + 62px)!important;}
}
@media (max-width:600px){
  #gta-hud .gta-toasts{max-width:80vw;}
  #gta-hud .gta-qtitle{font-size:9px;}
  #gta-hud .gta-qline{font-size:11px;margin-top:3px;}
}
/*
 * Portrait phone: the touch buttons fill the bottom ~260 px, so the prompt sits above them. The toasts and callouts go
 * under the right-hand column (G9#18, G7#23), and the card stops short of the pinned shortcuts (G9#3).
 */
@media (max-width:600px) and (min-height:501px){
  #gta-hud .gta-tl{max-width:min(190px,calc(100vw - 2 * var(--m) - 160px));}
  #gta-hud .gta-bottom{bottom:calc(var(--sab) + 275px);}
  #gta-hud .gta-toasts{top:calc(var(--sat) + var(--m) + var(--gta-map, 96px) + 190px);}
  #gta-hud .gta-callout{top:52%;}
  /* The region card sits just above the toasts, left of the right-hand column. */
  #gta-hud .gta-biome{top:calc(var(--sat) + var(--m) + var(--gta-map, 96px) + 150px);padding:0 104px 0 12px;font-size:22px;}
}
/*
 * Short screens (a phone in landscape): smaller panel, prompt down low between the stick and the buttons. The status
 * moves left of the minimap, so the gun block ends above the touch buttons (G9#18); callouts sit under the toasts.
 */
@media (max-height:500px){
  #gta-hud .gta-tl{transform:scale(.78);transform-origin:top left;}
  #gta-hud .gta-bottom{bottom:calc(var(--sab) + 104px);left:22%;right:22%;padding:0;}
  #gta-hud .gta-bottom .gta-pill{font-size:12px;padding:4px 10px;}
  #gta-hud .gta-help{display:none;}
  #gta-hud .gta-toasts{top:calc(var(--sat) + 8px);max-width:40vw;}
  #gta-hud .gta-callout{top:30%;}
  #gta-hud .gta-rcol{top:calc(var(--sat) + var(--m) + var(--gta-map, 96px) + 56px);}
  #gta-hud .gta-status{position:absolute;top:calc(-1 * (var(--gta-map, 96px) + 56px));right:calc(var(--gta-map, 96px) + 12px);}
}
`;
