// Read Me: a text window that scrolls and grows. The first window to use
// the scroll bar and the grow box.
const TEXT = `Hello.

This is Hello 1984, an ode to the first desk you could point at: one menu bar at the top of the screen, windows that sit on top of each other like paper, and a pointer that goes where your hand goes.

Try this:
• Drag a window by its striped title bar. It moves when you let go, as it did then.
• Click a window behind to bring it to the front.
• Drag the box at the bottom right to grow or shrink a window.
• Click the small box at the left of the title bar to close a window.
• Press on a menu title and slide down; let go on a command.
• The sprout menu at the far left holds the desk accessories. Wallpaper changes the room around this screen.

Inside the screen there is no colour, only black, white and patterns of the two. Outside it, the same icons are pressed into the wall, one tint at a time.

Nothing here is copied from the machine it honours: the letters, the pictures and these words were all made for this project.`;

export class ReadMe {
  title = 'Read Me';
  bars = 'v';
  minW = 160; minH = 90;
  pos = 0; lines = []; width = 0;
  layout(w) { if (w !== this.width) { this.width = w; this.lines = this.wm.g.wrap(TEXT, w - 16, false); } }
  get page() { return Math.max(1, Math.floor((this.win.h - 24) / 14) - 1); }
  scrollV() { this.layout(this.wm.chrome(this.win).client.w); return { pos: this.pos, max: Math.max(0, this.lines.length - this.page), page: this.page }; }
  scrollTo(p) { this.pos = p; this.wm.dirty = true; }
  resize() { this.pos = Math.min(this.pos, this.scrollV().max); }
  draw(g, c) {
    this.layout(c.w);
    g.fill(c.x, c.y, c.w, c.h, 'w');
    this.lines.slice(this.pos, this.pos + this.page + 2).forEach((l, i) => g.text(l, c.x + 8, c.y + 4 + i * 14, { bold: false }));
  }
  onKey(e) {
    const s = this.scrollV(), d = { ArrowUp: -1, ArrowDown: 1, PageUp: -s.page, PageDown: s.page }[e.key];
    if (!d) return false;
    this.scrollTo(Math.max(0, Math.min(s.max, this.pos + d)));
    return true;
  }
}
