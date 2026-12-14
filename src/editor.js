// The text engine behind Write, Note Pad, Scrapbook and Key Caps.
// The document is an array of characters, each with its own style
// ('b' bold, 'i' italic, 'u' underline, 'L' large). Every paragraph ends in
// a '\n' that carries the paragraph's alignment; the last one can never be
// deleted. A picture is one character that holds a 1-bit bitmap.
import { adv } from './font.js';
import { Bitmap } from './bitmap.js';

const PIC = '￼';
const isWord = c => /[\p{L}\p{N}'’_-]/u.test(c);
export const picCanvas = pic => {
  if (pic._cv) return pic._cv;
  const bm = Bitmap.unpack(pic.w, pic.h, pic.data), c = document.createElement('canvas');
  c.width = pic.w; c.height = pic.h;
  const g = c.getContext('2d'), img = g.createImageData(pic.w, pic.h);
  for (let i = 0; i < bm.a.length; i++) { const v = bm.a[i] ? 0 : 255; img.data.set([v, v, v, 255], i * 4); }
  g.putImageData(img, 0, 0);
  Object.defineProperty(pic, '_cv', { value: c, enumerable: false });
  return c;
};

export class Editor {
  constructor({ rich = false } = {}) {
    Object.assign(this, { rich, chars: [{ c: '\n', a: 'left' }], caret: 0, anchor: 0, typing: '', undos: [], redo: null, ver: 0, cache: null, blink: 0, goalX: null, grouping: false });
  }

  // ---- content --------------------------------------------------------------
  setText(t) {
    this.chars = [...t.replace(/\r/g, '')].map(c => (c === '\n' ? { c, a: 'left' } : { c, s: '' })).concat({ c: '\n', a: 'left' });
    this.reset();
  }
  getText() { return this.chars.slice(0, -1).map(ch => (ch.pic ? '' : ch.c)).join(''); }
  setParas(paras) {
    const out = [];
    for (const p of paras) {
      for (const r of p.runs ?? []) {
        if (r.pic) out.push({ c: PIC, s: '', pic: { ...r.pic } });
        else for (const c of r.t) out.push({ c, s: r.s ?? '' });
      }
      out.push({ c: '\n', a: p.align ?? 'left' });
    }
    this.chars = out.length ? out : [{ c: '\n', a: 'left' }];
    this.reset();
  }
  getParas() {
    const paras = []; let runs = [];
    for (const ch of this.chars) {
      if (ch.c === '\n') { paras.push({ align: ch.a, runs: runs.length ? runs : [{ t: '' }] }); runs = []; continue; }
      if (ch.pic) { runs.push({ pic: { w: ch.pic.w, h: ch.pic.h, data: ch.pic.data } }); continue; }
      const last = runs.at(-1);
      if (last && !last.pic && (last.s ?? '') === ch.s) last.t += ch.c; else runs.push(ch.s ? { t: ch.c, s: ch.s } : { t: ch.c });
    }
    return paras;
  }
  get plain() { return this.chars.every(ch => !ch.pic && !(ch.s ?? '') && (ch.c !== '\n' || ch.a === 'left')); }
  reset() { this.caret = this.anchor = 0; this.undos = []; this.typing = ''; this.changed(); }
  changed() { this.ver++; this.cache = null; this.blink = 0; }

  // ---- geometry -------------------------------------------------------------
  scale(ch) { return (ch.s ?? '').includes('L') ? 2 : 1; }
  width(ch) { return ch.pic ? ch.pic.w : ch.c === '\n' ? 0 : adv(ch.c, (ch.s ?? '').includes('b')) * this.scale(ch); }
  asc(ch) { return ch.pic ? ch.pic.h + 3 : 10 * this.scale(ch); }
  desc(ch) { return ch.pic ? 3 : 4 * this.scale(ch); }
  layout(width) {
    if (this.cache?.width === width) return this.cache.lines;
    const L = [], C = this.chars;
    let y = 0, s = 0;
    while (s < C.length) {
      let e = s; while (C[e].c !== '\n') e++;              // paragraph [s, e), C[e] is its '\n'
      const align = C[e].a;
      let i = s;
      do {
        let x = 0, j = i, brk = -1;
        while (j < e) {
          const w = this.width(C[j]);
          if (x + w > width && j > i) break;
          x += w; if (C[j].c === ' ') brk = j + 1; j++;
        }
        if (j < e && brk > i) j = brk;                       // wrap after the last space
        const last = j >= e;
        const line = { s: i, e: j, nl: last ? e : -1, y, align };
        // heights: tallest thing on the line (an empty line borrows the '\n''s neighbour)
        let A = 0, D = 0;
        const probe = j > i ? C.slice(i, j) : [C[Math.max(0, i - 1)]?.c === '\n' || i === 0 ? { c: 'x', s: this.typing } : C[i - 1]];
        for (const ch of probe) { A = Math.max(A, this.asc(ch)); D = Math.max(D, this.desc(ch)); }
        line.base = A; line.h = A + D;
        let lw = 0, trail = 0, spaces = 0;
        for (let k = i; k < j; k++) lw += this.width(C[k]);
        for (let k = j - 1; k >= i && C[k].c === ' '; k--) trail += this.width(C[k]);
        for (let k = i; k < j - (trail ? 1 : 0); k++) if (C[k].c === ' ') spaces++;
        const free = width - (lw - trail);
        line.x0 = align === 'center' ? Math.max(0, free >> 1) : align === 'right' ? Math.max(0, free) : 0;
        line.extra = align === 'justify' && !last && spaces ? free / spaces : 0;
        L.push(line);
        y += line.h; i = j;
      } while (i < e);
      s = e + 1;
    }
    this.cache = { width, lines: L, h: y };
    return L;
  }
  height(width) { this.layout(width); return this.cache.h; }
  lineOf(i, width) {
    const L = this.layout(width);
    for (let k = 0; k < L.length; k++) if (i < L[k].e || (i === L[k].e && (L[k].nl === i || k === L.length - 1))) return k;
    return L.length - 1;
  }
  xOf(line, i) {
    let x = line.x0;
    for (let k = line.s; k < i && k < line.e; k++) x += this.width(this.chars[k]) + (this.chars[k].c === ' ' ? line.extra : 0);
    return Math.round(x);
  }
  hit(x, y, width) {
    const L = this.layout(width);
    let line = L.find(l => y < l.y + l.h) ?? L.at(-1);
    if (y < 0) line = L[0];
    let best = line.s, bx = Infinity;
    const end = line.nl >= 0 ? line.nl : Math.max(line.s, line.e - 1);
    for (let i = line.s; i <= end; i++) {
      const d = Math.abs(this.xOf(line, i) - x);
      if (d < bx) { bx = d; best = i; }
    }
    return best;
  }

  // ---- selection --------------------------------------------------------------
  get selA() { return Math.min(this.caret, this.anchor); }
  get selB() { return Math.max(this.caret, this.anchor); }
  get hasSel() { return this.caret !== this.anchor; }
  setCaret(i, extend = false) {
    this.caret = Math.max(0, Math.min(this.chars.length - 1, i));
    if (!extend) this.anchor = this.caret;
    this.blink = 0; this.grouping = false;
  }
  selectAll() { this.anchor = 0; this.caret = this.chars.length - 1; }
  selectWord(i) {
    const C = this.chars; let a = i, b = i;
    if (!isWord(C[i]?.c ?? '')) { this.anchor = i; this.caret = Math.min(i + 1, C.length - 1); return; }
    while (a > 0 && isWord(C[a - 1].c)) a--;
    while (b < C.length - 1 && isWord(C[b].c)) b++;
    this.anchor = a; this.caret = b;
  }

  // ---- editing ----------------------------------------------------------------
  snapshot(group = false) {
    if (group && this.grouping) return;
    this.undos.push({ chars: this.chars.map(c => ({ ...c })), caret: this.caret, anchor: this.anchor });
    if (this.undos.length > 50) this.undos.shift();
    this.grouping = group;
  }
  undo() {
    const u = this.undos.pop(); if (!u) return false;
    Object.assign(this, { chars: u.chars, caret: u.caret, anchor: u.anchor, grouping: false });
    this.changed(); return true;
  }
  paraEnd(i) { while (this.chars[i].c !== '\n') i++; return i; }
  removeSel() {
    if (!this.hasSel) return;
    const a = this.selA, b = Math.min(this.selB, this.chars.length - 1);
    // deleting a '\n' joins paragraphs: the later paragraph's alignment survives
    this.chars.splice(a, b - a);
    this.caret = this.anchor = a;
  }
  insert(items) {
    this.removeSel();
    const align = this.chars[this.paraEnd(this.caret)].a;
    const add = items.map(it => (typeof it === 'string' ? (it === '\n' ? { c: '\n', a: align } : { c: it, s: this.rich ? this.typing : '' }) : it));
    this.chars.splice(this.caret, 0, ...add);
    this.caret = this.anchor = this.caret + add.length;
    this.changed();
  }
  type(t) { this.snapshot(true); this.insert([...t]); this.grouping = true; }
  paste(t) { this.snapshot(); this.insert([...t.replace(/\r/g, '')]); }
  pastePic(pic) { this.snapshot(); this.insert([{ c: PIC, s: '', pic }]); }
  backspace(fwd = false) {
    this.snapshot(true);
    if (!this.hasSel) {
      if (fwd) { if (this.caret >= this.chars.length - 1) return; this.anchor = this.caret + 1; }
      else { if (this.caret === 0) return; this.anchor = this.caret - 1; }
    }
    this.removeSel(); this.changed(); this.grouping = true;
  }
  selectedText() { return this.chars.slice(this.selA, this.selB).map(c => (c.pic ? '' : c.c)).join(''); }
  selectedPic() { const s = this.chars.slice(this.selA, this.selB).filter(c => c.c !== '\n'); return s.length === 1 && s[0].pic ? s[0].pic : null; }
  cut() { if (!this.hasSel) return ''; const t = this.selectedText(); this.snapshot(); this.removeSel(); this.changed(); return t; }

  // styles: on a selection, toggle for all; otherwise, for what you type next
  hasStyle(f) {
    if (!this.hasSel) return this.typing.includes(f);
    const r = this.chars.slice(this.selA, this.selB).filter(c => c.c !== '\n' && !c.pic);
    return r.length > 0 && r.every(c => (c.s ?? '').includes(f));
  }
  toggleStyle(f) {
    const on = !this.hasStyle(f), set = s => (on ? (s.includes(f) ? s : s + f) : s.replace(f, ''));
    if (!this.hasSel) { this.typing = set(this.typing); return; }
    this.snapshot();
    for (let i = this.selA; i < this.selB; i++) if (this.chars[i].c !== '\n' && !this.chars[i].pic) this.chars[i].s = set(this.chars[i].s ?? '');
    this.changed();
  }
  plainText() {
    if (!this.hasSel) { this.typing = ''; return; }
    this.snapshot();
    for (let i = this.selA; i < this.selB; i++) if (this.chars[i].c !== '\n') this.chars[i].s = '';
    this.changed();
  }
  get align() { return this.chars[this.paraEnd(this.selA)].a; }
  setAlign(a) {
    this.snapshot();
    const last = this.paraEnd(this.selB > this.selA ? this.selB - 1 : this.selA);
    for (let i = this.paraEnd(this.selA); i <= last; i = this.paraEnd(i + 1)) { this.chars[i].a = a; if (i === this.chars.length - 1) break; }
    this.changed();
  }
  // the typing style follows the character before the caret
  pickUpStyle() { const p = this.chars[this.caret - 1]; if (this.rich) this.typing = p && p.c !== '\n' && !p.pic ? p.s ?? '' : this.typing; }

  // ---- keys -------------------------------------------------------------------
  key(e, width) {
    const sh = e.shiftKey;
    const vert = d => {
      const L = this.layout(width), k = this.lineOf(this.caret, width), n = k + d;
      if (this.goalX == null) this.goalX = this.xOf(L[k], this.caret);
      if (n < 0) return this.setCaret(0, sh);
      if (n >= L.length) return this.setCaret(this.chars.length - 1, sh);
      const g = this.goalX; this.setCaret(this.hit(g, L[n].y + 1, width), sh); this.goalX = g;
    };
    switch (e.key) {
      case 'ArrowLeft': this.setCaret(this.hasSel && !sh ? this.selA : this.caret - 1, sh); break;
      case 'ArrowRight': this.setCaret(this.hasSel && !sh ? this.selB : this.caret + 1, sh); break;
      case 'ArrowUp': vert(-1); return true;
      case 'ArrowDown': vert(1); return true;
      case 'Home': { const L = this.layout(width); this.setCaret(L[this.lineOf(this.caret, width)].s, sh); break; }
      case 'End': { const L = this.layout(width), l = L[this.lineOf(this.caret, width)]; this.setCaret(l.nl >= 0 ? l.nl : l.e, sh); break; }
      case 'Backspace': this.backspace(false); break;
      case 'Delete': this.backspace(true); break;
      case 'Enter': this.snapshot(); this.insert(['\n']); break;
      case 'Tab': this.type('    '); break;
      default:
        if (e.key.length === 1) { this.type(e.key); break; }
        return false;
    }
    this.goalX = null;
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) this.pickUpStyle();
    else if (!this.hasSel) this.pickUpStyle();
    return true;
  }

  // ---- drawing ----------------------------------------------------------------
  // Draw lines from content y = top, into a box at (x, y) of size w × h.
  draw(g, x, y, w, h, top, { caret = true, sel = true } = {}) {
    const L = this.layout(w), C = this.chars;
    for (const l of L) {
      if (l.y + l.h < top || l.y > top + h) continue;
      const ly = y + l.y - top;
      let cx = x + l.x0;
      for (let k = l.s; k < l.e; k++) {
        const ch = C[k];
        if (ch.pic) g.g.drawImage(picCanvas(ch.pic), Math.round(cx), ly + l.base - ch.pic.h - 1);
        else if (ch.c !== ' ' || (ch.s ?? '').includes('u')) {
          const st = ch.s ?? '', sc = this.scale(ch);
          g.styled(ch.c, Math.round(cx), ly + l.base - 10 * sc, { bold: st.includes('b'), italic: st.includes('i'), under: st.includes('u'), scale: sc });
        }
        cx += this.width(ch) + (ch.c === ' ' ? l.extra : 0);
      }
    }
    if (sel && this.hasSel) {
      const a = this.selA, b = this.selB, la = this.lineOf(a, w), lb = this.lineOf(b, w);
      for (let k = la; k <= lb; k++) {
        const l = L[k], x0 = k === la ? this.xOf(l, a) : 0, x1 = k === lb ? this.xOf(l, b) : w;
        g.invert(x + x0, y + l.y - top, Math.max(1, x1 - x0), l.h);
      }
    } else if (caret && this.blink < 6) {
      const l = L[this.lineOf(this.caret, w)];
      g.vline(x + this.xOf(l, this.caret), y + l.y - top, l.h);
    }
  }
  caretBox(w) { const L = this.layout(w), l = L[this.lineOf(this.caret, w)]; return { y: l.y, h: l.h }; }
  tick() { this.blink = (this.blink + 1) % 12; return this.blink === 0 || this.blink === 6; }
}
