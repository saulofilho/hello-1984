// Write — a word processor: styles (bold, italic, underline, large), four
// alignments set from the ruler, pictures pasted in from Paint, and text
// documents opened as plain text (saved back as text while they stay plain).
import { Doc } from '../doc.js';
import { Editor } from '../editor.js';
import { WRITE_HEADER } from '../samples.js';

const RULER = 24, MARGIN = 14;
const ALIGNS = ['left', 'center', 'right', 'justify'];
// alignment glyphs for the ruler boxes, drawn for this project
const AL = {
  left: ['#######.', '........', '#####...', '........', '######..', '........', '####....'],
  center: ['#######.', '........', '.#####..', '........', '######..', '........', '..###...'],
  right: ['#######.', '........', '..#####.', '........', '.######.', '........', '...####.'],
  justify: ['#######.', '........', '#######.', '........', '#######.', '........', '#######.'],
};

export class Write extends Doc {
  appId = 'write'; kind = 'write'; opens = ['write', 'text'];
  bars = 'v'; minW = 220; minH = 120;
  constructor(path) {
    super();
    this.ed = new Editor({ rich: true });
    this.sy = 0; this.srcKind = 'write';
    if (path) this.load(path);
  }
  serialize() {
    if (this.srcKind === 'text' && this.ed.plain) return { kind: 'text', data: this.ed.getText() };
    return { kind: 'write', data: `${WRITE_HEADER}\n${JSON.stringify({ paras: this.ed.getParas() })}` };
  }
  deserialize(data, kind) {
    this.srcKind = kind;
    if (kind === 'text') { this.ed.setText(data); return; }
    const nl = data.indexOf('\n');
    if (data.slice(0, nl) !== WRITE_HEADER) throw new SyntaxError('not a Write document');
    this.ed.setParas(JSON.parse(data.slice(nl + 1)).paras);
  }
  reset() { this.ed = new Editor({ rich: true }); this.sy = 0; }

  // ---- geometry ---------------------------------------------------------------
  get client() { return this.wm.chrome(this.win).client; }
  get textW() { return Math.max(40, this.client.w - 2 * MARGIN); }
  get viewH() { return this.client.h - RULER; }
  scrollV() { return { pos: this.sy, max: Math.max(0, this.ed.height(this.textW) + 16 - this.viewH), page: Math.max(14, this.viewH - 20), unit: 14 }; }
  scrollTo(p) { this.sy = p; this.wm.dirty = true; }
  resize() { if (this.win) this.sy = Math.min(this.sy, this.scrollV().max); }
  reveal() {
    const b = this.ed.caretBox(this.textW), top = b.y + 6;
    if (top < this.sy) this.sy = Math.max(0, top - 6);
    else if (top + b.h > this.sy + this.viewH - 6) this.sy = top + b.h - this.viewH + 10;
    this.sy = Math.min(this.sy, this.scrollV().max);
  }
  cursor(x, y) { return y >= RULER ? 'ibeam' : 'arrow'; }

  // ---- menus ------------------------------------------------------------------
  get menus() {
    const ed = this.ed, sel = ed.hasSel;
    const style = (label, f, k) => ({ label, key: k, check: ed.hasStyle(f), style: { bold: f === 'b' }, action: () => this.edit(() => ed.toggleStyle(f)) });
    return [
      { label: 'File', items: () => this.fileItems() },
      { label: 'Edit', items: () => [
        { label: 'Undo', key: 'Z', disabled: !ed.undos.length, action: () => this.edit(() => ed.undo()) },
        '-',
        { label: 'Cut', key: 'X', disabled: !sel, action: () => this.clipOut(true) },
        { label: 'Copy', key: 'C', disabled: !sel, action: () => this.clipOut(false) },
        { label: 'Paste', key: 'V', disabled: !this.wm.clip, action: () => this.clipIn() },
        { label: 'Clear', disabled: !sel, action: () => this.edit(() => ed.backspace()) },
        '-',
        { label: 'Select All', key: 'A', action: () => { ed.selectAll(); this.wm.dirty = true; } },
        { label: 'Show Clipboard', action: () => this.wm.env.showClipboard() },
      ] },
      { label: 'Style', items: () => [
        { label: 'Plain Text', key: 'P', check: !['b', 'i', 'u', 'L'].some(f => ed.hasStyle(f)), action: () => this.edit(() => ed.plainText()) },
        style('Bold', 'b', 'B'), style('Italic', 'i'), style('Underline', 'u', 'U'),
        '-',
        style('Large', 'L'),
      ] },
      { label: 'Format', items: () => ALIGNS.map(a => ({ label: `Align ${a[0].toUpperCase()}${a.slice(1)}`, check: ed.align === a, action: () => this.edit(() => ed.setAlign(a)) })) },
    ];
  }
  edit(fn) { fn(); this.dirty = true; this.reveal(); this.wm.dirty = true; }

  // ---- clipboard ----------------------------------------------------------------
  clipOut(cut) {
    const pic = this.ed.selectedPic(), text = this.ed.selectedText();
    this.wm.setClip(pic ? { kind: 'pict', pic, text: '' } : { kind: 'text', text });
    if (!pic) navigator.clipboard?.writeText(text).catch(() => {});
    if (cut) this.edit(() => this.ed.cut());
    return pic ? '' : text;
  }
  clipIn() {
    const c = this.wm.clip; if (!c) return;
    this.edit(() => (c.kind === 'pict' ? this.ed.pastePic(c.pic) : this.ed.paste(c.text)));
  }
  onCopy(cut) { return this.ed.hasSel ? this.clipOut(cut) : null; }
  onPaste() { this.clipIn(); }

  // ---- input --------------------------------------------------------------------
  onMouse(type, x, y, info) {
    if (type === 'down' && y < RULER) {
      const k = Math.floor((x - MARGIN) / 20);
      if (k >= 0 && k < 4 && x - MARGIN - k * 20 < 16) this.edit(() => this.ed.setAlign(ALIGNS[k]));
      return;
    }
    if (type === 'up') { this.drag = false; return; }
    if (type === 'down') this.drag = true;
    if (!this.drag) return;
    const i = this.ed.hit(x - MARGIN, y - RULER - 6 + this.sy, this.textW);
    if (type === 'down' && info.double) this.ed.selectWord(i);
    else this.ed.setCaret(i, type === 'move' || info.shift);
    this.ed.pickUpStyle();
    this.wm.dirty = true;
  }
  onKey(e) {
    if (e.key === 'Escape') return false;
    const before = this.ed.ver;
    if (!this.ed.key(e, this.textW)) return false;
    if (this.ed.ver !== before) this.dirty = true;
    this.reveal();
    return true;
  }
  tick() { return this.wm.front === this.win && this.ed.tick(); }

  // ---- drawing ------------------------------------------------------------------
  draw(g, c, active) {
    g.fill(c.x, c.y, c.w, c.h, 'w');
    // the ruler: alignment boxes and a scale in quarter steps
    ALIGNS.forEach((a, k) => {
      const x = c.x + MARGIN + k * 20, on = this.ed.align === a;
      g.fill(x, c.y + 4, 16, 14, on ? 'k' : 'w'); g.rect(x, c.y + 4, 16, 14);
      g.bitmap(AL[a], x + 4, c.y + 7, { '#': on ? 'w' : 'k' });
    });
    const sx = c.x + MARGIN + 90;
    for (let x = 0; sx + x < c.x + c.w - 8; x += 8) g.vline(sx + x, c.y + (x % 32 === 0 ? 8 : 13), x % 32 === 0 ? 10 : 5);
    g.hline(sx, c.y + 18, c.x + c.w - 8 - sx);
    g.hline(c.x, c.y + RULER - 1, c.w);
    g.clip(c.x, c.y + RULER, c.w, c.h - RULER, () =>
      this.ed.draw(g, c.x + MARGIN, c.y + RULER + 6, this.textW, c.h - RULER, this.sy, { caret: active, sel: active }));
  }
}
