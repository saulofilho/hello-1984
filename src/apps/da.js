// What desk accessories share: a small File menu and an Edit menu that
// talks to whatever the accessory can cut, copy and paste.
export function daMenus(app) {
  return [
    { label: 'File', items: () => [{ label: 'Close', action: () => app.wm.close(app.win) }] },
    { label: 'Edit', items: () => [
      { label: 'Undo', key: 'Z', disabled: !app.canUndo?.(), action: () => { app.undo(); app.wm.dirty = true; } },
      '-',
      { label: 'Cut', key: 'X', disabled: !app.canCopy?.(), action: () => app.menuCopy(true) },
      { label: 'Copy', key: 'C', disabled: !app.canCopy?.(), action: () => app.menuCopy(false) },
      { label: 'Paste', key: 'V', disabled: !app.canPaste?.(), action: () => { app.menuPaste(); app.wm.dirty = true; } },
      { label: 'Clear', disabled: !app.canCopy?.() || !app.clear, action: () => { app.clear(); app.wm.dirty = true; } },
      '-',
      { label: 'Show Clipboard', action: () => app.wm.env.showClipboard() },
    ] },
  ];
}
// The press-and-release dance for a button inside a window.
export class Presser {
  constructor() { this.hit = null; this.in = false; }
  down(b) { this.hit = b; this.in = !!b; }
  move(b) { this.in = b === this.hit; }
  up(b) { const h = this.hit; this.hit = null; this.in = false; return b === h ? h : null; }
  pressed(b) { return this.hit === b && this.in; }
}
