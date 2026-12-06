// Gnome Theft Auto HUD: Hat Watch hats, health bar, gun and ammo, flight readout, cracked count, crosshair, prompts,
// toasts, a biome label, a big banner and a minimap. Everything lives in one #gta-hud container appended to #ui.
import { damagedDef, getPrefab, prefabIcon, prefabIconElement } from '@lawn/prefabs';
import { CITY_HALF, GUNS, MAX_HEAT, ROAD_WIDTH, ROOTWELL_AIRFIELD, TERRAIN, WORLD_HALF } from './config';
import { REGIONS, REGION_IDS, regionAt, waterBodies, waterPaths } from './levels';
import { BODIES } from './water';
import { GRID_N, normalAt, terrainFlat } from './terrain';
import type { Blip, GunKind, Hud, HudState, RoadNode, WatchSearch, World } from './types';
import { isTyping, KEYS } from './keys';
import {
  BIG_BADGE_R, type BadgeSpot, drawPlaceIcon, isPlace, labelCase, layoutMapLabels, LEGEND_GROUP_NAME, type MapLabelObstacle, thinBadges, PLACE_GROUP, PLACE_STYLE, RIM_PLACES,
  type LegendGroup, type MapLabelWish, type PlaceKind,
} from './mapIcons';
import { Z } from './ui/layers';
import { touchClusterTop } from './input';
import { setToastRect } from './bubbleClamp';
import { activityHidesGun, currentTouchActivity } from './activityMode';
import { currentInterior } from './interiors/runtime';
import { paintGridBytes } from './terrainPaint';
import { groundMapColour, REGION_MAP } from './map/palette';
import { GROUND_KIND } from './terrainMesh';
import { PAINT_KINDS, type PaintKind } from './landforms';
import { PIT_LANE, TRACK, trackSamples } from './raceTrack/track';
import { ALL_TRACKS } from './raceTrack/tracks';
import { ROUTES, routesOfKind } from './mountainRoutes/routes';
import type { Track } from './raceTrack/trackDef';
import { drawSkywaysOnMap } from './highways/map';
import { drawRoute } from './highways/routeDraw';
import { filterBlips, legendKeyOf, PLAYER_KEY, ROUTE_KEY, toggleHidden, VEHICLE_KEY } from './mapLegend';
import { searchBlips } from './mapSearch';
import { extrudeBuildings, extrusionFaces, getMapBuildings, setMapBuildings, raisePx, RAISE_MIN_ZOOM } from './mapBuildings';
import { clampView, fitScale, fitView, panBy, zoomAt, type MapView, type MapViewport } from './bigMapView';
import { registerAction } from './ui/actions';
import { controlsFor, esc, fillHint, glyphHtml, glyphText } from './ui/glyphs';
import { currentGlyphSet, onInputSourceChange } from './ui/inputSource';

const CSS = `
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

/*
 * The two meters are faces, after the Doom status face: the head shows the level in five stages. Clay has a bar beside
 * it and the Hat Watch a row of hat pips, so the exact amount reads at a glance.
 *  - Clay (life): the face cracks and chunks off as health drops, down to a crumbled head.
 *  - Hat Watch (wanted): the face goes from calm to alarmed as the watch rises, and gets a cap from the second stage.
 */
/** Chunks knocked out of a life head: [shape, the stage at or below which it is gone]. */
const CHUNKS: [string, number][] = [
  ['19,4 30,5 28,13 22,10 18,8', 3],
  ['3,20 8,19 9,27 4,28', 2],
  ['3,8 9,6 8,13 4,14', 1],
  ['9,3 17,2 16,8 10,9', 0],
];
/** Cracks in a life head: [line, the stage at or below which it shows]. */
const CRACKS: [string, number][] = [
  ['17,6 15,11 18,14 16,19', 3],
  ['9,13 12,15 10,19', 2],
  ['23,15 21,19 24,22', 1],
];
const eye = (x: number, y: number, ink: string, r = 1.3) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${ink}" stroke="none"/>`;
const EYES_X = '<path d="M9.5 12.5 L13 15.5 M13 12.5 L9.5 15.5 M19 12.5 L22.5 15.5 M22.5 12.5 L19 15.5"/>';
/** Hat Watch's police cap, with its badge: it marks the wanted face as a cop-watch gnome, never a plain gnome. */
const COP_CAP = '<path d="M6.5 10.5 Q16 -1 25.5 10.5 Z" fill="#2f55d4"/>' +
  '<path d="M4.5 10.6 H27.5" stroke="#1d3aa0" stroke-width="2"/>' +
  '<circle cx="16" cy="6.8" r="1.5" fill="#ffd23f" stroke="none"/>';
/** THE HOA's obsidian-and-gold enforcement cap for heat stage 4. */
const HOA_CAP = '<path d="M6.5 10.5 Q16 -1 25.5 10.5 Z" fill="#18181f"/>' +
  '<path d="M4.5 10.6 H27.5" stroke="#d4af37" stroke-width="2"/>' +
  '<polygon points="16,4.5 18.2,7.4 16,9 13.8,7.4" fill="#d4af37" stroke="none"/>';
/** The smug gnome's pointed red hat. */
const GNOME_HAT = '<path d="M16 -1 L21.5 8.4 L10.5 8.4 Z" fill="#c8322b"/>' +
  '<rect x="9" y="7" width="14" height="2.4" rx="1.2" fill="#c8322b"/>';

/**
 * The features of a face for a stage. Life: 4 is a smug gnome (half-lidded, smirking), and it falls to a crumbled 0.
 * Wanted: 0 is a stern cop-watch gnome and 4 is furious and shouting.
 */
function featuresSvg(kind: 'life' | 'wanted', stage: number, ink: string): string {
  if (kind === 'life') {
    const smugEyes = '<path d="M9.5 14 Q12 12.2 14.5 14 M17.5 14 Q20 12.2 22.5 14"/>';
    const mouths = [
      '<path d="M10 23.5 L12 21.5 L14 23.5 L16 21.5 L18 23.5 L20 21.5 L22 23.5"/>',
      '<ellipse cx="16" cy="22.5" rx="2.2" ry="1.6"/>',
      '<path d="M11 23 Q16 20 21 23"/>',
      '<path d="M12 21.5 Q17 22.5 21.5 20"/>',
      '<path d="M12 21.5 Q17.5 24.5 21.5 19.5"/>',
    ];
    const eyes = stage <= 1 ? EYES_X : stage === 2 ? '<path d="M10 13.5 L13.5 14.5 M18.5 14.5 L22 13.5"/>' : smugEyes;
    return eyes + mouths[stage];
  }
  const eyes = eye(12, 14, ink) + eye(20, 14, ink);
  const brows = (y1: number, y2: number, w: number) =>
    `<path d="M9.5 ${y1} L13.5 ${y2} M18.5 ${y2} L22.5 ${y1}" stroke-width="${w}"/>`;
  switch (stage) {
    case 0: return eyes + brows(12, 12, 1.3) + '<path d="M11.5 22 H20.5"/>' + COP_CAP;
    case 1: return eyes + brows(11.2, 12.2, 1.4) + '<path d="M11.5 22.5 Q16 21.5 20.5 22.5"/>' + COP_CAP;
    case 2: return eyes + brows(10, 11.8, 1.4) + '<path d="M11 23 Q16 21 21 23"/>' + COP_CAP;
    case 3: return eye(12, 14, ink, 1.5) + eye(20, 14, ink, 1.5) + brows(9.8, 11.5, 1.6) + '<path d="M11 23.5 Q16 19.5 21 23.5"/>' + COP_CAP;
    default:
      return `<path d="M9.5 13.5 L14.5 14.5 M17.5 14.5 L22.5 13.5"/>` +
        `<ellipse cx="16" cy="22.5" rx="2.6" ry="2.2" fill="${ink}" stroke="none"/>` + HOA_CAP;
  }
}

let maskSeq = 0;
/**
 * A meter face: `stage` (0..4) sets its look. No ring round it (G9#16): a ring made the faces read as round buttons; the
 * amount now shows beside the face (Clay's bar, the Hat Watch's hat pips).
 */
function faceSvg(kind: 'life' | 'wanted', stage: number, color: string): string {
  const s = Math.max(0, Math.min(4, stage));
  const life = kind === 'life';
  const ink = life ? '#2b1b10' : '#ffffff';
  const headFill = life ? color : s === 4 ? '#8a2a2a' : 'rgba(255,255,255,.14)';
  const head = `<circle cx="16" cy="16" r="11.5" fill="${headFill}" stroke="rgba(255,255,255,.85)" stroke-width="1.1"/>`;
  let body = head;
  if (life) {
    const id = `gta-crumb-${++maskSeq}`;
    const gone = CHUNKS.filter(([, at]) => s <= at).map(([pts]) => `<polygon points="${pts}" fill="#000"/>`).join('');
    const cracks = CRACKS.filter(([, at]) => s <= at).map(([pts]) => `<polyline points="${pts}"/>`).join('');
    body = `<mask id="${id}"><rect width="32" height="32" fill="#fff"/>${gone}</mask>` +
      `<g mask="url(#${id})">${head}<g fill="none" stroke="rgba(40,20,10,.75)" stroke-width="0.9">${cracks}</g></g>`;
  }
  const feat = `<g fill="none" stroke="${ink}" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round">${featuresSvg(kind, s, ink)}</g>`;
  return `<svg viewBox="0 0 32 32" aria-hidden="true">${body}${life ? GNOME_HAT : ''}${feat}</svg>`;
}

/**
 * The 3D face for a meter at a damage level (gta-faces.ts), as a picture. Null without WebGL, and the SVG face is used.
 * Level 0 is the healthy or calm face; the stages are cumulative.
 */
function faceArt(kind: 'life' | 'wanted', level: number): string | null {
  const base = getPrefab(kind === 'life' ? 'gta-face-clay' : 'gta-face-wanted');
  if (!base) return null;
  try {
    return prefabIcon(damagedDef(base, level), { size: 96, yaw: 0, variant: `lv${level}` });
  } catch {
    return null;
  }
}

/** Draws a meter face: its 3D face at `level`, or the SVG face if there is no picture. */
function drawMeter(slot: HTMLElement, kind: 'life' | 'wanted', level: number, color: string): void {
  const art = faceArt(kind, level);
  if (!art) {
    const stage = kind === 'life' ? 4 - level : level;
    slot.innerHTML = faceSvg(kind, stage, color);
    return;
  }
  const img = document.createElement('img');
  img.src = art;
  img.alt = '';
  slot.replaceChildren(img);
}

/** How many Hat Watch pips there are: one per watch level (the last is THE HOA's gold one). */
export const HEAT_PIPS = Math.max(MAX_HEAT, 4);

/**
 * The Hat Watch level as pips (G9#16, the GTA stars in gnome style): `lit` pointed hats filled, the next one part-filled
 * by the fraction. Pip i is lit when heat >= i + 1. THE HOA's pip (the last) is gold.
 */
export function heatPips(heat: number): { lit: number; part: number } {
  const h = Math.max(0, Math.min(HEAT_PIPS, heat));
  const lit = Math.floor(h + 1e-6);
  return { lit, part: lit >= HEAT_PIPS ? 0 : h - lit };
}

/** One pointed-hat pip: `fill` 0..1 is how much of it is coloured (from the brim up). */
function pipSvg(fill: number, gold: boolean): string {
  const color = gold ? '#d4af37' : '#d93636';
  const id = `gta-pip-${++maskSeq}`;
  const top = (18 - 17 * clamp01(fill)).toFixed(2);
  const hat = 'M8 1 L14.5 15 H1.5 Z';
  const cls = fill >= 1 ? 'gta-pip lit' : 'gta-pip';
  return `<svg class="${cls}" viewBox="0 0 16 18" aria-hidden="true"><defs><clipPath id="${id}"><rect x="0" y="${top}" width="16" height="18"/></clipPath></defs>` +
    `<path d="${hat}" fill="rgba(0,0,0,.45)" stroke="rgba(255,255,255,.7)" stroke-width="1.1" stroke-linejoin="round"/>` +
    `<path d="${hat}" fill="${color}" clip-path="url(#${id})"/>` +
    `<rect x="0.5" y="14.6" width="15" height="2.6" rx="1.3" fill="${fill > 0 ? color : 'rgba(255,255,255,.55)'}"/></svg>`;
}

/** The Hat Watch pips as SVG. */
function pipsSvg(heat: number): string {
  const { lit, part } = heatPips(heat);
  let out = '';
  for (let i = 0; i < HEAT_PIPS; i++) out += pipSvg(i < lit ? 1 : i === lit ? part : 0, i === HEAT_PIPS - 1);
  return out;
}

// Centred crosshair: a dot with four ticks. A dark halo under a white line reads on light and dark ground.
const TICKS = 'M12 3.5V8.5M12 15.5V20.5M3.5 12H8.5M15.5 12H20.5';
const CROSS_SVG =
  '<svg viewBox="0 0 24 24" aria-hidden="true">' +
  `<path d="${TICKS}" fill="none" stroke="rgba(0,0,0,.65)" stroke-width="3.4" stroke-linecap="round"/>` +
  '<circle cx="12" cy="12" r="2.4" fill="rgba(0,0,0,.65)"/>' +
  `<path d="${TICKS}" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/>` +
  '<circle cx="12" cy="12" r="1.3" fill="#fff"/></svg>';

const DRY_DARK = [120, 40, 20];
const DRY_LIGHT = [214, 140, 80];
const MAP_RANGE = 150;            // the minimap shows this far from the player, each way
const MAP_VIEW = MAP_RANGE * 2;   // world units across the minimap
/** Longest side of the map background picture, px (a phone-sized texture); the world is drawn scaled to fit. */
const MAP_BG_MAX_PX = 2048;
const MAP_BLANK = '#0b0d10';
const BIOME_SHOW_MS = 3000;
/** D38: how long Kiln-Debt shows after it changes, and the stunt count after a landing, ms. */
const DEBT_SHOW_MS = 4000;
const STUNTS_SHOW_MS = 5000;
/** G7#22: how long a vehicle's name pill shows after you get in, ms. */
const VEHICLE_NAME_MS = 3000;
/** Toasts on screen at once (desktop, phone), and the most that may wait. */
const TOAST_MAX = 3;
const TOAST_MAX_PHONE = 2;
const TOAST_QUEUE_MAX = 6;
const HELP_TOUCH = 'Stick to move · drag to look · Aim · Fire · Reload · Enter / Exit';
const hexColor = (n: number) => '#' + n.toString(16).padStart(6, '0');
/** Big-map name positions where the average of the border would land on a corner (world coordinates). */
const LABEL_AT: Partial<Record<string, [number, number]>> = { 'loch-moss': [-720, -720], 'tallgrass-commons': [-720, 720] };
const averagePoint = (pts: [number, number][]): [number, number] => {
  let x = 0;
  let z = 0;
  for (const [px, pz] of pts) {
    x += px;
    z += pz;
  }
  return [x / pts.length, z / pts.length];
};

/** Minimap colours for roads, water, buildings: pushed apart so objects read at a glance. Region colours come from the ground, in src/map/palette.ts. */
const MAP = {
  road: 0x23272e, roadEdge: 0xfff1c2, sand: 0xf3dc98, wall: 0x3b2f14, runway: 0x23272e, runwayEdge: 0xffffff,
  building: 0x9aa6b4, outline: 0x0c0f13, water: 0x3d8fd6,
} as const;
const OUTLINE = hexColor(MAP.outline);
const PIN = '#ffd23f';
const TAXI_YELLOW = '#f2c230';
const TAU = Math.PI * 2;

/** Vertical bob of an objective pin, in CSS px: a slow lift and drop. */
const pinBob = (t: number, r: number) => Math.sin(t * 4) * r * 0.25;

/** An objective pin: a gold star that turns and bobs, with a ring rippling out from it. `dot` is the colour at its heart. */
function drawPin(g: CanvasRenderingContext2D, x: number, y: number, r: number, t: number, dot: string): void {
  const cy = y + pinBob(t, r);
  const f = (t * 0.8) % 1;
  g.globalAlpha = 1 - f;
  g.strokeStyle = PIN;
  g.lineWidth = 1.5;
  g.beginPath();
  g.arc(x, cy, r + f * r, 0, TAU);
  g.stroke();
  g.globalAlpha = 1;
  g.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = t * 1.6 + (i * Math.PI) / 4;
    const rr = i % 2 === 0 ? r : r * 0.55;
    if (i === 0) g.moveTo(x + Math.cos(a) * rr, cy + Math.sin(a) * rr);
    else g.lineTo(x + Math.cos(a) * rr, cy + Math.sin(a) * rr);
  }
  g.closePath();
  g.fillStyle = PIN;
  g.fill();
  g.strokeStyle = OUTLINE;
  g.lineWidth = 1.2;
  g.stroke();
  g.fillStyle = dot;
  g.beginPath();
  g.arc(x, cy, r * 0.3, 0, TAU);
  g.fill();
}

/** An objective off the edge of the minimap: an arrow on the rim (at x, y) pointing away from the centre (cx, cy). */
function drawEdgePointer(
  g: CanvasRenderingContext2D, x: number, y: number, cx: number, cy: number, t: number, color = PIN,
): void {
  const len = Math.hypot(x - cx, y - cy) || 1;
  const ux = (x - cx) / len;
  const uy = (y - cy) / len;
  const push = Math.sin(t * 4) * 1.5; // bobs in and out along its ray
  const bx = x - ux * push;
  const by = y - uy * push;
  const px = -uy;
  const py = ux;
  g.beginPath();
  g.moveTo(bx + ux * 6, by + uy * 6);
  g.lineTo(bx - ux * 3 + px * 4.5, by - uy * 3 + py * 4.5);
  g.lineTo(bx - ux * 3 - px * 4.5, by - uy * 3 - py * 4.5);
  g.closePath();
  g.fillStyle = color;
  g.fill();
  g.strokeStyle = OUTLINE;
  g.lineWidth = 1.2;
  g.stroke();
}

/** The colour an edge pointer or pulse takes for a quest blip: gold for a story giver or an untyped blip, else its own. */
function kindColor(b: Blip): string {
  return b.kind === undefined || b.kind === 'main' ? PIN : b.color;
}

/** A ring that fades out from a marker, in `color`. */
function pulseRing(g: CanvasRenderingContext2D, x: number, y: number, r: number, t: number, color: string): void {
  const f = (t * 0.8) % 1;
  g.globalAlpha = 1 - f;
  g.strokeStyle = color;
  g.lineWidth = 1.5;
  g.beginPath();
  g.arc(x, y, r + f * r, 0, TAU);
  g.stroke();
  g.globalAlpha = 1;
}

/**
 * A quest blip by its kind: story = gold star, side = coloured "?" diamond, objective = orange target rings, taxi =
 * yellow "T" square. A blip with no kind is drawn as the plain objective pin. Bobs and pulses unless `still`.
 */
function drawMarker(g: CanvasRenderingContext2D, x: number, y: number, r: number, t: number, b: Blip, still = false): void {
  if (!b.kind) {
    drawPin(g, x, y, r, t, b.color);
    return;
  }
  if (isPlace(b)) {
    drawPlaceIcon(g, x, y, r, b.kind);
    return;
  }
  const cy = still ? y : y + pinBob(t, r);
  if (!still) pulseRing(g, x, cy, r, t, b.kind === 'main' ? PIN : b.kind === 'taxi' ? TAXI_YELLOW : b.color);
  if (b.kind === 'main') {
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const rr = i % 2 === 0 ? r * 1.25 : r * 0.5;
      if (i === 0) g.moveTo(x + Math.cos(a) * rr, cy + Math.sin(a) * rr);
      else g.lineTo(x + Math.cos(a) * rr, cy + Math.sin(a) * rr);
    }
    g.closePath();
    g.fillStyle = PIN;
    g.fill();
    g.strokeStyle = OUTLINE;
    g.lineWidth = 1.2;
    g.stroke();
  } else if (b.kind === 'side') {
    const d = r * 1.15;
    g.beginPath();
    g.moveTo(x, cy - d);
    g.lineTo(x + d, cy);
    g.lineTo(x, cy + d);
    g.lineTo(x - d, cy);
    g.closePath();
    g.fillStyle = b.color;
    g.fill();
    g.strokeStyle = OUTLINE;
    g.lineWidth = 1.2;
    g.stroke();
    g.font = `700 ${Math.round(r * 1.4)}px system-ui,sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = '#fff';
    g.fillText('?', x, cy);
    g.textBaseline = 'alphabetic';
  } else if (b.kind === 'objective') {
    g.strokeStyle = b.color;
    g.lineWidth = 2;
    g.beginPath();
    g.arc(x, cy, r, 0, TAU);
    g.stroke();
    g.beginPath();
    g.arc(x, cy, r * 0.45, 0, TAU);
    g.fillStyle = b.color;
    g.fill();
    g.strokeStyle = OUTLINE;
    g.lineWidth = 1.2;
    g.stroke();
  } else {
    const h = r * 0.9;
    const rr = 2;
    g.beginPath();
    g.moveTo(x - h + rr, cy - h);
    g.arcTo(x + h, cy - h, x + h, cy + h, rr);
    g.arcTo(x + h, cy + h, x - h, cy + h, rr);
    g.arcTo(x - h, cy + h, x - h, cy - h, rr);
    g.arcTo(x - h, cy - h, x + h, cy - h, rr);
    g.closePath();
    g.fillStyle = TAXI_YELLOW;
    g.fill();
    g.strokeStyle = OUTLINE;
    g.lineWidth = 1.2;
    g.stroke();
    g.font = `800 ${Math.round(r * 1.3)}px system-ui,sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = '#000';
    g.fillText('T', x, cy);
    g.textBaseline = 'alphabetic';
  }
}

interface LegendRow { text: string; group: LegendGroup; blip?: Blip; place?: PlaceKind; route?: string; dot?: string }
/** One legend row per place kind, in PLACE_STYLE's order. */
const PLACE_ROWS: LegendRow[] = (Object.keys(PLACE_STYLE) as PlaceKind[])
  .map((place) => ({ text: PLACE_STYLE[place].name, group: PLACE_GROUP[place], place }));
const LEGEND: LegendRow[] = [
  { text: 'Story mission', group: 'quests', blip: { x: 0, z: 0, color: PIN, kind: 'main' } },
  { text: 'Side quest (colour = who offers it)', group: 'quests', blip: { x: 0, z: 0, color: '#3ad1c4', kind: 'side' } },
  { text: 'Current objective', group: 'quests', blip: { x: 0, z: 0, color: '#ff7a00', kind: 'objective' } },
  { text: 'Turfton Taxi', group: 'quests', blip: { x: 0, z: 0, color: TAXI_YELLOW, kind: 'taxi' } },
  { text: 'Route to waypoint', group: 'quests', route: '#ffd23f' },
  ...PLACE_ROWS,
  { text: 'Parked vehicle', group: 'yours', dot: '#ffd23f' },
  { text: 'Other player', group: 'places', dot: '#7cf0ff' },
];
/** The legend's groups in the order it lists them (G9#14). */
const LEGEND_GROUPS: readonly LegendGroup[] = ['quests', 'services', 'shops', 'sport', 'yours', 'places'];

/** Legend rows grouped (G9#14): each non-empty group, in LEGEND_GROUPS order, with its rows in LEGEND order. */
export function groupLegendRows<R extends { group: LegendGroup }>(rows: readonly R[]): { group: LegendGroup; name: string; rows: R[] }[] {
  return LEGEND_GROUPS
    .map((group) => ({ group, name: LEGEND_GROUP_NAME[group], rows: rows.filter((r) => r.group === group) }))
    .filter((g) => g.rows.length > 0);
}

/** The legend rows that have something on the map right now: a place kind only when a blip of it exists, the route only when
 * one is set. Order is LEGEND's (quests, route, places, then the dots). */
function legendRowsFor(blips: readonly Blip[], hasRoute: boolean): LegendRow[] {
  const kinds = new Set<string>();
  let players = false;
  let others = false;
  for (const b of blips) {
    if (b.kind) kinds.add(b.kind);
    else if (b.player) players = true;
    else others = true;
  }
  return LEGEND.filter((row) => {
    if (row.place) return kinds.has(row.place);
    if (row.blip) return kinds.has(row.blip.kind as string);
    if (row.route) return hasRoute;
    if (row.dot === '#7cf0ff') return players;
    return others;
  });
}

/** A legend row's icon, drawn on a 26 x 26 CSS px canvas. */
function drawLegendIcon(c: HTMLCanvasElement, row: LegendRow): void {
  const dpr = Math.min(3, window.devicePixelRatio || 1);
  c.width = Math.round(26 * dpr);
  c.height = Math.round(26 * dpr);
  const g = c.getContext('2d');
  if (!g) return;
  g.scale(dpr, dpr);
  const ix = 13;
  const cy = 13;
  if (row.place) {
    drawPlaceIcon(g, ix, cy, 9, row.place);
  } else if (row.blip) {
    drawMarker(g, ix, cy, 7, 0, row.blip, true);
  } else if (row.route) {
    g.setLineDash([4, 3]);
    g.strokeStyle = row.route;
    g.lineWidth = 2.4;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(ix - 10, cy);
    g.lineTo(ix + 10, cy);
    g.stroke();
  } else if (row.dot) {
    g.beginPath();
    g.arc(ix, cy, 4, 0, TAU);
    g.fillStyle = row.dot;
    g.fill();
    g.strokeStyle = OUTLINE;
    g.lineWidth = 1;
    g.stroke();
  }
}

/** The minimap's side, CSS px: 96 on a phone (narrow, or short like a landscape phone), else 128. */
function minimapPx(): number {
  return window.innerWidth < 420 || window.innerHeight <= 500 ? 96 : 128;
}

/** How many ordinary places the minimap shows at most (G9#15); services and quest pins are on top of this. */
export const MINIMAP_PLACES = 5;
/** How many services (RIM_PLACES) the minimap shows at most, nearest first. */
export const MINIMAP_SERVICES = 4;

/**
 * The places the minimap draws (G9#15): the MINIMAP_SERVICES nearest services (RIM_PLACES) in range, then the
 * MINIMAP_PLACES nearest other places in range. Never a `tower` (downtown's skyline would fill the map). `range`: world units from the player to the edge.
 * Returned nearest first, each with its distance (the larger of |dx| and |dz|, the minimap's square measure).
 */
export function minimapPlaces<B extends Blip>(blips: readonly B[], px: number, pz: number, range: number): { b: B; d: number }[] {
  const services: { b: B; d: number }[] = [];
  const others: { b: B; d: number }[] = [];
  for (const b of blips) {
    if (!isPlace(b) || b.kind === 'tower') continue;
    const d = Math.max(Math.abs(b.x - px), Math.abs(b.z - pz));
    if (d >= range) continue;
    (RIM_PLACES.has(b.kind) ? services : others).push({ b, d });
  }
  others.sort((a, c) => a.d - c.d);
  services.sort((a, c) => a.d - c.d);
  return [...services.slice(0, MINIMAP_SERVICES), ...others.slice(0, MINIMAP_PLACES)].sort((a, c) => a.d - c.d);
}

/** How many quest-giver / living pins the minimap draws at full strength (G9#15). */
export const MINIMAP_PINS = 3;

/**
 * The minimap's non-place pins that stay at full strength (G9#15): the nearest `max` that are neither an objective
 * (`quest`) nor a player. Those two, and places, are never capped; the caller draws the rest dimmed.
 */
export function capMinimapPins<B extends { x: number; z: number; quest?: unknown; player?: unknown }>(
  blips: readonly B[], px: number, pz: number, max = MINIMAP_PINS,
): Set<B> {
  const cand: { b: B; d: number }[] = [];
  for (const b of blips) {
    if (b.quest || b.player) continue;
    cand.push({ b, d: Math.max(Math.abs(b.x - px), Math.abs(b.z - pz)) });
  }
  cand.sort((a, c) => a.d - c.d);
  return new Set(cand.slice(0, max).map((c) => c.b));
}

/**
 * The region card's text (G9#31): the biome and the district, without the biome twice when the district already names
 * it ("Downtown Turfton", not "Turfton · Downtown Turfton").
 */
export function regionCardText(biome: string, district: string | null | undefined): string {
  if (!district) return biome;
  return district.toLowerCase().includes(biome.toLowerCase()) ? district : `${biome} · ${district}`;
}

/** E23: the one-line EVADE label under the hats. */
export function evadeLabel(s: WatchSearch): string {
  if (s.dispatchIn > 0) return `Units en route ${Math.ceil(s.dispatchIn)}s`;
  if (s.seen) return 'SEEN \u2014 break line of sight';
  if (!s.inside) return `Lying low ${Math.round(Math.max(0, Math.min(1, s.evade)) * 100)}%`;
  return 'Leave the circle';
}

/** The pulsing search circle, centre and radius in the context's current (CSS pixel) units. */
function drawSearchCircle(g: CanvasRenderingContext2D, cx: number, cy: number, r: number, s: WatchSearch, t: number, lw: number) {
  g.save();
  g.beginPath();
  g.arc(cx, cy, r, 0, Math.PI * 2);
  g.fillStyle = s.level >= 4 ? 'rgba(212,175,55,0.18)' : 'rgba(47,85,212,0.16)';
  g.fill();
  g.setLineDash([5 * lw, 4 * lw]);
  g.lineWidth = 1.5 * lw;
  g.globalAlpha = 0.55 + 0.35 * Math.sin(t * 4);
  g.strokeStyle = s.seen ? '#ff5a4d' : s.level >= 4 ? '#d4af37' : '#5b7bff';
  g.stroke();
  g.restore();
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string): HTMLElementTagNameMap[K] {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
}

/** Text where `{{Name}}` is drawn as a gold name. The only markup a quest line or a toast uses. */
function richNodes(text: string): Node[] {
  return text.split(/\{\{(.+?)\}\}/).map((part, i) => (i % 2 === 1 ? el('span', 'gta-name', part) : document.createTextNode(part)));
}

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

function dryColor(v: number): string {
  const t = clamp01(v);
  const c = (i: number) => Math.round(DRY_DARK[i] + (DRY_LIGHT[i] - DRY_DARK[i]) * t);
  return `rgb(${c(0)},${c(1)},${c(2)})`;
}

/** Hillshade sample spacing, world units. */
const SHADE_CELL = 4;

/**
 * Shade the terrain on the map canvas `g` (W x W pixels, mirrored like buildBackground). Light comes from the north-west
 * and above. Darker than flat ground is black, lighter is white; level ground stays fully transparent.
 */
let shadeCache: { half: number; img: HTMLCanvasElement } | null = null;
function hillshadeImage(H: number, W: number): HTMLCanvasElement | null {
  if (shadeCache && shadeCache.half === H) return shadeCache.img;
  const n = Math.ceil(W / SHADE_CELL);
  const off = document.createElement('canvas');
  off.width = n;
  off.height = n;
  const og = off.getContext('2d');
  if (!og) return null;
  const img = og.createImageData(n, n);
  const d = img.data;
  const len = Math.hypot(-0.5, 0.75, -0.5);
  const Lx = -0.5 / len;
  const Ly = 0.75 / len;
  const Lz = -0.5 / len;
  const shade0 = Ly; // flat ground: normal (0, 1, 0)
  const nrm = { x: 0, y: 1, z: 0 };
  for (let py = 0; py < n; py++) {
    for (let px = 0; px < n; px++) {
      const x = H - (px + 0.5) * SHADE_CELL;
      const z = H - (py + 0.5) * SHADE_CELL;
      normalAt(x, z, nrm);
      const shade = nrm.x * Lx + nrm.y * Ly + nrm.z * Lz;
      const i = (py * n + px) * 4;
      if (shade < shade0) {
        d[i] = 0;
        d[i + 1] = 0;
        d[i + 2] = 0;
        d[i + 3] = clamp01((shade0 - shade) * 1.6) * 0.45 * 255;
      } else {
        d[i] = 255;
        d[i + 1] = 255;
        d[i + 2] = 255;
        d[i + 3] = clamp01((shade - shade0) * 1.2) * 0.3 * 255;
      }
    }
  }
  og.putImageData(img, 0, 0);
  shadeCache = { half: H, img: off };
  return off;
}

/** The part of the hillshade inside the mirrored world rectangle `r` (world units), drawn in the current world-unit transform. */
function drawHillshade(g: CanvasRenderingContext2D, H: number, W: number, r: MapRect): void {
  const img = hillshadeImage(H, W);
  if (!img) return;
  const per = img.width / W; // picture px per world unit
  const x0 = Math.max(0, Math.floor(r.u0 * per));
  const y0 = Math.max(0, Math.floor(r.v0 * per));
  const x1 = Math.min(img.width, Math.ceil(r.u1 * per));
  const y1 = Math.min(img.height, Math.ceil(r.v1 * per));
  if (x1 <= x0 || y1 <= y0) return;
  g.imageSmoothingEnabled = true;
  g.drawImage(img, x0, y0, x1 - x0, y1 - y0, x0 / per, y0 / per, (x1 - x0) / per, (y1 - y0) / per);
}

/** Map colour per painted ground kind. Thin kinds (trail dirt, shingle, bank mud) are left out: at a map cell they are noise. */
const PAINT_MAP: Partial<Record<PaintKind, number>> = {
  snow: groundMapColour('snow'), ice: groundMapColour('ice'), sand: groundMapColour('sand'), rock: groundMapColour('rock'),
  grass: groundMapColour('grass'), meadow: groundMapColour('meadow'), forest: groundMapColour('forest'),
  moss: groundMapColour('moss'), farm: groundMapColour('farm'),
};
/** Painted-ground picture cell, world units (a multiple of TERRAIN.step). */
const PAINT_CELL = 8;

/**
 * The painted ground as a picture (mirrored like buildBackground, transparent where unpainted or where the paint matches
 * the region's own ground), or null on flat terrain. Built once per world size: one paint-grid sample per PAINT_CELL.
 */
let paintedCache: { half: number; img: HTMLCanvasElement | null } | null = null;
function paintedGroundImage(H: number): HTMLCanvasElement | null {
  if (paintedCache && paintedCache.half === H) return paintedCache.img;
  paintedCache = { half: H, img: null };
  const bytes = paintGridBytes();
  if (!bytes || typeof document === 'undefined') return null;
  const C = GRID_N - 1;
  const n = Math.ceil((2 * H) / PAINT_CELL);
  const off = document.createElement('canvas');
  off.width = n;
  off.height = n;
  const og = off.getContext('2d');
  if (!og) return null;
  const img = og.createImageData(n, n);
  const d = img.data;
  let any = false;
  for (let pv = 0; pv < n; pv++) {
    const z = H - (pv + 0.5) * PAINT_CELL;
    const j = Math.floor((z + WORLD_HALF) / TERRAIN.step);
    if (j < 0 || j >= C) continue;
    for (let pu = 0; pu < n; pu++) {
      const x = H - (pu + 0.5) * PAINT_CELL;
      const i = Math.floor((x + WORLD_HALF) / TERRAIN.step);
      if (i < 0 || i >= C) continue;
      const v = bytes[j * C + i];
      if (v === 0) continue;
      const kind = PAINT_KINDS[v - 1];
      const color = PAINT_MAP[kind];
      if (color === undefined) continue;
      if (GROUND_KIND[REGIONS[regionAt(x, z)].data.region] === kind) continue;
      const o = (pv * n + pu) * 4;
      d[o] = (color >> 16) & 255;
      d[o + 1] = (color >> 8) & 255;
      d[o + 2] = color & 255;
      d[o + 3] = 255;
      any = true;
    }
  }
  if (!any) return null;
  // Despeckle (G9 N1): a lone painted cell (fewer than 3 of its 8 neighbours the same colour) is noise at map scale.
  const keep = new Uint8Array(n * n);
  for (let pv = 0; pv < n; pv++) {
    for (let pu = 0; pu < n; pu++) {
      const o = (pv * n + pu) * 4;
      if (d[o + 3] === 0) continue;
      let same = 0;
      for (let dv = -1; dv <= 1; dv++) {
        for (let du = -1; du <= 1; du++) {
          if ((du === 0 && dv === 0) || pu + du < 0 || pu + du >= n || pv + dv < 0 || pv + dv >= n) continue;
          const q = ((pv + dv) * n + pu + du) * 4;
          if (d[q + 3] !== 0 && d[q] === d[o] && d[q + 1] === d[o + 1] && d[q + 2] === d[o + 2]) same++;
        }
      }
      if (same >= 3) keep[pv * n + pu] = 1;
    }
  }
  for (let p = 0; p < n * n; p++) if (!keep[p]) d[p * 4 + 3] = 0;
  og.putImageData(img, 0, 0);
  paintedCache.img = off;
  return off;
}

/** Region edges on the big map wander this far (world units) either way, in steps of WOBBLE_STEP, feathered over REGION_FEATHER. */
const WOBBLE_AMP = 26;
const WOBBLE_STEP = 22;
const REGION_FEATHER = 18;
const wobbleCache = new Map<readonly (readonly [number, number])[], [number, number][]>();

/**
 * A region border with its straight edges turned into a wandering hand-drawn line (G9 N1). The offset is a smooth
 * function of the world point, not of the edge direction, so two regions sharing an edge get the same line and leave no
 * gap. Points near the world's rim stay put. Cached per border.
 */
export function wobblyBorder(border: readonly (readonly [number, number])[], half: number): [number, number][] {
  const hit = wobbleCache.get(border);
  if (hit) return hit;
  const off = (x: number, z: number): [number, number] => {
    const rim = Math.min(1, Math.max(0, (half - Math.max(Math.abs(x), Math.abs(z))) / 60));
    const a = WOBBLE_AMP * rim;
    return [
      a * (0.6 * Math.sin(x * 0.011 + z * 0.006 + 0.4) + 0.4 * Math.sin(x * 0.027 - z * 0.019 + 2.1)),
      a * (0.6 * Math.sin(z * 0.012 - x * 0.005 + 1.3) + 0.4 * Math.sin(z * 0.029 + x * 0.017 + 4.2)),
    ];
  };
  const out: [number, number][] = [];
  for (let i = 0; i < border.length; i++) {
    const [ax, az] = border[i];
    const [bx, bz] = border[(i + 1) % border.length];
    const n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / WOBBLE_STEP));
    for (let k = 0; k < n; k++) {
      const x = ax + ((bx - ax) * k) / n;
      const z = az + ((bz - az) * k) / n;
      const [dx, dz] = off(x, z);
      out.push([x + dx, z + dz]);
    }
  }
  wobbleCache.set(border, out);
  return out;
}

/** A rectangle in the picture's own (mirrored) world units: u = H - x across, v = H - z down. */
interface MapRect { u0: number; v0: number; u1: number; v1: number }

/** The static minimap picture of a world: at most MAP_BG_MAX_PX across, north (+z) up. */
function buildBackground(world: World): HTMLCanvasElement {
  const W = 2 * world.half;
  const k = Math.min(1, MAP_BG_MAX_PX / W);
  const c = document.createElement('canvas');
  c.width = Math.round(W * k);
  c.height = c.width;
  const g = c.getContext('2d');
  if (!g) return c;
  paintWorld(g, world, k, 0, 0, null);
  return c;
}

/**
 * Paint the map of `world` on `g` at `s` px per world unit, the picture's top-left corner at (-ox, -oy) px. `cull` limits the
 * work to a rectangle of the picture (a tile); null paints it all. The big map calls this per tile as it zooms, so
 * everything stays sharp; edges and outlines keep a pixel width instead of growing with the zoom.
 */
function paintWorld(g: CanvasRenderingContext2D, world: World, s: number, ox: number, oy: number, cull: MapRect | null): void {
  const H = world.half;
  const W = 2 * H;
  g.save();
  g.setTransform(s, 0, 0, s, -ox, -oy); // draw in world units
  // Thin lines: the full width when zoomed out, about 1.2 px per unit of width when zoomed in.
  const e = (w: number) => Math.min(w, (1.2 * w) / s);
  const pad = ROAD_WIDTH + 6;
  // Is a rectangle of the picture (u0..u1, v0..v1) near the culling window?
  const near = (u0: number, v0: number, u1: number, v1: number): boolean =>
    !cull || (u1 >= cull.u0 - pad && u0 <= cull.u1 + pad && v1 >= cull.v0 - pad && v0 <= cull.v1 + pad);
  if (cull) {
    g.beginPath();
    g.rect(cull.u0, cull.v0, cull.u1 - cull.u0, cull.v1 - cull.v0);
    g.clip();
  }
  // Mirrored in x so the picture agrees with the 3D view: facing north (+z), east (-x) is on the right.
  const X = (x: number) => H - x;
  const Y = (z: number) => H - z;
  // A world rectangle as a pixel rectangle [x, y, w, h] (the mirror flips it, so take the corners in order).
  const rect = (minX: number, maxX: number, minZ: number, maxZ: number): [number, number, number, number] => {
    const x0 = X(maxX);
    const z0 = Y(maxZ);
    return [x0, z0, X(minX) - x0, Y(minZ) - z0];
  };
  const poly = (pts: [number, number][], color: number, edge?: { color: number; width: number }) => {
    g.beginPath();
    pts.forEach(([x, z], i) => (i === 0 ? g.moveTo(X(x), Y(z)) : g.lineTo(X(x), Y(z))));
    g.closePath();
    g.fillStyle = hexColor(color);
    g.fill();
    if (edge) {
      g.strokeStyle = hexColor(edge.color);
      g.lineWidth = edge.width;
      g.stroke();
    }
  };

  g.fillStyle = hexColor(REGION_MAP.city);
  g.fillRect(0, 0, W, W);
  // Regions from their border polygons (data.border in the region documents), drawn as a hand-drawn chart (G9 N1): the
  // straight sector edges wander (wobblyBorder: the same wobble on both sides of a shared edge, so no gaps), and a
  // feathered pass on top softens where two regions meet. The hard pass stays under it so the world's rim stays crisp.
  for (const id of REGION_IDS) {
    if (id === 'turfton') continue;
    poly(wobblyBorder(REGIONS[id].border, H), REGION_MAP[REGIONS[id].data.region]);
  }
  g.save();
  // The blur is in canvas px: about REGION_FEATHER world units at this zoom.
  g.filter = `blur(${Math.max(1.5, Math.min(14, REGION_FEATHER * s)).toFixed(1)}px)`;
  g.globalAlpha = 0.8;
  for (const id of REGION_IDS) {
    if (id === 'turfton') continue;
    poly(wobblyBorder(REGIONS[id].border, H), REGION_MAP[REGIONS[id].data.region]);
  }
  g.restore();
  // Turfton on top.
  g.fillStyle = hexColor(REGION_MAP.city);
  g.fillRect(...rect(-CITY_HALF, CITY_HALF, -CITY_HALF, CITY_HALF));

  // Painted ground (G4#5, G3#25): where the terrain paint lays a ground other than the region's own (the snow on Snowcap
  // Rise and Snowdrop Slope, Pail Pond's ice, the lawn north of the Saltbucket sand), the map follows the paint.
  const painted = paintedGroundImage(H);
  if (painted) {
    // Blurred about one paint cell so it reads as washed colour, not speckle (G9 N1).
    g.save();
    g.filter = `blur(${Math.max(1, Math.min(6, PAINT_CELL * s * 0.7)).toFixed(1)}px)`;
    g.imageSmoothingEnabled = true;
    g.drawImage(painted, 0, 0, W, W);
    g.restore();
  }
  // Hills: a hillshade over the ground colours (flat terrain draws nothing, so the map is unchanged).
  if (!terrainFlat()) drawHillshade(g, H, W, cull ?? { u0: 0, v0: 0, u1: W, v1: W });

  // Still water under the roads: the reserved still-water bodies filled, the river course stroked. The roads drawn
  // after them sit on top, which shows the bridge points.
  g.fillStyle = hexColor(MAP.water);
  for (const w of waterBodies()) {
    const [rx, ry, rw, rh] = rect(w.minX, w.maxX, w.minZ, w.maxZ);
    // A body with its own shore exponent other than 4 (the round High Tarn) is drawn as an ellipse, not a block.
    const own = BODIES.find((b) => b.id === w.id);
    if (own && own.p !== 4) {
      g.beginPath();
      g.ellipse(rx + rw / 2, ry + rh / 2, Math.abs(rw) / 2, Math.abs(rh) / 2, 0, 0, Math.PI * 2);
      g.fill();
    } else g.fillRect(rx, ry, rw, rh);
  }
  g.strokeStyle = hexColor(MAP.water);
  g.lineCap = 'round';
  g.lineJoin = 'round';
  for (const p of waterPaths()) {
    g.beginPath();
    p.points.forEach(([x, z], i) => (i === 0 ? g.moveTo(X(x), Y(z)) : g.lineTo(X(x), Y(z))));
    g.lineWidth = p.width;
    g.stroke();
  }

  // Roads: every link once (from the lower id to the higher one). A light edge under each dark road keeps it visible on
  // every ground colour.
  const byId = new Map<number, RoadNode>();
  for (const n of world.roads.nodes) byId.set(n.id, n);
  const roadPath = () => {
    g.beginPath();
    for (const n of world.roads.nodes) {
      for (const id of n.links) {
        if (id <= n.id) continue;
        const m = byId.get(id);
        if (!m) continue;
        if (cull && !near(Math.min(X(n.x), X(m.x)), Math.min(Y(n.z), Y(m.z)), Math.max(X(n.x), X(m.x)), Math.max(Y(n.z), Y(m.z)))) continue;
        g.moveTo(X(n.x), Y(n.z));
        g.lineTo(X(m.x), Y(m.z));
      }
    }
  };
  g.lineCap = 'round';
  roadPath();
  g.strokeStyle = hexColor(MAP.roadEdge);
  g.lineWidth = ROAD_WIDTH + e(2.5);
  g.stroke();
  roadPath();
  g.strokeStyle = hexColor(MAP.road);
  g.lineWidth = ROAD_WIDTH;
  g.stroke();

  // The Lost & Found Speedway: the closed circuit with a white kerb edge and its pit lane.
  const trackPath = () => {
    g.beginPath();
    trackSamples().forEach((p, i) => (i === 0 ? g.moveTo(X(p.x), Y(p.z)) : i % 3 === 0 ? g.lineTo(X(p.x), Y(p.z)) : undefined));
    g.closePath();
  };
  g.lineJoin = 'round';
  trackPath();
  g.strokeStyle = '#f4f4f4';
  g.lineWidth = TRACK.width + e(3);
  g.stroke();
  trackPath();
  g.strokeStyle = hexColor(MAP.road);
  g.lineWidth = TRACK.width;
  g.stroke();
  g.beginPath();
  PIT_LANE.forEach(([x, z], i) => (i === 0 ? g.moveTo(X(x), Y(z)) : g.lineTo(X(x), Y(z))));
  g.lineWidth = 5;
  g.stroke();
  // The dirt tracks (E14), at their own width; the open ones are an open line.
  for (const t of ALL_TRACKS) {
    if (t.id === 'lost-and-found' || t.def.relief === 'none') continue;
    g.beginPath();
    t.samples().forEach((p, i) => (i === 0 ? g.moveTo(X(p.x), Y(p.z)) : i % 3 === 0 ? g.lineTo(X(p.x), Y(p.z)) : undefined));
    if (t.closed) g.closePath();
    g.strokeStyle = '#5b4630';
    g.lineWidth = t.def.width + e(3);
    g.stroke();
    g.strokeStyle = '#9a7a52';
    g.lineWidth = t.def.width;
    g.stroke();
  }
  // E33: the mountain routes that are not roads (the roads are in the road graph). A route is culled like a road: its
  // bounds, mirrored like the map, must touch the culling window.
  const routeBox = (t: Track): boolean => {
    const b = t.bounds();
    const x0 = X(b.maxX);
    const z0 = Y(b.maxZ);
    return near(Math.min(x0, X(b.minX)), Math.min(z0, Y(b.minZ)), Math.max(x0, X(b.minX)), Math.max(z0, Y(b.minZ)));
  };
  const routeLine = (t: Track, closed: boolean) => {
    g.beginPath();
    t.samples().forEach((p, i) => (i === 0 ? g.moveTo(X(p.x), Y(p.z)) : i % 3 === 0 ? g.lineTo(X(p.x), Y(p.z)) : undefined));
    if (closed) g.closePath();
  };
  for (const id of routesOfKind('track')) {
    const t = ROUTES[id];
    if (!routeBox(t)) continue;
    g.lineCap = 'round';
    routeLine(t, false);
    g.strokeStyle = '#5b4630';
    g.lineWidth = t.def.width + e(2);
    g.stroke();
    routeLine(t, false);
    g.strokeStyle = '#b8a27a';
    g.lineWidth = t.def.width;
    g.stroke();
  }
  for (const id of routesOfKind('trail')) {
    const t = ROUTES[id];
    if (!routeBox(t)) continue;
    routeLine(t, false);
    g.setLineDash([e(6), e(4)]);
    g.strokeStyle = '#7a5a3a';
    g.lineWidth = Math.max(e(2.2), 2.2);
    g.stroke();
    g.setLineDash([]);
  }

  // The skyways (highways/map.ts): drawn over the roads they cross. They work in pixels, so give them the pixel mapping.
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  drawSkywaysOnMap(g, (x) => X(x) * s - ox, (z) => Y(z) * s - oy);
  g.restore();

  // Fort Sandpit: sand inside a walled outline.
  const b = world.base;
  g.fillStyle = hexColor(MAP.sand);
  g.fillRect(...rect(b.minX, b.maxX, b.minZ, b.maxZ));
  g.strokeStyle = hexColor(MAP.wall);
  g.lineWidth = e(2);
  g.strokeRect(...rect(b.minX, b.maxX, b.minZ, b.maxZ));

  // Runways (desert strip and Rootwell Field): forward = (sin yaw, cos yaw), width across it.
  for (const a of [world.airfield, ROOTWELL_AIRFIELD]) {
    const fx = Math.sin(a.yaw);
    const fz = Math.cos(a.yaw);
    const sx = Math.cos(a.yaw);
    const sz = -Math.sin(a.yaw);
    const hl = a.length / 2;
    const hw = a.width / 2;
    poly(
      [
        [a.x + fx * hl + sx * hw, a.z + fz * hl + sz * hw],
        [a.x + fx * hl - sx * hw, a.z + fz * hl - sz * hw],
        [a.x - fx * hl - sx * hw, a.z - fz * hl - sz * hw],
        [a.x - fx * hl + sx * hw, a.z - fz * hl + sz * hw],
      ],
      MAP.runway,
      { color: MAP.runwayEdge, width: 1.5 },
    );
  }

  // Buildings and walls: a light fill with a dark edge, so they stand out from the ground around them.
  g.fillStyle = hexColor(MAP.building);
  g.strokeStyle = OUTLINE;
  g.lineWidth = e(1);
  for (const bx of world.boxes) {
    if (bx.h < 2) continue;
    const r = rect(bx.minX, bx.maxX, bx.minZ, bx.maxZ);
    if (cull && !near(r[0], r[1], r[0] + r[2], r[1] + r[3])) continue;
    g.fillRect(...r);
    g.strokeRect(...r);
  }
  g.restore();
}

export function createHud(ui: HTMLElement): Hud {
  const root = el('div');
  root.id = 'gta-hud';
  const style = el('style');
  style.textContent = CSS;
  root.append(style);

  // Top-left: acorns, then only what matters now (D38): Kiln-Debt after it changes, Cracked under the watch, stunts after
  // one lands, the flight readout, a buff, the clock on its own line and the objective.
  const tl = el('div', 'gta-tl');
  // The status, under the minimap's button row (G9#16): Clay's face and bar, then (under the watch only) the Hat Watch's
  // face, its hat pips and how to lose it. Read-outs, not buttons: no round chrome.
  const statusEl = el('div', 'gta-status');
  const lifeRow = el('div', 'gta-srow');
  const lifeEl = el('span', 'gta-meter');
  lifeEl.setAttribute('aria-label', 'Clay');
  const clayBar = el('div', 'gta-clay');
  const clayFill = el('div', 'gta-clay-fill');
  clayBar.append(clayFill);
  lifeRow.append(clayBar, lifeEl);
  const wantedRow = el('div', 'gta-srow gta-wanted');
  const wantedEl = el('span', 'gta-meter');
  wantedEl.setAttribute('aria-label', 'Hat Watch');
  const pipsEl = el('div', 'gta-pips');
  wantedRow.append(pipsEl, wantedEl);
  // E23: how to lose the Hat Watch, under the pips.
  const evadeEl = el('div', 'gta-evade');
  const evadeBar = el('div', 'gta-evade-bar');
  const evadeFill = el('div', 'gta-evade-fill');
  const evadeLabelEl = el('div', 'gta-evade-label');
  evadeBar.append(evadeFill);
  evadeEl.append(evadeLabelEl, evadeBar);
  statusEl.append(lifeRow, wantedRow, evadeEl);
  // Under the status: the gun with its ammo over it, then the gun's name (and RELOADING, when it applies).
  const gunBlock = el('div', 'gta-gunblock');
  const gunName = el('span', 'gta-gunname');
  const gunBox = el('span', 'gta-gunbox');
  const gunIcon = el('span', 'gta-gunicon');
  const ammoEl = el('span', 'gta-ammo', '0 / 0');
  gunBox.append(gunIcon, ammoEl);
  const reloadEl = el('span', 'gta-reload', 'RELOADING');
  gunBlock.append(gunBox, gunName, reloadEl);
  const hoaEl = el('div', 'gta-hoa', 'HOA ENFORCEMENT');
  const flightEl = el('div', 'gta-flight');
  const altEl = el('div');
  const spdEl = el('div');
  const chuteEl = el('div', 'gta-chute', 'PARACHUTE');
  flightEl.append(altEl, spdEl, chuteEl);
  flightEl.style.display = 'none';
  chuteEl.style.display = 'none';
  const acornsEl = el('div', 'gta-acorns');
  acornsEl.style.display = 'none';
  const debtEl = el('div', 'gta-debt');
  debtEl.style.display = 'none';
  const crackedEl = el('div', 'gta-cracked', 'Cracked: 0');
  crackedEl.style.display = 'none';
  const stuntsEl = el('div', 'gta-stunts');
  stuntsEl.style.display = 'none';
  const timeEl = el('div', 'gta-time');
  const buffEl = el('div', 'gta-buff');
  buffEl.style.display = 'none';
  const questEl = el('div', 'gta-quest');
  tl.append(hoaEl, flightEl, acornsEl, debtEl, crackedEl, stuntsEl, buffEl, timeEl, questEl);
  // The help line is the first eight foot controls, each with its device's glyph (touch: the touch words).
  const help = el('div', 'gta-help');
  const helpSet = currentGlyphSet();
  if (helpSet === 'touch') {
    help.textContent = HELP_TOUCH;
  } else {
    help.innerHTML = controlsFor(helpSet, 'foot')
      .slice(0, 8)
      .map((r) => `${r.html} ${esc(r.label)}`)
      .join(' · ');
  }
  tl.append(help);
  setTimeout(() => help.remove(), 8000);

  // Top-right: minimap.
  const tr = el('div', 'gta-tr');
  const mapCanvas = el('canvas', 'gta-map');
  tr.append(mapCanvas);
  const mapCtx = mapCanvas.getContext('2d');

  const toasts = el('div', 'gta-toasts');
  const cross = el('div', 'gta-cross');
  cross.innerHTML = CROSS_SVG;
  const biomeEl = el('div', 'gta-biome');
  const bannerBox = el('div', 'gta-banner');
  const calloutBox = el('div', 'gta-callout');
  const flashEl = el('div', 'gta-flash');

  // Bottom-centre: vehicle name, boost bar and prompt.
  const bottom = el('div', 'gta-bottom');
  const vehicleEl = el('div', 'gta-pill gta-fade');
  const boostWrap = el('div', 'gta-boost-wrap');
  const boostFill = el('div', 'gta-boost-fill');
  boostWrap.append(boostFill);
  // The prompt is a glyph (the interact key on this device; empty on touch) then the text.
  const promptEl = el('div', 'gta-pill');
  const promptGlyph = el('span');
  const promptText = el('span');
  promptEl.append(promptGlyph, promptText);
  const paintPromptGlyph = () => {
    const g = glyphHtml('interact');
    promptGlyph.innerHTML = g ? `${g} ` : '';
  };
  paintPromptGlyph();
  // Shown the first time the player enters a vehicle or aircraft (keyboard / pad only), then hidden after a few seconds.
  const vhintEl = el('div', 'gta-pill gta-vhint');
  vhintEl.style.display = 'none';
  vehicleEl.style.display = 'none';
  promptEl.style.display = 'none';
  bottom.append(vehicleEl, boostWrap, promptEl, vhintEl);

  const online = el('div', 'gta-online');
  online.style.display = 'none';

  // Big map: click or tap the minimap, or press the map key (M), to see the whole world. Drag pans, wheel / pinch /
  // double-tap zooms; the X button, M or Esc closes it.
  const big = el('div', 'gta-big');
  const bigStage = el('div', 'gta-bigstage col');
  const bigCol = el('div', 'gta-bigcol');
  const bigMapBox = el('div', 'gta-bigmap');
  const bigCanvas = el('canvas');
  const bigBar = el('div', 'gta-bigbar');
  const bigHint = el('div', 'gta-bighint');
  const paintBigHint = () => {
    bigHint.textContent = `Drag to move, pinch or wheel to zoom, ${glyphText('map')} or ${glyphText('close')} to close`;
  };
  paintBigHint();
  // The glyphs change when the player switches device (keyboard, pad, touch).
  onInputSourceChange(() => {
    paintPromptGlyph();
    paintBigHint();
  });
  // The legend is a toggle: on by default only when both sides of the screen are 700 px or more, off on phones.
  let legendOn = Math.min(window.innerWidth, window.innerHeight) >= 700;
  const legendBtn = el('button', 'gta-legendbtn', 'Legend');
  legendBtn.type = 'button';
  legendBtn.setAttribute('aria-pressed', String(legendOn));
  const legendPanel = el('div', 'gta-legendpanel');
  const bigBtn = (cls: string, label: string, text: string, run: () => void): HTMLButtonElement => {
    const b = el('button', `gta-bmbtn ${cls}`, text);
    b.type = 'button';
    b.setAttribute('aria-label', label);
    b.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      e.preventDefault();
      run();
    });
    return b;
  };
  // The buttons are wired after the view code below; each one calls through these.
  const bigActs = { zoomIn: () => {}, zoomOut: () => {}, home: () => {}, close: () => {}, legend: () => {} };
  legendBtn.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    e.preventDefault();
    bigActs.legend();
  });
  bigMapBox.append(
    bigCanvas,
    bigBtn('gta-bmclose', 'Close map', '✕', () => bigActs.close()),
    bigBtn('gta-bmhome', 'Centre on me', '◎', () => bigActs.home()),
    bigBtn('gta-bmout', 'Zoom out', '−', () => bigActs.zoomOut()),
    bigBtn('gta-bmin', 'Zoom in', '+', () => bigActs.zoomIn()),
  );
  const b3dBtn = el('button', 'gta-b3d', '3D');
  b3dBtn.type = 'button';
  b3dBtn.setAttribute('aria-label', '3D buildings');
  const paint3d = () => b3dBtn.setAttribute('aria-pressed', String(getMapBuildings() === 'raised'));
  paint3d();
  window.addEventListener('gta:map-buildings', paint3d);
  b3dBtn.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    e.preventDefault();
    setMapBuildings(getMapBuildings() === 'raised' ? 'flat' : 'raised');
  });
  bigBar.append(legendBtn, b3dBtn, bigHint);
  const searchRow = el('div', 'gta-bmsearch');
  const searchInput = el('input');
  searchInput.type = 'search';
  searchInput.setAttribute('enterkeyhint', 'search');
  searchInput.autocomplete = 'off';
  searchInput.placeholder = 'Search the map';
  searchInput.setAttribute('aria-label', 'Search the map');
  const searchRes = el('div', 'gta-bmres');
  searchRow.append(searchInput, searchRes);
  bigCol.append(searchRow, bigMapBox, bigBar);
  bigStage.append(bigCol, legendPanel);
  big.append(bigStage);

  const rcol = el('div', 'gta-rcol');
  rcol.append(statusEl, gunBlock, online);
  root.append(tl, tr, rcol, toasts, cross, biomeEl, bannerBox, calloutBox, flashEl, bottom, big);
  ui.append(root);

  // ---- Minimap -------------------------------------------------------------------------------------------------
  // Objective pins turn and bob; players who ask for less motion get them still.
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clock = () => (reduceMotion ? 0 : performance.now() / 1000);
  let size = 0;
  let mapDpr = 1;
  let bgCanvas: HTMLCanvasElement | null = null;
  let bgHalf = 0; // the world half the background picture covers
  // The minimap is redrawn every 2nd frame (about 30 Hz): it was 2 % of a phone's frame.
  let mapFrame = 0;
  let mapHidden = false;

  function sizeMap(px: number) {
    size = px;
    // The right-hand column hangs off the minimap's size (see the CSS). The settings gear reads the same variable.
    document.documentElement.style.setProperty('--gta-map', `${px}px`);
    mapDpr = window.devicePixelRatio || 1;
    mapCanvas.style.width = `${px}px`;
    mapCanvas.style.height = `${px}px`;
    mapCanvas.width = Math.round(px * mapDpr);
    mapCanvas.height = Math.round(px * mapDpr);
  }

  function drawMap(s: HudState) {
    if (!mapCtx) return;
    // Inside a room the surface map means nothing (D58, G6#30): the minimap steps away until you are back outside.
    const indoors = currentInterior() !== null;
    if (indoors !== mapHidden) {
      mapHidden = indoors;
      tr.style.display = indoors ? 'none' : '';
    }
    if (indoors) return;
    const want = minimapPx();
    if (want !== size) sizeMap(want);
    const g = mapCtx;
    const dev = mapCanvas.width;
    const px0 = s.player.x;
    const pz0 = s.player.z;
    const t = clock();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, dev, dev);
    if (bgCanvas) {
      const H = bgHalf;
      const picPx = bgCanvas.width / (2 * H); // picture px per world unit
      const k = dev / MAP_VIEW; // device pixels per world unit
      // Window in world units: left edge, top edge. The picture is mirrored in x, so the window starts at the
      // player's mirrored column.
      const bx0 = H - px0 - MAP_RANGE;
      const by0 = H - pz0 - MAP_RANGE;
      g.fillStyle = MAP_BLANK;
      g.fillRect(0, 0, dev, dev);
      const cx0 = Math.max(bx0, 0);
      const cy0 = Math.max(by0, 0);
      const cx1 = Math.min(bx0 + MAP_VIEW, 2 * H);
      const cy1 = Math.min(by0 + MAP_VIEW, 2 * H);
      if (cx1 > cx0 && cy1 > cy0) {
        g.drawImage(
          bgCanvas, cx0 * picPx, cy0 * picPx, (cx1 - cx0) * picPx, (cy1 - cy0) * picPx,
          (cx0 - bx0) * k, (cy0 - by0) * k, (cx1 - cx0) * k, (cy1 - cy0) * k,
        );
      }
      // Blips in range, in CSS pixels. Screen x is mirrored like the picture: east (-x) is on the right.
      g.setTransform(mapDpr, 0, 0, mapDpr, 0, 0);
      const ks = size / MAP_VIEW;
      const half = size / 2;
      if (s.search) {
        g.save();
        g.beginPath();
        g.rect(0, 0, size, size);
        g.clip();
        drawSearchCircle(g, half - (s.search.x - px0) * ks, half - (s.search.z - pz0) * ks, s.search.r * ks, s.search, t, 1);
        g.restore();
      }
      if (s.route && s.route.points.length >= 2) {
        drawRoute(g, s.route.points, (x, z) => [half - (x - px0) * ks, half - (z - pz0) * ks], s.route.color, t, true);
      }
      // Places first, so quest objectives draw on top of them (G9#15): the services and the few nearest other places,
      // farthest first so the nearest sit on top, fading toward the edge.
      const shown = minimapPlaces(s.blips, px0, pz0, MAP_RANGE);
      for (let i = shown.length - 1; i >= 0; i--) {
        const { b, d } = shown[i];
        g.globalAlpha = 0.35 + 0.65 * clamp01((MAP_RANGE - d) / 40);
        drawPlaceIcon(g, half - (b.x - px0) * ks, half - (b.z - pz0) * ks, size < 110 ? 6 : 7, b.kind as PlaceKind);
      }
      g.globalAlpha = 1;
      for (const b of s.blips) {
        if (!isPlace(b)) continue;
        const dx = b.x - px0;
        const dz = b.z - pz0;
        if (Math.abs(dx) < MAP_RANGE && Math.abs(dz) < MAP_RANGE) {
          continue;
        } else if (RIM_PLACES.has(b.kind)) {
          // A service off the map sits on the rim, dimmed, so you can still see which way it is.
          const k3 = Math.max(Math.abs(dx), Math.abs(dz)) / (MAP_RANGE - 8);
          g.globalAlpha = 0.75;
          drawPlaceIcon(g, half - (dx / k3) * ks, half - (dz / k3) * ks, 4.5, b.kind);
          g.globalAlpha = 1;
        }
      }
      const fullPins = capMinimapPins(s.blips.filter((b) => !isPlace(b)), px0, pz0);
      for (const b of s.blips) {
        if (isPlace(b)) continue;
        const dx = b.x - px0;
        const dz = b.z - pz0;
        if (b.quest) {
          // Objectives always show. One off the map sits on its edge as an arrow pointing the way to it.
          const lim = MAP_RANGE - 14;
          const k2 = Math.max(1, Math.abs(dx) / lim, Math.abs(dz) / lim);
          const qx = half - (dx / k2) * ks;
          const qy = half - (dz / k2) * ks;
          if (k2 > 1) drawEdgePointer(g, qx, qy, half, half, t, kindColor(b));
          else drawMarker(g, qx, qy, size < 110 ? 5 : 6, t, b);
          continue;
        }
        // Another player past the map's edge sits on the rim, dimmed, so you can still see which way they are.
        let ex = dx;
        let ez = dz;
        let far = false;
        if (Math.abs(dx) > MAP_RANGE || Math.abs(dz) > MAP_RANGE) {
          if (!b.player) continue;
          const k3 = Math.max(Math.abs(dx), Math.abs(dz)) / (MAP_RANGE - 6);
          ex = dx / k3;
          ez = dz / k3;
          far = true;
        }
        // Beyond the nearest few, living pins sit back (a calm downtown).
        g.globalAlpha = far ? 0.6 : b.player || fullPins.has(b) ? 1 : 0.35;
        g.beginPath();
        g.arc(half - ex * ks, half - ez * ks, far ? 1.5 : 1.8, 0, Math.PI * 2);
        g.fillStyle = b.color;
        g.fill();
        g.strokeStyle = OUTLINE;
        g.lineWidth = 0.8;
        g.stroke();
        g.globalAlpha = 1;
      }
    }
    // Player: white arrow at the centre along yaw. Forward in world (sin, cos) is (sin, -cos) on the map.
    g.setTransform(mapDpr, 0, 0, mapDpr, 0, 0);
    const cx = size / 2;
    const cy = size / 2;
    const fx = -Math.sin(s.player.yaw);
    const fy = -Math.cos(s.player.yaw);
    const perpX = -fy;
    const perpY = fx;
    g.beginPath();
    g.moveTo(cx + fx * 7, cy + fy * 7);
    g.lineTo(cx - fx * 3 + perpX * 4, cy - fy * 3 + perpY * 4);
    g.lineTo(cx - fx * 3 - perpX * 4, cy - fy * 3 - perpY * 4);
    g.closePath();
    g.fillStyle = '#fff';
    g.fill();
    g.strokeStyle = 'rgba(0,0,0,.6)';
    g.lineWidth = 1;
    g.stroke();
  }

  sizeMap(minimapPx());

  // ---- Big map ---------------------------------------------------------------------------------------------------
  let bigOpen = false;
  // The map's viewport, CSS px: a square on a desktop, the whole safe area on a phone (G9#13, `bigFull`).
  let bigW = 0;
  let bigH = 0;
  let bigFull = false;
  let bigLast: HudState | null = null;
  let hiddenKinds: ReadonlySet<string> = new Set(); // legend keys the player turned off (in memory only)
  let flash: { x: number; z: number; until: number } | null = null;
  let view: MapView = { cx: 0, cz: 0, scale: 0.1 };
  let bgWorld: World | null = null;
  const BIG_ZOOM_MAX = 12; // times the fitted scale
  /** Zoom (times the fitted view) from which the big map names the ordinary places and landmarks (G9#2). */
  const BIG_NAMES_ZOOM = 1.6;
  const bigVp = (): MapViewport => {
    const minScale = fitScale(bigW, bigH, bgHalf);
    return { w: bigW, h: bigH, half: bgHalf, minScale, maxScale: Math.max(minScale * BIG_ZOOM_MAX, 1.5) };
  };

  // Tiles: the map is re-drawn per zoom level into 512 px tiles (a small LRU), so it stays sharp at every zoom. Up to the
  // whole-world picture's own detail the picture itself is drawn.
  const TILE_PX = 512;
  const TILE_MAX = 64;
  const TILE_S0 = 0.125; // level 0: px per world unit; each level doubles it
  const tiles = new Map<string, HTMLCanvasElement>();
  function tileFor(level: number, i: number, j: number, make: boolean): HTMLCanvasElement | null {
    const key = `${level}/${i}/${j}`;
    const have = tiles.get(key);
    if (have) {
      tiles.delete(key); // most recently used goes last
      tiles.set(key, have);
      return have;
    }
    if (!make || !bgWorld) return null;
    let c: HTMLCanvasElement | undefined;
    if (tiles.size >= TILE_MAX) {
      const oldest = tiles.keys().next().value as string;
      c = tiles.get(oldest);
      tiles.delete(oldest);
    }
    if (!c) {
      c = document.createElement('canvas');
      c.width = TILE_PX;
      c.height = TILE_PX;
    }
    const g = c.getContext('2d');
    if (!g) return null;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, TILE_PX, TILE_PX);
    const s = TILE_S0 * 2 ** level;
    const T = TILE_PX / s;
    paintWorld(g, bgWorld, s, i * TILE_PX, j * TILE_PX, { u0: i * T, v0: j * T, u1: (i + 1) * T, v1: (j + 1) * T });
    tiles.set(key, c);
    return c;
  }

  /** Lay the big map out for the window: the map's viewport, and where the legend goes (beside it, below it, or over it). */
  type LegendSpot = 'side' | 'below' | 'over';
  let legendSpot: LegendSpot = 'over';
  let layoutKey = '';
  let legendRoomSide = 0;
  // A phone (a coarse pointer, or a short side under 600 px) gets the whole safe area as the map (G9#13).
  const coarse = matchMedia('(pointer: coarse)');
  function layoutBig(): void {
    const iw = window.innerWidth;
    const ih = window.innerHeight;
    const dpr = window.devicePixelRatio || 1;
    const key = `${iw}x${ih}@${dpr}`;
    if (key === layoutKey && bigW > 0) return;
    layoutKey = key;
    const landscape = iw >= ih;
    const full = coarse.matches || Math.min(iw, ih) < 600;
    let w: number;
    let h: number;
    if (full) {
      // The overlay's padding is the safe area (at least 6 px); the map takes the rest, a rectangle.
      const cs = getComputedStyle(big);
      const padX = (parseFloat(cs.paddingLeft) || 6) + (parseFloat(cs.paddingRight) || 6);
      const padY = (parseFloat(cs.paddingTop) || 6) + (parseFloat(cs.paddingBottom) || 6);
      w = Math.max(160, Math.floor(iw - padX - 4));
      h = Math.max(160, Math.floor(ih - padY - 4 - 52)); // minus the search row
    } else {
      w = h = Math.max(160, Math.floor(Math.min(iw - 24, ih - 90 - 52)));
    }
    const fitted = bigW === 0 || view.scale <= fitScale(bigW, bigH, bgHalf) * 1.001;
    if (full !== bigFull) {
      bigFull = full;
      big.classList.toggle('full', full);
      (full ? bigMapBox : bigCol).append(bigBar);
    }
    if (w !== bigW || h !== bigH || Math.round(w * dpr) !== bigCanvas.width || Math.round(h * dpr) !== bigCanvas.height) {
      bigW = w;
      bigH = h;
      bigCanvas.style.width = `${w}px`;
      bigCanvas.style.height = `${h}px`;
      bigCanvas.width = Math.round(w * dpr);
      bigCanvas.height = Math.round(h * dpr);
      const vp = bigVp();
      view = fitted ? fitView(vp) : clampView(view, vp);
    }
    // Room for the legend outside the map square (a phone keeps it over the map, as a sheet at the bottom).
    const roomSide = iw - w - 24 - 12;
    const roomBelow = ih - h - 90 - 52 - 12;
    let spot: LegendSpot = 'over';
    if (!full && landscape && roomSide >= 210) spot = 'side';
    else if (!full && !landscape && roomBelow >= 110) spot = 'below';
    legendRoomSide = roomSide;
    if (spot !== legendSpot || legendPanel.parentElement === null) {
      legendSpot = spot;
      (spot === 'over' ? bigMapBox : bigStage).append(legendPanel);
    }
    bigStage.className = `gta-bigstage ${landscape ? 'row' : 'col'}`;
    legendPanel.className = `gta-legendpanel ${spot}${legendOn ? ' on' : ''}`;
    if (spot === 'side') legendPanel.style.maxHeight = `${h + 4}px`;
    else if (spot === 'below') legendPanel.style.maxHeight = `${Math.min(260, roomBelow)}px`;
    else legendPanel.style.maxHeight = '';
    legendPanel.style.width = spot === 'below' ? `${w + 4}px` : '';
    bigHint.style.maxWidth = `${Math.max(120, w - 70)}px`;
    searchRow.style.width = `${w + 4}px`;
    legendKey = ''; // the side legend's columns depend on the height
  }

  // The legend list (G9#14): only the kinds in view, in groups; beside the map it takes two columns when one would run
  // past the map's height. Rebuilt only when the set changes.
  let legendKey = '';
  const rowKey = (row: LegendRow): string =>
    row.place ?? row.blip?.kind ?? (row.route ? ROUTE_KEY : row.dot === '#7cf0ff' ? PLAYER_KEY : VEHICLE_KEY);
  function paintLegend(rows: LegendRow[]): void {
    const key = rows.map((r) => `${r.text}:${hiddenKinds.has(rowKey(r)) ? 0 : 1}`).join('|');
    if (key === legendKey) return;
    legendKey = key;
    const groups = groupLegendRows(rows);
    const kids: HTMLElement[] = [];
    if (hiddenKinds.size > 0) {
      const all = el('button', 'gta-chip allon', 'All on');
      all.type = 'button';
      all.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        e.preventDefault();
        hiddenKinds = new Set();
        if (bigLast && bigOpen) drawBig(bigLast);
      });
      kids.push(all);
    }
    // All off: hide every legend row, so one or two can be switched back on by tapping them.
    if (rows.some((r) => !hiddenKinds.has(rowKey(r)))) {
      const none = el('button', 'gta-chip alloff', 'All off');
      none.type = 'button';
      none.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        e.preventDefault();
        hiddenKinds = new Set(rows.map((r) => rowKey(r)));
        if (bigLast && bigOpen) drawBig(bigLast);
      });
      kids.push(none);
    }
    for (const g of groups) {
      const box = el('div', 'gta-lgroup');
      box.append(el('div', 'gta-lhead', g.name));
      for (const row of g.rows) {
        const k = rowKey(row);
        const shown = !hiddenKinds.has(k);
        const chip = el('button', `gta-chip${shown ? '' : ' off'}`);
        chip.type = 'button';
        chip.setAttribute('aria-pressed', String(shown));
        const c = el('canvas');
        drawLegendIcon(c, row);
        chip.append(c, el('span', undefined, row.text));
        chip.title = row.text;
        chip.addEventListener('pointerdown', (e) => {
          e.stopPropagation();
          e.preventDefault();
          hiddenKinds = toggleHidden(hiddenKinds, k);
          if (bigLast && bigOpen) drawBig(bigLast);
        });
        box.append(chip);
      }
      kids.push(box);
    }
    legendPanel.replaceChildren(...kids);
    if (legendSpot === 'side') {
      // A chip is about 44 px tall and a heading about 20: two columns when one would not fit, if there is room for them.
      const tall = rows.length * 48 + groups.length * 26;
      const cols = tall > bigH && legendRoomSide >= 460 ? 2 : 1;
      legendPanel.style.columnCount = String(cols);
      legendPanel.style.columnGap = '10px';
      legendPanel.style.width = `${Math.min(cols * 250, Math.max(210, legendRoomSide))}px`;
    } else {
      legendPanel.style.columnCount = '';
    }
  }

  // Search: the results are a dropdown over the top of the map.
  const KIND_NAMES: Record<string, string> = { main: 'Story mission', side: 'Side quest', objective: 'Objective', taxi: 'Taxi' };
  const kindName = (k: string): string | undefined => KIND_NAMES[k] ?? (PLACE_STYLE as Record<string, { name: string } | undefined>)[k]?.name;
  function clearSearch(): void {
    searchInput.value = '';
    searchRes.replaceChildren();
    searchRes.classList.remove('on');
    searchInput.blur();
  }
  function runSearch(): void {
    const text = searchInput.value;
    const hits = text.trim() === '' ? [] : searchBlips(bigLast?.blips ?? [], text, {
      max: 12, kindName,
    });
    searchRes.replaceChildren(...hits.map((h) => {
      const btn = el('button');
      btn.type = 'button';
      const kn = h.blip.kind ? kindName(h.blip.kind) : undefined;
      btn.append(el('small', undefined, kn ?? 'Marker'), document.createTextNode(h.name));
      const pick = (e: Event) => {
        e.stopPropagation();
        e.preventDefault();
        const b = h.blip;
        const key = legendKeyOf(b);
        if (hiddenKinds.has(key)) hiddenKinds = toggleHidden(hiddenKinds, key);
        const vp = bigVp();
        view = clampView({ cx: b.x, cz: b.z, scale: Math.max(view.scale, vp.minScale * 3) }, vp);
        flash = { x: b.x, z: b.z, until: clock() + 2500 };
        clearSearch();
        if (bigLast && bigOpen) drawBig(bigLast);
      };
      btn.addEventListener('pointerdown', pick);
      return btn;
    }));
    searchRes.classList.toggle('on', hits.length > 0);
  }
  searchInput.addEventListener('input', runSearch);
  for (const type of ['keydown', 'keyup', 'keypress']) {
    searchInput.addEventListener(type, (e) => {
      e.stopPropagation(); // typing never reaches the game's key handling (the map key would close the map)
      if (type === 'keydown' && (e as KeyboardEvent).key === 'Escape') {
        e.preventDefault();
        clearSearch();
      }
    });
  }

  function setBig(open: boolean) {
    if (open === bigOpen) return;
    bigOpen = open;
    big.classList.toggle('open', open);
    document.body.classList.toggle('gta-bigmap-open', open); // the touch buttons and dock sit above the HUD; hide them
    ptrs.clear();
    if (!open) clearSearch();
    if (open) {
      if (document.pointerLockElement) document.exitPointerLock();
      layoutBig();
      const vp = bigVp();
      // A phone opens the map filling its screen round you (the world is square, the screen is not); pinch out for all of it.
      view = bigFull && bigLast
        ? clampView({ cx: bigLast.player.x, cz: bigLast.player.z, scale: Math.max(bigW, bigH) / (2 * bgHalf) }, vp)
        : fitView(vp);
    }
  }
  registerAction('map', { run: () => setBig(!bigOpen) });
  mapCanvas.addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); setBig(true); });
  window.addEventListener('keydown', (e) => {
    if (isTyping(e) || e.repeat) return;
    // The map key only opens and closes the map: it never touches sound (mute is KEYS.mute, in audio.ts).
    if (e.code === KEYS.map) setBig(!bigOpen);
    else if (e.code === KEYS.close) setBig(false);
  });

  // Input: one pointer drags, two pinch, the wheel and a double tap zoom. Nothing reaches the game underneath.
  const ptrs = new Map<number, { x: number; y: number }>();
  let tap: { t: number; x: number; y: number; moved: boolean } | null = null;
  let lastTap: { t: number; x: number; y: number } | null = null;
  const local = (e: PointerEvent): { x: number; y: number } => {
    const r = bigCanvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const zoomBy = (sx: number, sy: number, f: number) => { view = zoomAt(view, bigVp(), sx, sy, f); };
  bigCanvas.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    e.preventDefault();
    try { bigCanvas.setPointerCapture(e.pointerId); } catch { /* a synthetic pointer */ }
    const p = local(e);
    ptrs.set(e.pointerId, p);
    tap = ptrs.size === 1 ? { t: performance.now(), x: p.x, y: p.y, moved: false } : null;
  });
  bigCanvas.addEventListener('pointermove', (e) => {
    e.stopPropagation();
    const prev = ptrs.get(e.pointerId);
    if (!prev) return;
    e.preventDefault();
    const p = local(e);
    const vp = bigVp();
    if (ptrs.size === 1) {
      view = panBy(view, vp, p.x - prev.x, p.y - prev.y);
      if (tap && Math.hypot(p.x - tap.x, p.y - tap.y) > 8) tap.moved = true;
    } else if (ptrs.size === 2) {
      let other: { x: number; y: number } | null = null;
      for (const [id, q] of ptrs) if (id !== e.pointerId) other = q;
      if (other) {
        const d0 = Math.hypot(prev.x - other.x, prev.y - other.y);
        const d1 = Math.hypot(p.x - other.x, p.y - other.y);
        const m0 = { x: (prev.x + other.x) / 2, y: (prev.y + other.y) / 2 };
        const m1 = { x: (p.x + other.x) / 2, y: (p.y + other.y) / 2 };
        if (d0 > 1) view = zoomAt(view, vp, m0.x, m0.y, d1 / d0);
        view = panBy(view, vp, m1.x - m0.x, m1.y - m0.y);
      }
    }
    ptrs.set(e.pointerId, p);
  });
  const endPointer = (e: PointerEvent) => {
    e.stopPropagation();
    if (!ptrs.has(e.pointerId)) return;
    const p = local(e);
    ptrs.delete(e.pointerId);
    if (tap && !tap.moved && e.type === 'pointerup' && performance.now() - tap.t < 350) {
      const now = performance.now();
      if (lastTap && now - lastTap.t < 380 && Math.hypot(p.x - lastTap.x, p.y - lastTap.y) < 30) {
        zoomBy(p.x, p.y, 2);
        lastTap = null;
      } else {
        lastTap = { t: now, x: p.x, y: p.y };
      }
    }
    tap = null;
  };
  bigCanvas.addEventListener('pointerup', endPointer);
  bigCanvas.addEventListener('pointercancel', endPointer);
  bigCanvas.addEventListener('wheel', (e) => {
    e.stopPropagation();
    e.preventDefault();
    const r = bigCanvas.getBoundingClientRect();
    const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaMode === 2 ? e.deltaY * 400 : e.deltaY;
    zoomBy(e.clientX - r.left, e.clientY - r.top, Math.exp(-dy * (e.ctrlKey ? 0.01 : 0.0018)));
  }, { passive: false });
  // The backdrop eats its input (a tap there no longer closes the map), so the game underneath hears nothing.
  for (const type of ['pointerdown', 'pointerup', 'pointermove', 'mousedown', 'mouseup', 'touchstart', 'touchmove', 'touchend', 'wheel', 'click', 'contextmenu']) {
    big.addEventListener(type, (e) => { e.stopPropagation(); if (e.target === big || e.target === bigStage) e.preventDefault(); }, { passive: false });
  }
  bigActs.zoomIn = () => zoomBy(bigW / 2, bigH / 2, 1.6);
  bigActs.zoomOut = () => zoomBy(bigW / 2, bigH / 2, 1 / 1.6);
  bigActs.home = () => {
    if (!bigLast) return;
    view = clampView({ cx: bigLast.player.x, cz: bigLast.player.z, scale: Math.max(view.scale, bigVp().minScale * 3) }, bigVp());
  };
  bigActs.close = () => setBig(false);
  bigActs.legend = () => {
    legendOn = !legendOn;
    legendBtn.setAttribute('aria-pressed', String(legendOn));
    legendPanel.classList.toggle('on', legendOn);
  };

  function drawBig(orig: HudState) {
    if (!bgCanvas || !bgWorld) return;
    bigLast = orig;
    const s: HudState = hiddenKinds.size === 0 ? orig
      : { ...orig, blips: filterBlips(orig.blips, hiddenKinds) as Blip[], route: hiddenKinds.has(ROUTE_KEY) ? null : orig.route };
    const t = clock();
    layoutBig();
    const pw = bigW;
    const ph = bigH;
    const dpr = window.devicePixelRatio || 1;
    const g = bigCanvas.getContext('2d');
    if (!g) return;
    const vp = bigVp();
    view = clampView(view, vp);
    const H = bgHalf;
    const W = 2 * H;
    const sc = view.scale;
    const SX = (x: number) => pw / 2 + (view.cx - x) * sc; // mirrored, as on the minimap
    const SY = (z: number) => ph / 2 + (view.cz - z) * sc;
    // The background, in device pixels with snapped tile edges so no seams show.
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = MAP_BLANK;
    g.fillRect(0, 0, bigCanvas.width, bigCanvas.height);
    g.imageSmoothingEnabled = true;
    const uc = H - view.cx; // the picture column at the screen centre
    const vc = H - view.cz;
    const halfU = pw / 2 / sc; // world units from the centre to the edge of the view, across and down
    const halfV = ph / 2 / sc;
    const u0 = Math.max(0, uc - halfU);
    const u1 = Math.min(W, uc + halfU);
    const v0 = Math.max(0, vc - halfV);
    const v1 = Math.min(H * 2, vc + halfV);
    const toDev = (u: number) => Math.round((pw / 2 + (u - uc) * sc) * dpr);
    const toDevY = (v: number) => Math.round((ph / 2 + (v - vc) * sc) * dpr);
    const picPx = bgCanvas.width / W; // whole-world picture px per world unit
    // Draw the whole-world picture's part of the rectangle (ua..ub, va..vb): the fallback while a tile is made.
    const blitPic = (ua: number, va: number, ub: number, vb: number) => {
      const ca = Math.max(ua, 0);
      const cb = Math.min(ub, W);
      const cc = Math.max(va, 0);
      const cd = Math.min(vb, W);
      if (cb <= ca || cd <= cc) return;
      g.drawImage(bgCanvas!, ca * picPx, cc * picPx, (cb - ca) * picPx, (cd - cc) * picPx, toDev(ca), toDevY(cc), toDev(cb) - toDev(ca), toDevY(cd) - toDevY(cc));
    };
    const need = sc * dpr; // device px per world unit
    if (u1 > u0 && v1 > v0) {
      if (need <= picPx) {
        blitPic(u0, v0, u1, v1);
      } else {
        let level = 0;
        while (TILE_S0 * 2 ** level < need && level < 7) level++;
        const T = TILE_PX / (TILE_S0 * 2 ** level);
        const i0 = Math.floor(u0 / T);
        const i1 = Math.floor((u1 - 1e-6) / T);
        const j0 = Math.floor(v0 / T);
        const j1 = Math.floor((v1 - 1e-6) / T);
        // Missing tiles, nearest the centre first: make one (two when few are visible) per frame, blur the rest.
        const missing: { i: number; j: number; d: number }[] = [];
        for (let j = j0; j <= j1; j++) {
          for (let i = i0; i <= i1; i++) {
            const ua = i * T;
            const va = j * T;
            const tile = tileFor(level, i, j, false);
            if (tile) {
              const dx0 = toDev(ua);
              const dy0 = toDevY(va);
              g.drawImage(tile, dx0, dy0, toDev(ua + T) - dx0, toDevY(va + T) - dy0);
            } else {
              missing.push({ i, j, d: Math.hypot(ua + T / 2 - uc, va + T / 2 - vc) });
            }
          }
        }
        missing.sort((a, b) => a.d - b.d);
        let made = 0;
        const t0 = performance.now();
        for (const m of missing) {
          if (made === 0 || (performance.now() - t0 < 5 && made < 2)) {
            const tile = tileFor(level, m.i, m.j, true);
            made++;
            if (tile) {
              const dx0 = toDev(m.i * T);
              const dy0 = toDevY(m.j * T);
              g.drawImage(tile, dx0, dy0, toDev((m.i + 1) * T) - dx0, toDevY((m.j + 1) * T) - dy0);
              continue;
            }
          }
          blitPic(m.i * T, m.j * T, (m.i + 1) * T, (m.j + 1) * T);
        }
      }
    }

    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.imageSmoothingEnabled = true;
    // The bonus 3D view: buildings in view lifted into oblique extrusions over the flat picture, once zoomed in.
    if (getMapBuildings() === 'raised' && sc / vp.minScale >= RAISE_MIN_ZOOM) {
      const inV = bgWorld.boxes.filter((bx) =>
        SX(bx.minX) > -60 && SX(bx.maxX) < pw + 60 && SY(bx.minZ) > -60 && SY(bx.maxZ) < ph + 60);
      const shades = { roof: hexColor(MAP.building), light: '#9a9588', dark: '#6f6b62' };
      g.strokeStyle = OUTLINE;
      g.lineWidth = 1;
      for (const ex of extrudeBuildings(inV)) {
        for (const f of extrusionFaces(ex.box, SX, SY, raisePx(ex.h, sc / vp.minScale))) {
          g.fillStyle = shades[f.shade];
          g.beginPath();
          f.pts.forEach(([px, py], i) => (i ? g.lineTo(px, py) : g.moveTo(px, py)));
          g.closePath();
          g.fill();
          g.stroke();
        }
      }
    }
    const onScreen = (x: number, y: number, m: number) => x > -m && x < pw + m && y > -m && y < ph + m;
    if (s.search) {
      g.save();
      g.beginPath();
      g.rect(0, 0, pw, ph);
      g.clip();
      drawSearchCircle(g, SX(s.search.x), SY(s.search.z), s.search.r * sc, s.search, t, 1);
      g.restore();
    }
    if (s.route && s.route.points.length >= 2) {
      drawRoute(g, s.route.points, (x, z) => [SX(x), SY(z)], s.route.color, t, false);
    }
    // Badges and markers first (they keep their pixel size at every zoom); their names are laid out after (mapIcons.ts
    // layoutMapLabels), so no two names print on top of each other (G9#2): the active quest's first, then the region
    // names, the other quests' nearest first, the services', and (zoomed in past BIG_NAMES_ZOOM) the other places' and the
    // landmarks'. Each is kept inside the map and skipped where another name sits. Another player's name is the only one
    // drawn outside the layout, small, over their dot.
    const zoomed = sc / vp.minScale;
    const allNames = zoomed >= BIG_NAMES_ZOOM;
    const wishes: MapLabelWish[] = [];
    const badgeRects: MapLabelObstacle[] = []; // names keep off these (G9#2)
    const inView: Blip[] = [];
    const players: { text: string; x: number; y: number }[] = [];
    // The legend lists what is in view before the hidden kinds are taken out, so a hidden kind keeps its chip to turn back on.
    const inViewAll: Blip[] = hiddenKinds.size === 0 ? inView : orig.blips.filter((b) => onScreen(SX(b.x), SY(b.z), 0));
    // Badges that would overlap another are left out, services first (G9 N5); the legend still lists them.
    const badgeSpots: BadgeSpot[] = [];
    s.blips.forEach((b, i) => {
      if (!isPlace(b) || (b.kind === 'tower' && !allNames)) return;
      const bx = SX(b.x);
      const by = SY(b.z);
      if (onScreen(bx, by, 40)) badgeSpots.push({ i, x: bx, y: by, prio: RIM_PLACES.has(b.kind) ? 0 : 1 });
    });
    const keptBadges = thinBadges(badgeSpots);
    s.blips.forEach((b, i) => {
      const bx = SX(b.x);
      const by = SY(b.z);
      if (!onScreen(bx, by, 40)) return;
      if (onScreen(bx, by, 0)) inView.push(b);
      if (isPlace(b)) {
        if (b.kind === 'tower' && !allNames) return; // downtown's skyline waits for the zoom
        if (!keptBadges.has(i)) return;
        drawPlaceIcon(g, bx, by, BIG_BADGE_R, b.kind);
        badgeRects.push({ x: bx - BIG_BADGE_R, y: by - BIG_BADGE_R, w: 2 * BIG_BADGE_R, h: 2 * BIG_BADGE_R });
        const label = b.label ?? (b.kind === 'shop' ? PLACE_STYLE.shop.name : undefined);
        const service = RIM_PLACES.has(b.kind);
        if (label && (service || allNames)) {
          wishes.push({ text: labelCase(label), x: bx, y: by, side: 'below', size: 11, prio: (service ? 500 : 1000) + i });
        }
        return;
      }
      if (b.quest) {
        drawMarker(g, bx, by, 8, t, b);
        const d = Math.hypot(b.x - s.player.x, b.z - s.player.z);
        wishes.push({
          text: labelCase(b.quest), x: bx, y: by, side: 'above', size: 12, pad: 2,
          prio: b.kind === 'objective' ? 0 : 1 + Math.min(d, 9e4) / 1e5,
        });
        return;
      }
      g.fillStyle = b.color;
      g.beginPath();
      g.arc(bx, by, b.player ? 2 : 2.6, 0, Math.PI * 2);
      g.fill();
      if (!b.player && b.label) {
        g.strokeStyle = OUTLINE;
        g.lineWidth = 1;
        g.stroke();
      }
      if (!b.label) return;
      if (b.player) players.push({ text: b.label, x: bx, y: by - 5 });
      else if (allNames) wishes.push({ text: labelCase(b.label), x: bx, y: by, side: 'below', size: 11, prio: 1500 + i });
    });
    // One name per region, at its label point (the average of its border; two corner regions use an inner point), in the
    // layout like the rest. They fade out as you zoom in past about 2.5x the fitted view.
    const regionAlpha = clamp01(1 - (zoomed - 2.5) / 2.5);
    const regionSize = pw < 360 ? 10 : 12;
    if (regionAlpha > 0.02) {
      for (const id of REGION_IDS) {
        const r = REGIONS[id];
        const lp = LABEL_AT[id] ?? averagePoint(r.border);
        const rx = SX(lp[0]);
        const ry = SY(lp[1]);
        if (!onScreen(rx, ry, 0)) continue;
        // `below` puts the baseline LABEL_BELOW (20 px) under the point; lift the point so the name sits on it.
        wishes.push({ text: labelCase(r.name), x: rx, y: ry - 20, side: 'below', size: regionSize, prio: 0.5 });
      }
    }
    const regionNames = new Set(REGION_IDS.map((id) => labelCase(REGIONS[id].name)));
    const spots = layoutMapLabels(wishes, (text, size) => {
      g.font = `700 ${size}px system-ui,sans-serif`;
      return g.measureText(text).width;
    }, pw, ph, badgeRects);
    g.textAlign = 'center';
    g.lineWidth = 3;
    for (const sp of spots) {
      g.font = `700 ${sp.wish.size}px system-ui,sans-serif`;
      if (sp.wish.prio === 0.5 && regionNames.has(sp.text)) {
        // A region's name: dark ink on the ground, no halo.
        g.fillStyle = `rgba(0,0,0,${(0.65 * regionAlpha).toFixed(3)})`;
        g.fillText(sp.text, sp.x, sp.y);
        continue;
      }
      // Quest names bob with their pin (the layout left room for it).
      const ly = sp.y + (sp.wish.pad ? pinBob(t, 8) : 0);
      g.strokeStyle = 'rgba(0,0,0,.8)';
      g.fillStyle = '#fff';
      g.strokeText(sp.text, sp.x, ly);
      g.fillText(sp.text, sp.x, ly);
    }
    g.font = '700 11px system-ui,sans-serif';
    for (const p of players) {
      g.strokeStyle = 'rgba(0,0,0,.8)';
      g.strokeText(p.text, p.x, p.y);
      g.fillStyle = '#fff';
      g.fillText(p.text, p.x, p.y);
    }
    paintLegend(legendRowsFor(inViewAll, !!orig.route && orig.route.points.length >= 2));
    if (flash && t > flash.until && !reduceMotion) flash = null;
    if (flash && (reduceMotion || t <= flash.until)) {
      const f = flash;
      if (s.blips.some((b) => b.x === f.x && b.z === f.z)) {
        const fx = SX(f.x);
        const fy = SY(f.z);
        if (onScreen(fx, fy, 30)) {
          g.lineWidth = 3;
          g.strokeStyle = '#ffd23f';
          for (const off of [0, 0.5]) {
            const ph = reduceMotion ? 0.5 : (t * 1.2 + off) % 1;
            g.globalAlpha = 1 - ph * 0.7;
            g.beginPath();
            g.arc(fx, fy, 14 + 10 * ph, 0, Math.PI * 2);
            g.stroke();
          }
          g.globalAlpha = 1;
        }
      }
    }
    // Player arrow.
    const cx = SX(s.player.x);
    const cy = SY(s.player.z);
    if (!onScreen(cx, cy, 12)) return;
    const fx = -Math.sin(s.player.yaw);
    const fy = -Math.cos(s.player.yaw);
    g.beginPath();
    g.moveTo(cx + fx * 9, cy + fy * 9);
    g.lineTo(cx - fx * 4 - fy * 5, cy - fy * 4 + fx * 5);
    g.lineTo(cx - fx * 4 + fy * 5, cy - fy * 4 - fx * 5);
    g.closePath();
    g.fillStyle = '#fff';
    g.fill();
    g.strokeStyle = 'rgba(0,0,0,.7)';
    g.lineWidth = 1.5;
    g.stroke();
  }

  // ---- Gun icon ------------------------------------------------------------------------------------------------
  let gunShown: string | null = null;
  function setGun(name: string) {
    if (name === gunShown) return;
    gunShown = name;
    const kind = (Object.keys(GUNS) as GunKind[]).find((k) => GUNS[k].name === name);
    let node: HTMLElement | null = null;
    try {
      node = prefabIconElement(kind ? GUNS[kind].prefab : undefined, '🔫', 40);
    } catch {
      node = null;
    }
    if (!node) {
      node = el('span', undefined, '🔫');
    }
    gunIcon.replaceChildren(node);
    gunName.textContent = name;
  }

  // ---- Biome label ---------------------------------------------------------------------------------------------
  let biomeTimer = 0;
  function showBiome(name: string) {
    biomeEl.textContent = name;
    biomeEl.classList.add('show');
    clearTimeout(biomeTimer);
    biomeTimer = window.setTimeout(() => biomeEl.classList.remove('show'), BIOME_SHOW_MS);
  }

  // The loading screen (loading/loader.ts) is still up or fading: the region card and the toasts wait for it (G9#31).
  const loading = (): boolean => document.getElementById('gta-loader') !== null;
  let pendingCard: string | null = null;

  // ---- Toast queue (G9, FX03's hand-off) ---------------------------------------------------------------------------
  // Toasts take turns instead of piling up: at most TOAST_MAX on screen (fewer on a phone), none while the loading
  // screen is up. A toast that says what the HUD already shows is dropped: the vehicle's name (its pill shows it) and
  // "Entering <region>" (the region card shows it).
  const toastQueue: { text: string; ms: number }[] = [];
  const toastShown = new Set<string>();
  const toastMax = (): number => (window.innerWidth < 600 || window.innerHeight <= 500 ? TOAST_MAX_PHONE : TOAST_MAX);
  const saysWhatHudShows = (text: string): boolean =>
    (last.vehicle !== undefined && last.vehicle !== null && text === last.vehicle) ||
    (last.biome !== undefined && text === `Entering ${last.biome}`);
  function showToast(text: string, ms: number): void {
    const t = el('div', 'gta-pill gta-toast');
    t.append(...richNodes(fillHint(text)));
    toasts.append(t);
    toastShown.add(text);
    setTimeout(() => t.classList.add('out'), Math.max(0, ms - 400));
    setTimeout(() => {
      t.remove();
      toastShown.delete(text);
      pumpToasts();
    }, ms);
    publishToastRect();
  }
  // The toast stack's rect goes to the speech-bubble clamp, only when it changes (G2 N5).
  let toastRectKey = '';
  function publishToastRect(): void {
    let key = '';
    let r: { x: number; y: number; w: number; h: number } | null = null;
    if (toasts.childElementCount > 0) {
      const b = toasts.getBoundingClientRect();
      r = { x: Math.round(b.left), y: Math.round(b.top), w: Math.round(b.width), h: Math.round(b.height) };
      key = `${r.x},${r.y},${r.w},${r.h}`;
    }
    if (key === toastRectKey) return;
    toastRectKey = key;
    setToastRect(r);
  }
  // The boost bar / prompt column sits just above the touch cluster in portrait (G7 N1); landscape lifts it only on overlap.
  let crossHidden = false;
  let bottomPx = 0;
  let landFrame = 0;
  let landLift = false;
  function placeBottom(): void {
    const top = touchClusterTop();
    let want = 0;
    if (top !== null) {
      if (innerHeight > innerWidth) want = Math.round(innerHeight - top + 10);
      else {
        // Landscape: the cluster is in a side corner. Lift only when the column really overlaps it (both axes); the
        // layout read is throttled to every 30th frame, so no forced layout each frame.
        if ((landFrame++ % 30) === 0) {
          const cl = document.querySelector<HTMLElement>('#gta-touch .gta-cluster');
          const c = cl?.getBoundingClientRect();
          // The column is wide; its pills are centred in it, so test each shown child, not the column. Once lifted, the
          // vertical test no longer applies: stay lifted while a pill is still above the cluster's width.
          const lifted = bottomPx > 0;
          landLift = !!c && [...bottom.children].some((k) => {
            const r = k.getBoundingClientRect();
            return r.height > 0 && (lifted || r.bottom > c.top - 4) && r.right > c.left && r.left < c.right;
          });
        }
        if (landLift) want = Math.round(innerHeight - top + 10);
      }
    } else landLift = false;
    if (want === bottomPx) return;
    bottomPx = want;
    bottom.style.bottom = want > 0 ? `${want}px` : '';
  }
  function pumpToasts(): void {
    publishToastRect();
    if (toastQueue.length === 0 || loading()) return;
    while (toastQueue.length > 0 && toastShown.size < toastMax()) {
      const next = toastQueue.shift()!;
      if (!saysWhatHudShows(next.text)) showToast(next.text, next.ms);
    }
  }

  // D38: the stats card's timed lines.
  let debtUntil = 0;
  let debtShown = false;
  let objectiveIsDebt = false;
  let crackedShown = false;
  let stuntsUntil = 0;
  let stuntsShown = false;
  let lastLifeLevel = -1;
  let vehicleTimer = 0;

  // ---- Per-frame state (DOM written only on change) ----------------------------------------------------------------
  const last: {
    heat?: number; health?: number; ammo?: number; mag?: number; reloading?: boolean; gun?: string;
    vehicle?: string | null; cracked?: number; acorns?: number; debt?: number; prompt?: string | null; online?: string | null;
    altitude?: number | null; speed?: number | null; chute?: boolean; biome?: string; district?: string | null;
    timeLabel?: string; boost?: number | null; buff?: string | null; stunts?: string;
    evadeText?: string | null; evadeFill?: number;
  } = {};

  // The vehicle hint: the controls of a car or aircraft, shown for 6 s when the player enters one (keyboard / pad only),
  // at most twice per mode per session.
  let lastMode: 'foot' | 'drive' | 'fly' = 'foot';
  const vhintShows: Record<'drive' | 'fly', number> = { drive: 0, fly: 0 };
  const VHINT_IDS = new Set<string>([
    'move', 'fire', 'boost', 'handbrake', 'horn', 'banger', 'radio', 'climb', 'descend', 'interact',
  ]);
  let vhintTimer = 0;
  function showVehicleHint(mode: 'drive' | 'fly') {
    const device = currentGlyphSet();
    if (device === 'touch' || vhintShows[mode] >= 2) return;
    const items = controlsFor(device, mode).filter((r) => VHINT_IDS.has(r.id) && r.html !== '');
    if (items.length === 0) return;
    vhintShows[mode]++;
    vhintEl.innerHTML = items.map((r) => `${r.html} ${esc(r.label)}`).join(' · ');
    vhintEl.style.display = '';
    clearTimeout(vhintTimer);
    vhintTimer = window.setTimeout(() => {
      vhintEl.style.display = 'none';
    }, 6000);
  }

  return {
    setWorld(world: World) {
      bgCanvas = buildBackground(world);
      bgHalf = world.half;
      bgWorld = world;
      tiles.clear();
    },
    bigMap: {
      open() { setBig(true); },
      close() { setBig(false); },
      isOpen: () => bigOpen,
      zoomTo(x: number, z: number, scale: number) {
        if (!bgWorld) return;
        setBig(true);
        layoutBig();
        view = clampView({ cx: x, cz: z, scale }, bigVp());
      },
    },
    set(s: HudState) {
      bigLast = s;
      {
        const text = s.search ? evadeLabel(s.search) : null;
        if (text !== last.evadeText) {
          last.evadeText = text;
          evadeEl.classList.toggle('on', text !== null);
          evadeLabelEl.textContent = text ?? '';
        }
        const fill = s.search ? Math.round(clamp01(s.search.evade) * 100) : 0;
        if (fill !== last.evadeFill) {
          last.evadeFill = fill;
          evadeFill.style.width = `${fill}%`;
        }
      }
      if (s.heat !== last.heat) {
        last.heat = s.heat;
        const isHoa = s.heat >= 4;
        const tier = isHoa ? 4 : Math.min(3, Math.max(0, Math.floor(s.heat)));
        const color = isHoa ? '#d4af37' : tier >= 3 ? '#ff5a4d' : '#2f55d4';
        // The Hat Watch row shows only under the watch (G9#16): the cop's face and the hat pips, GTA's stars.
        wantedRow.classList.toggle('on', s.heat > 0);
        if (s.heat > 0) {
          drawMeter(wantedEl, 'wanted', tier, color);
          pipsEl.innerHTML = pipsSvg(s.heat);
        }
        pipsEl.classList.toggle('hot', s.heat >= 1);
        wantedEl.classList.toggle('hoa', isHoa);
        hoaEl.classList.toggle('on', isHoa);
      }
      if (s.health !== last.health) {
        last.health = s.health;
        const v = clamp01(s.health);
        // Clay's stage counts up from crumbled to smug; the 3D face's damage level counts the other way.
        const level = 4 - Math.min(4, Math.floor(v * 5));
        if (level !== lastLifeLevel) {
          lastLifeLevel = level;
          drawMeter(lifeEl, 'life', level, dryColor(v));
        }
        clayFill.style.width = `${Math.round(v * 100)}%`;
        clayFill.style.backgroundColor = dryColor(v);
      }
      if (s.ammo !== last.ammo || s.mag !== last.mag) {
        last.ammo = s.ammo;
        last.mag = s.mag;
        ammoEl.textContent = `${s.ammo} / ${s.mag}`;
      }
      if (s.reloading !== last.reloading) {
        last.reloading = s.reloading;
        reloadEl.classList.toggle('on', s.reloading);
      }
      if (s.gun !== last.gun) {
        last.gun = s.gun;
        setGun(s.gun);
      }
      if (s.acorns !== last.acorns) {
        last.acorns = s.acorns;
        if (s.acorns === undefined) {
          acornsEl.style.display = 'none';
        } else {
          acornsEl.style.display = '';
          acornsEl.textContent = `🌰 ${s.acorns.toLocaleString()}`;
        }
      }
      // D38: Kiln-Debt shows for 4 s after it changes (the Ledger always shows it) and while the objective is about it.
      const now = performance.now();
      if (s.debt !== last.debt) {
        if (last.debt !== undefined && s.debt !== undefined) debtUntil = now + DEBT_SHOW_MS;
        last.debt = s.debt;
        if (s.debt !== undefined && s.debt > 0) debtEl.textContent = `Kiln-Debt: ${s.debt.toLocaleString()}`;
      }
      const debtOn = s.debt !== undefined && s.debt > 0 && (now < debtUntil || objectiveIsDebt);
      if (debtOn !== debtShown) {
        debtShown = debtOn;
        debtEl.style.display = debtOn ? '' : 'none';
      }
      // "Cracked" only while the Hat Watch is on you.
      if (s.cracked !== last.cracked) {
        last.cracked = s.cracked;
        crackedEl.textContent = `Cracked: ${s.cracked}`;
      }
      const crackedOn = s.heat > 0;
      if (crackedOn !== crackedShown) {
        crackedShown = crackedOn;
        crackedEl.style.display = crackedOn ? '' : 'none';
      }
      if (s.vehicle !== last.vehicle) {
        last.vehicle = s.vehicle;
        vehicleEl.style.display = s.vehicle === null ? 'none' : '';
        vehicleEl.textContent = s.vehicle ?? '';
        // The name shows as you get in, then fades so it never sits on a small vehicle (G7#22).
        vehicleEl.classList.remove('gone');
        clearTimeout(vehicleTimer);
        if (s.vehicle !== null) vehicleTimer = window.setTimeout(() => vehicleEl.classList.add('gone'), VEHICLE_NAME_MS);
      }
      // Entering a car or aircraft (only changes call into this; nothing runs on other frames).
      const mode: 'foot' | 'drive' | 'fly' = s.altitude !== null ? 'fly' : s.vehicle !== null ? 'drive' : 'foot';
      if (mode !== lastMode) {
        lastMode = mode;
        if (mode !== 'foot') showVehicleHint(mode);
      }
      if (s.prompt !== last.prompt) {
        last.prompt = s.prompt;
        promptEl.style.display = s.prompt === null ? 'none' : '';
        promptText.textContent = s.prompt ?? '';
      }
      if (s.online !== last.online) {
        last.online = s.online;
        online.style.display = s.online === null ? 'none' : '';
        online.textContent = s.online ?? '';
      }
      // Flight panel: only while altitude is known (flying or falling).
      const alt = s.altitude === null ? null : Math.round(s.altitude);
      if (alt !== last.altitude) {
        last.altitude = alt;
        flightEl.style.display = alt === null ? 'none' : '';
        altEl.textContent = alt === null ? '' : `ALT ${alt} m`;
      }
      const spd = s.speed === null ? null : Math.round(s.speed);
      if (spd !== last.speed) {
        last.speed = spd;
        spdEl.style.display = spd === null ? 'none' : '';
        spdEl.textContent = spd === null ? '' : `SPD ${spd}`;
      }
      if (s.chute !== last.chute) {
        last.chute = s.chute;
        chuteEl.style.display = s.chute ? '' : 'none';
      }
      // The region card waits for the loading screen to finish fading (G9#31), and names the biome once.
      if (s.biome !== last.biome || s.district !== last.district) {
        last.biome = s.biome;
        last.district = s.district;
        pendingCard = regionCardText(s.biome, s.district);
      }
      if (pendingCard !== null && !loading()) {
        showBiome(pendingCard);
        pendingCard = null;
      }
      if (s.timeLabel !== last.timeLabel) {
        last.timeLabel = s.timeLabel;
        timeEl.textContent = s.timeLabel ?? '';
      }
      // D38: stunts show for 5 s after one lands.
      const stuntText = s.stunts ? `Stunts: ${s.stunts.done}/${s.stunts.total}` : '';
      if (stuntText !== last.stunts) {
        if (last.stunts !== undefined && stuntText !== '') stuntsUntil = now + STUNTS_SHOW_MS;
        last.stunts = stuntText;
        stuntsEl.textContent = stuntText;
      }
      const stuntsOn = stuntText !== '' && now < stuntsUntil;
      if (stuntsOn !== stuntsShown) {
        stuntsShown = stuntsOn;
        stuntsEl.style.display = stuntsOn ? '' : 'none';
      }
      if (s.buff !== last.buff) {
        last.buff = s.buff;
        buffEl.style.display = s.buff ? '' : 'none';
        buffEl.textContent = s.buff ? `⚡ ${s.buff}` : '';
      }
      // Skates, skis and sleds have no boost bar (G8 N3).
      const boostVal = s.boost === undefined || s.boost === null || currentTouchActivity() !== null || activityHidesGun() ? null : Math.round(s.boost);
      if (boostVal !== last.boost) {
        last.boost = boostVal;
        boostWrap.style.display = boostVal === null ? 'none' : 'block';
        if (boostVal !== null) boostFill.style.width = `${Math.max(0, Math.min(100, boostVal))}%`;
      }
      // Crosshair: gone while the gun is put away (G8 N2).
      const crossHide = activityHidesGun() || document.body.dataset.holster !== undefined;
      if (crossHide !== crossHidden) {
        crossHidden = crossHide;
        cross.style.display = crossHide ? 'none' : '';
      }
      placeBottom();
      // A resize redraws at once, so the map never shows at the wrong size.
      const mapWant = minimapPx();
      if ((mapFrame++ & 1) === 0 || mapWant !== size) drawMap(s);
      if (bigOpen) drawBig(s);
      pumpToasts();
    },

    toast(text: string, ms = 2600) {
      // A toast already on screen or waiting is not said twice.
      if (toastShown.has(text) || toastQueue.some((q) => q.text === text)) return;
      toastQueue.push({ text, ms });
      // A long backlog keeps the newest few (old news is dropped, not shown late).
      while (toastQueue.length > TOAST_QUEUE_MAX) toastQueue.shift();
      pumpToasts();
    },

    setObjective(o: { title: string; lines: string[]; demo: boolean } | null) {
      questEl.replaceChildren();
      questEl.style.display = o ? 'block' : 'none';
      objectiveIsDebt = !!o && /kiln-debt|\bdebt\b/i.test(`${o.title} ${o.lines.join(' ')}`);
      if (!o) return;
      // Quiet by design: a small caption, then plain sentences with the names picked out in gold.
      const t = el('div', 'gta-qtitle', o.title);
      if (o.demo) t.append(el('span', 'gta-demo', 'DEMO'));
      questEl.append(t);
      for (const line of o.lines) {
        const row = el('div', 'gta-qline');
        row.append(...richNodes(fillHint(line)));
        questEl.append(row);
      }
    },

    setVisible(visible: boolean) {
      root.style.display = visible ? '' : 'none';
    },

    banner(text: string, ms = 2000) {
      const b = el('div', 'gta-banner-text', text);
      bannerBox.replaceChildren(b);
      setTimeout(() => b.classList.add('out'), Math.max(0, ms - 400));
      setTimeout(() => {
        if (b.parentNode === bannerBox) b.remove();
      }, ms);
    },

    callout(title: string, sub?: string) {
      const main = el('div', 'gta-callout-main', title);
      calloutBox.replaceChildren(main);
      if (sub) calloutBox.append(el('div', 'gta-callout-sub', sub));
      setTimeout(() => {
        if (main.parentNode === calloutBox) calloutBox.replaceChildren();
      }, 2200);
    },

    flash() {
      flashEl.style.transition = 'none';
      flashEl.style.opacity = '0.85';
      requestAnimationFrame(() => {
        flashEl.style.transition = 'opacity .32s ease-out';
        flashEl.style.opacity = '0';
      });
    },
  };
}
