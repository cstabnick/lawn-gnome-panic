// Guest side of a host proposal (E12.5): "Agree / Decline" card, and a "Time is passing" banner while warp is above 1.
import type { GuestProposal } from '../net/protocol';

export interface VotePanel {
  /** Call every frame (cheap): proposal = link.proposal(), warp = link.warp(). */
  update(proposal: GuestProposal | null, warp: number): void;
  dispose(): void;
}

const CARD_CSS = 'position:absolute;left:50%;transform:translateX(-50%);bottom:calc(env(safe-area-inset-bottom,0px) + 90px);'
  + 'width:min(92vw,360px);box-sizing:border-box;padding:12px;border-radius:12px;background:rgba(20,24,18,0.92);color:#f2ecd6;'
  + 'font:14px system-ui,sans-serif;text-align:center;pointer-events:auto;z-index:30;';
const BANNER_CSS = 'position:absolute;left:50%;transform:translateX(-50%);top:calc(env(safe-area-inset-top,0px) + 8px);'
  + 'padding:6px 14px;border-radius:999px;background:rgba(20,24,18,0.8);color:#f2ecd6;font:13px system-ui,sans-serif;pointer-events:none;z-index:30;';
const BTN_CSS = 'min-width:120px;min-height:44px;margin:8px 6px 0;border:0;border-radius:8px;font:600 15px system-ui,sans-serif;cursor:pointer;';

export function createVotePanel(ui: HTMLElement, host: { onVote(topic: string, yes: boolean): void }): VotePanel {
  const card = document.createElement('div');
  card.id = 'gz3-votepanel';
  card.style.cssText = CARD_CSS;
  card.style.display = 'none';
  const text = document.createElement('div');
  const buttons = document.createElement('div');
  const agree = document.createElement('button');
  agree.textContent = 'Agree';
  agree.style.cssText = BTN_CSS + 'background:#7cb04a;color:#101408;';
  const decline = document.createElement('button');
  decline.textContent = 'Decline';
  decline.style.cssText = BTN_CSS + 'background:#a34d3f;color:#fff;';
  buttons.append(agree, decline);
  const waiting = document.createElement('div');
  waiting.textContent = 'Waiting for the others...';
  waiting.style.cssText = 'margin-top:10px;display:none;opacity:0.85;';
  card.append(text, buttons, waiting);
  const banner = document.createElement('div');
  banner.id = 'gz3-warpbanner';
  banner.style.cssText = BANNER_CSS;
  banner.style.display = 'none';
  ui.append(card, banner);

  let topic: string | null = null;
  let label = '';
  let voted = false;
  let bannerText = '';

  const cast = (yes: boolean): void => {
    if (topic === null || voted) return;
    voted = true;
    host.onVote(topic, yes);
    buttons.style.display = 'none';
    waiting.style.display = 'block';
  };
  agree.addEventListener('click', () => cast(true));
  decline.addEventListener('click', () => cast(false));

  return {
    update(proposal, warp) {
      const t = proposal ? proposal.topic : null;
      if (t !== topic) {
        topic = t;
        voted = false;
        buttons.style.display = '';
        waiting.style.display = 'none';
        card.style.display = t === null ? 'none' : 'block';
      }
      if (proposal && proposal.label !== label) {
        label = proposal.label;
        text.textContent = label;
      }
      const b = !proposal && warp > 1 ? `Time is passing (x${warp})` : '';
      if (b !== bannerText) {
        bannerText = b;
        banner.textContent = b;
        banner.style.display = b ? 'block' : 'none';
      }
    },
    dispose() { card.remove(); banner.remove(); },
  };
}
