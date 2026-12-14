// Note Pad (desk accessory): eight pages of plain text that keep themselves.
// Click the turned-up corner to go to the next page; the line above it goes back.
import { Editor } from '../editor.js';
import { daMenus } from './da.js';

const KEY = 'hello1984.notepad.v1', PAGES = 8;
const FIRST = 'This is the Note Pad.\n\nWhat you type here stays here, on eight pages, until you change it. Click the corner below to turn the page.';

export class NotePad {
  title = 'Note Pad';
  static size = { w: 220, h: 190 };
  constructor() {
    let pages;
    try { pages = JSON.parse(localStorage.getItem(KEY)); } catch { pages = null; }
    this.pages = Array.isArray(pages) && pages.length === PAGES ? pages : [FIRST, ...Array(PAGES - 1).fill('')];
    this.page = 0;
    this.ed = new Editor(); this.ed.setText(this.pages[0]); this.ed.setCaret(this.ed.chars.length - 1);
  }
  get menus() { return daMenus(this); }
  keep() { this.pages[this.page] = this.ed.getText(); try { localStorage.setItem(KEY, JSON.stringify(this.pages)); } catch { /* full */ } }
  turn(d) {
    this.keep();
    this.page = (this.page + d + PAGES) % PAGES;
    this.ed = new Editor(); this.ed.setText(this.pages[this.page]); this.ed.setCaret(this.ed.chars.length - 1);
    this.wm.dirty = true;
  }
  canUndo() { return this.ed.undos.length > 0; }
  undo() { this.ed.undo(); this.keep(); }
  canCopy() { return this.ed.hasSel; }
  canPaste() { return this.wm.clip?.kind === 'text'; }
  menuCopy(cut) {
    const t = this.ed.selectedText();
    this.wm.setClip({ kind: 'text', text: t }); navigator.clipboard?.writeText(t).catch(() => {});
    if (cut) { this.ed.cut(); this.keep(); }
    this.wm.dirty = true; return t;
  }
  menuPaste() { this.ed.paste(this.wm.clip.text); this.keep(); }
  clear() { this.ed.backspace(); this.keep(); }
  onCopy(cut) { return this.ed.hasSel ? this.menuCopy(cut) : null; }
  onPaste(t) { this.ed.paste(t); this.keep(); }
  get textW() { return this.win.w - 2 - 20; }
  cursor(x, y) { return y < this.win.h - 20 - 22 ? 'ibeam' : 'arrow'; }
  onMouse(type, x, y, info) {
    const h = this.win.h - 20;
    if (type === 'down' && y > h - 22) {
      // below the fold's diagonal: next page; above it: back one
      if (x < 22) this.turn(y - (h - 22) > x ? 1 : -1);
      return;
    }
    if (type === 'up') { this.drag = false; return; }
    if (type === 'down') this.drag = true;
    if (!this.drag) return;
    const i = this.ed.hit(x - 10, y - 8, this.textW);
    if (type === 'down' && info.double) this.ed.selectWord(i); else this.ed.setCaret(i, type === 'move' || info.shift);
    this.wm.dirty = true;
  }
  onKey(e) { if (!this.ed.key(e, this.textW)) return false; this.keep(); return true; }
  tick() { return this.wm.front === this.win && this.ed.tick(); }
  draw(g, c, active) {
    g.fill(c.x, c.y, c.w, c.h, 'w');
    // ruled lines, like a pad
    for (let y = c.y + 8 + 13; y < c.y + c.h - 24; y += 14) for (let x = c.x + 4; x < c.x + c.w - 4; x += 2) g.fill(x, y, 1, 1);
    g.clip(c.x, c.y, c.w, c.h - 24, () => this.ed.draw(g, c.x + 10, c.y + 8, this.textW, c.h - 30, 0, { caret: active, sel: active }));
    // the page number and the turned-up corner
    const by = c.y + c.h - 22;
    g.hline(c.x, by, c.w);
    g.center(String(this.page + 1), c.x, c.w, by + 6, { bold: false });
    g.fill(c.x, by + 1, 21, 21, 'w');
    for (let j = 0; j < 21; j++) for (let i = 0; i < j; i++) if (((i + j) & 1) === 0) g.fill(c.x + i, by + 1 + j, 1, 1);
    g.line(c.x, by, c.x + 21, by + 21);
    g.vline(c.x + 21, by, 22);
  }
}
