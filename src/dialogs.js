// Modal dialogs: a double-bordered box with rounded buttons (the default one
// wears a thick ring), an optional one-line text field and an optional list.
// Enter presses the default button; Esc or ⌘. presses Cancel.
import { W, H, tw } from './gfx.js';
import { ICONS } from './icons.js';

const inside = (r, x, y) => r && x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h;
const ROW = 15;

export class Dialog {
  constructor(g, w, h) {
    Object.assign(this, { g, w, h, x: (W - w) >> 1, y: Math.max(40, ((H - h) >> 1) - 20), buttons: [], field: null, list: null, press: null, blink: 0 });
  }
  // place buttons right-aligned on the bottom row
  setButtons(bs) {
    const bw = Math.max(60, ...bs.map(b => tw(b.label) + 24)), bh = 20;
    this.buttons = bs.map((b, i) => ({ ...b, w: bw, h: bh, x: this.x + this.w - 18 - (bs.length - i) * (bw + 14) + 14, y: this.y + this.h - bh - 14 }));
  }
  get def() { return this.buttons.find(b => b.def); }
  get cancel() { return this.buttons.find(b => b.cancel); }
  finish(b) {
    if (b?.disabled?.()) return;
    this.wm.endDialog();
    b?.action?.(this.field?.value, this.list?.items[this.list.sel]);
  }

  // ---- input --------------------------------------------------------------
  down(x, y, info) {
    const b = this.buttons.find(b => inside(b, x, y));
    if (b) { if (!b.disabled?.()) this.press = { b, in: true }; return; }
    if (this.field && inside(this.field, x, y)) { this.field.all = false; return; }
    const l = this.list;
    if (l && inside(l, x, y)) {
      if (x >= l.x + l.w - 16) { this.scrollList(y < l.y + l.h / 2 ? -1 : 1); return; }
      const k = l.top + Math.floor((y - l.y - 1) / ROW);
      if (k < l.items.length) { l.sel = k; if (info.double) this.finish(this.def); }
      return;
    }
    if (!inside(this, x, y)) this.wm.env.beep();
  }
  move(x, y, down) { if (this.press && down) this.press.in = inside(this.press.b, x, y); }
  up() { const p = this.press; this.press = null; if (p?.in) this.finish(p.b); }
  wheel(d) { if (this.list) this.scrollList(d); }
  scrollList(d) {
    const l = this.list, rows = Math.floor((l.h - 2) / ROW);
    l.top = Math.max(0, Math.min(Math.max(0, l.items.length - rows), l.top + d));
  }
  key(e) {
    if (e.key === 'Enter') return this.finish(this.def);
    if (e.key === 'Escape') return this.cancel && this.finish(this.cancel);
    const l = this.list;
    if (l && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
      l.sel = Math.max(0, Math.min(l.items.length - 1, l.sel + (e.key === 'ArrowUp' ? -1 : 1)));
      const rows = Math.floor((l.h - 2) / ROW);
      if (l.sel < l.top) l.top = l.sel; if (l.sel >= l.top + rows) l.top = l.sel - rows + 1;
      return;
    }
    const f = this.field; if (!f) return;
    if (e.key === 'Backspace') f.value = f.all ? '' : f.value.slice(0, -1);
    else if (e.key.length === 1) f.value = (f.all ? '' : f.value) + e.key;
    else return;
    f.all = false;
    if (f.max) f.value = f.value.slice(0, f.max);
    this.blink = 0;
  }
  shortcut(e) { if (e.key === '.') { this.cancel && this.finish(this.cancel); return true; } return false; }
  onCopy(cut) { const f = this.field; if (!f) return null; const t = f.value; if (cut) { f.value = ''; f.all = false; } return t; }
  onPaste(t) { const f = this.field; if (!f) return; f.value = ((f.all ? '' : f.value) + t.split('\n')[0]).slice(0, f.max || 99); f.all = false; }
  tick() { this.blink = (this.blink + 1) % 12; return !!this.field; }

  // ---- drawing ------------------------------------------------------------
  drawFrame(g) {
    g.box(this.x, this.y, this.w, this.h);
    g.rect(this.x + 3, this.y + 3, this.w - 6, this.h - 6); g.rect(this.x + 4, this.y + 4, this.w - 8, this.h - 8);
    g.clip(this.x + 5, this.y + 5, this.w - 10, this.h - 10, () => this.draw(g));
    const f = this.field;
    if (f) {
      g.rect(f.x - 3, f.y - 3, f.w + 6, f.h + 6);
      g.text(f.value, f.x, f.y + 1, { bold: false });
      const end = f.x + tw(f.value, false);
      if (f.all && f.value) g.invert(f.x - 1, f.y, end - f.x + 1, f.h);
      else if (this.blink < 6) g.vline(end, f.y, f.h);
    }
    const l = this.list;
    if (l) {
      g.box(l.x, l.y, l.w, l.h);
      const rows = Math.floor((l.h - 2) / ROW);
      g.clip(l.x + 1, l.y + 1, l.w - 18, l.h - 2, () => l.items.slice(l.top, l.top + rows).forEach((it, i) => {
        const y = l.y + 1 + i * ROW;
        if (it.icon) g.icon(ICONS[it.icon], l.x + 4, y - 1);
        g.text(it.label, l.x + 24, y + 1, { bold: false });
        if (l.top + i === l.sel) g.invert(l.x + 1, y, l.w - 18, ROW);
      }));
      // a plain scroll strip: top half scrolls up, bottom half down
      const sx = l.x + l.w - 17;
      g.vline(sx, l.y, l.h);
      if (l.items.length > rows) {
        g.pat(sx + 1, l.y + 1, 15, l.h - 2, 'gray');
        g.box(sx, l.y, 17, 16); g.box(sx, l.y + l.h - 16, 17, 16);
        g.bitmap(['...#...', '..###..', '.#####.', '#######'], sx + 5, l.y + 6, { '#': 'k' });
        g.bitmap(['#######', '.#####.', '..###..', '...#...'], sx + 5, l.y + l.h - 10, { '#': 'k' });
        const th = l.y + 16 + Math.round((l.h - 48) * l.top / Math.max(1, l.items.length - rows));
        g.box(sx, th, 17, 16);
      }
    }
    for (const b of this.buttons) {
      const pressed = this.press?.b === b && this.press.in;
      g.roundRect(b.x, b.y, b.w, b.h, 6, 'k', 1, pressed ? 'k' : 'w');
      g.text(b.label, b.x + ((b.w - tw(b.label)) >> 1), b.y + 4, { col: pressed ? 'w' : 'k' });
      if (b.disabled?.()) g.dim(b.x + 2, b.y + 2, b.w - 4, b.h - 4);
      if (b.def) g.roundRect(b.x - 4, b.y - 4, b.w + 8, b.h + 8, 9, 'k', 3);
    }
  }
  draw() {}

  // A question with a one-line text field.
  static prompt(g, label, value, onOK, okLabel = 'OK') {
    const d = new Dialog(g, 320, 118);
    d.label = g.wrap(label, 280, true);
    d.field = { x: d.x + 22, y: d.y + 18 + d.label.length * 14 + 8, w: 276, h: 13, value, all: true, max: 31 };
    d.setButtons([{ label: 'Cancel', cancel: true }, { label: okLabel, def: true, action: v => onOK(v.trim()) }]);
    d.draw = g => d.label.forEach((l, i) => g.text(l, d.x + 18, d.y + 14 + i * 14));
    return d;
  }
  // Pick one item from a list: items [{label, icon, ...}], onOK(item).
  static picker(g, label, items, onOK, okLabel = 'Open') {
    const d = new Dialog(g, 340, 200);
    d.list = { x: d.x + 18, y: d.y + 34, w: 200, h: 2 + 9 * ROW, items, sel: 0, top: 0 };
    d.buttons = [];
    const bw = 80;
    d.buttons = [
      { label: okLabel, def: true, disabled: () => !items.length, action: (_, it) => onOK(it), x: d.x + d.w - bw - 22, y: d.y + 60, w: bw, h: 20 },
      { label: 'Cancel', cancel: true, x: d.x + d.w - bw - 22, y: d.y + 100, w: bw, h: 20 },
    ];
    d.draw = g => {
      g.text(label, d.x + 18, d.y + 14);
      if (!items.length) g.text('(nothing to open yet)', d.x + 26, d.y + 40, { bold: false });
    };
    return d;
  }
}

export class Alert extends Dialog {
  constructor(g, lines, buttons = [{ label: 'OK', def: true }], icon = 'say') {
    const msg = Array.isArray(lines) ? lines.join('\n') : lines;
    const wrapped = g.wrap(msg, 300 - 80, true);
    super(g, 300, Math.max(64, 18 + wrapped.length * 14) + 44);
    Object.assign(this, { lines: wrapped, icon });
    this.setButtons(buttons);
  }
  draw(g) {
    g.icon(ICONS[this.icon] ?? ICONS.say, this.x + 18, this.y + 16, 2);
    this.lines.forEach((l, i) => g.text(l, this.x + 62, this.y + 18 + i * 14));
  }
}
