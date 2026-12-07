// A small modal that shows a found note (title and body); closes on tap, Escape or Use (E).
// One container (#gz3-note) appended to the shared #ui element; #ui itself is never restyled. display:none while closed,
// so it never blocks the game's touch controls.

export interface NoteReader { show(title: string, body: string): void; hide(): void; isOpen(): boolean; dispose(): void }

const CSS = `
#gz3-note{position:fixed;inset:0;display:none;align-items:center;justify-content:center;z-index:7;background:rgba(0,0,0,.45);padding:calc(8px + env(safe-area-inset-top,0px)) calc(8px + env(safe-area-inset-right,0px)) calc(8px + env(safe-area-inset-bottom,0px)) calc(8px + env(safe-area-inset-left,0px));box-sizing:border-box;touch-action:manipulation;}
#gz3-note.gz3-n-open{display:flex;pointer-events:auto;}
#gz3-note .gz3-n-paper{box-sizing:border-box;width:min(88vw,420px);max-height:70vh;display:flex;flex-direction:column;gap:10px;padding:16px 18px;border-radius:6px;background:#f4ecd8;color:#2b2418;box-shadow:0 8px 24px rgba(0,0,0,.5);font:500 15px/1.4 Georgia,'Times New Roman',serif;}
#gz3-note .gz3-n-title{font:700 17px/1.25 Georgia,'Times New Roman',serif;margin:0;}
#gz3-note .gz3-n-body{overflow-y:auto;white-space:pre-wrap;min-height:0;flex:1 1 auto;-webkit-overflow-scrolling:touch;margin:0;}
#gz3-note .gz3-n-close{align-self:flex-end;min-width:44px;min-height:44px;padding:0 18px;border:1px solid #6b5a36;border-radius:8px;background:#e6d9b5;color:#2b2418;font:700 15px ui-sans-serif,system-ui,sans-serif;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent;}
#gz3-note .gz3-n-close:focus-visible{outline:2px solid #2b2418;outline-offset:2px;}
`;

export function createNoteReader(ui: HTMLElement): NoteReader {
  const root = document.createElement('div');
  root.id = 'gz3-note';
  const style = document.createElement('style');
  style.textContent = CSS;

  const paper = document.createElement('div');
  paper.className = 'gz3-n-paper';
  paper.setAttribute('role', 'dialog');
  paper.setAttribute('aria-modal', 'true');
  const title = document.createElement('h2');
  title.className = 'gz3-n-title';
  const body = document.createElement('div');
  body.className = 'gz3-n-body';
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'gz3-n-close';
  close.textContent = 'Close';
  paper.append(title, body, close);
  root.append(style, paper);
  ui.append(root);

  let open = false;

  const hide = (): void => {
    if (!open) return;
    open = false;
    root.classList.remove('gz3-n-open');
  };

  const onBackdrop = (e: Event): void => {
    // Only taps on the dimmed backdrop close it; taps inside the paper do not.
    if (e.target === root) hide();
  };
  const onClose = (): void => hide();
  const onKey = (e: KeyboardEvent): void => {
    if (!open) return;
    if (e.key === 'Escape' || e.code === 'KeyE') {
      e.preventDefault();
      hide();
    }
  };

  root.addEventListener('click', onBackdrop);
  close.addEventListener('click', onClose);
  window.addEventListener('keydown', onKey);

  return {
    show(t, b) {
      title.textContent = t;
      body.textContent = b;
      open = true;
      root.classList.add('gz3-n-open');
      body.scrollTop = 0;
    },
    hide,
    isOpen: () => open,
    dispose() {
      root.removeEventListener('click', onBackdrop);
      close.removeEventListener('click', onClose);
      window.removeEventListener('keydown', onKey);
      open = false;
      root.remove();
    },
  };
}
