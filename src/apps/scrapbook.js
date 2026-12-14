// Scrapbook (desk accessory): pages of saved text and pictures. Copy takes
// the page to the Clipboard, Cut takes it out, Paste adds the Clipboard as
// a new page here.
import { daMenus, Presser } from './da.js';
import { picCanvas } from '../editor.js';
import { Bitmap } from '../bitmap.js';
import { ICONS } from '../icons.js';

const KEY = 'hello1984.scrapbook.v1';
function iconPic(name, k = 4) {
  const b = new Bitmap(16 * k, 16 * k);
  ICONS[name].forEach((r, y) => [...r].forEach((c, x) => { if (c === '#') b.box(x * k, y * k, k, k, () => 1); }));
  return { w: b.w, h: b.h, data: b.pack() };
}
const FIRST = () => [
  { kind: 'text', text: 'The Scrapbook keeps things you want to use again: a few words, a picture. Copy a page to take it with you; Paste adds whatever you copied as a new page.' },
  { kind: 'pict', pic: iconPic('sprout') },
  { kind: 'text', text: 'One bit per pixel.\nTwo colours.\nAs many patterns as you can draw.' },
  { kind: 'pict', pic: iconPic('cup', 3) },
];

export class Scrapbook {
  title = 'Scrapbook';
  static size = { w: 260, h: 19 + 170 };
  constructor() {
    try { this.pages = JSON.parse(localStorage.getItem(KEY)); } catch { this.pages = null; }
    if (!Array.isArray(this.pages)) this.pages = FIRST();
    this.i = 0; this.p = new Presser(); this.undoPage = null;
  }
  get menus() { return daMenus(this); }
  keep() { try { localStorage.setItem(KEY, JSON.stringify(this.pages)); } catch { this.wm.alert('The Scrapbook is full.'); } }
  get page() { return this.pages[this.i]; }
  canCopy() { return !!this.page; }
  canPaste() { return !!this.wm.clip; }
  canUndo() { return !!this.undoPage; }
  undo() { if (this.undoPage) { this.pages.splice(this.undoPage.i, 0, this.undoPage.page); this.i = this.undoPage.i; this.undoPage = null; this.keep(); } }
  menuCopy(cut) {
    const pg = this.page; if (!pg) return null;
    this.wm.setClip(pg.kind === 'pict' ? { kind: 'pict', pic: pg.pic, text: '' } : { kind: 'text', text: pg.text });
    if (pg.kind === 'text') navigator.clipboard?.writeText(pg.text).catch(() => {});
    if (cut) { this.undoPage = { i: this.i, page: pg }; this.pages.splice(this.i, 1); this.i = Math.min(this.i, Math.max(0, this.pages.length - 1)); this.keep(); }
    this.wm.dirty = true;
    return pg.kind === 'text' ? pg.text : '';
  }
  menuPaste() {
    const c = this.wm.clip; if (!c) return;
    this.pages.splice(this.i, 0, c.kind === 'pict' ? { kind: 'pict', pic: c.pic } : { kind: 'text', text: c.text });
    this.keep();
  }
  clear() { this.menuCopy(true); }
  onCopy(cut) { return this.menuCopy(cut); }
  onPaste() { this.menuPaste(); this.wm.dirty = true; }
  onMouse(type, x, y) {
    const h = this.win.h - 20, k = y > h - 20 ? (x < 22 ? 'prev' : x > this.win.w - 24 ? 'next' : null) : null;
    if (type === 'down') this.p.down(k); else if (type === 'move') this.p.move(k);
    else {
      const b = this.p.up(k), n = this.pages.length;
      if (b && n) this.i = (this.i + (b === 'next' ? 1 : -1) + n) % n;
    }
    this.wm.dirty = true;
  }
  onKey(e) {
    const n = this.pages.length; if (!n) return false;
    if (e.key === 'ArrowRight') this.i = (this.i + 1) % n; else if (e.key === 'ArrowLeft') this.i = (this.i + n - 1) % n; else return false;
    return true;
  }
  draw(g, c) {
    g.fill(c.x, c.y, c.w, c.h, 'w');
    const pg = this.page, ah = c.h - 20;
    g.clip(c.x, c.y, c.w, ah, () => {
      if (!pg) { g.center('The Scrapbook is empty.', c.x, c.w, c.y + ah / 2 - 6, { bold: false }); return; }
      if (pg.kind === 'pict') {
        const cv = picCanvas(pg.pic), s = Math.min(1, (c.w - 16) / pg.pic.w, (ah - 16) / pg.pic.h);
        const w = Math.floor(pg.pic.w * s), h = Math.floor(pg.pic.h * s);
        g.g.drawImage(cv, c.x + ((c.w - w) >> 1), c.y + ((ah - h) >> 1), w, h);
      } else {
        const lines = g.wrap(pg.text, c.w - 24, false), top = c.y + Math.max(8, (ah - lines.length * 14) >> 1);
        lines.forEach((l, i) => g.center(l, c.x, c.w, top + i * 14, { bold: false }));
      }
    });
    // the strip: page count between two arrows
    const y = c.y + ah;
    g.hline(c.x, y, c.w);
    const n = this.pages.length;
    g.center(n ? `${this.i + 1} of ${n}` : '0 of 0', c.x, c.w, y + 4, { bold: false });
    g.text(pg ? (pg.kind === 'pict' ? 'picture' : 'text') : '', c.x + 28, y + 4, { bold: false });
    const L = ['...#', '..##', '.###', '####', '.###', '..##', '...#'], R = L.map(r => [...r].reverse().join(''));
    g.bitmap(L, c.x + 8, y + 6, { '#': 'k' }); g.bitmap(R, c.x + c.w - 14, y + 6, { '#': 'k' });
    if (this.p.pressed('prev')) g.invert(c.x + 1, y + 1, 20, 18);
    if (this.p.pressed('next')) g.invert(c.x + c.w - 22, y + 1, 21, 18);
  }
}
