// Paint — a 1-bit drawing program: tools on the left, line widths and 8 × 8
// patterns along the bottom, the picture in the middle, FatBits to work pixel
// by pixel. Pictures travel to Write and the Scrapbook through the Clipboard.
// (The raster tools come from Back to 1985's Paint, reworked for this desk.)
import { LINE } from '../font.js';
import { Bitmap, PATTERNS, patBit } from '../bitmap.js';
import { Doc } from '../doc.js';
import { PAINT_HEADER, PW, PH } from '../samples.js';

const TOOLW = 52, BAR = 24, CW = 24, CH = 18, MARGIN = 2, FAT = 4;
const WIDTHS = [1, 2, 3, 5, 8];

// Tool icons, drawn for this project.
const ICONS = {
  select: ['#.#.#.#.#.#', '...........', '#.........#', '...........', '#.........#', '...........', '#.#.#.#.#.#'],
  hand: ['....##....', '.##.#.#...', '.#.##.#.#.', '.#.#.##.##', '##.#.#.#.#', '#.#......#', '#........#', '.#......#.', '..#....#..', '..######..'],
  text: ['....##....', '...#..#...', '..#....#..', '..######..', '.#......#.', '#........#'],
  spray: ['#.#..####', '.#.#.#..#', '#.#..####', '.#.#.#..#', '#.#..#..#', '.....####'],
  pencil: ['........##', '.......#.#', '......#.#.', '.....#.#..', '....#.#...', '...#.#....', '..###.....', '..##......', '.#........'],
  brush: ['......###', '.....###.', '....###..', '...#.#...', '..#.#....', '.###.....', '####.....', '###......'],
  eraser: ['...######', '..#....##', '.#....#.#', '######..#', '#....#.#.', '#....##..', '######...'],
  fill: ['...#......', '..#.#.....', '.#.#.#....', '#.#.#.#...', '.#.#.###..', '..#.#.###.', '...#..##..'],
  line: ['#.........', '.#........', '..#.......', '...#......', '....#.....', '.....#....', '......#...', '.......#..', '........#.', '.........#'],
  polygon: ['#.........', '##........', '#.#.......', '#..#......', '#...#.....', '#....####.', '#.......#.', '#########.'],
  rect: ['############', '#..........#', '#..........#', '#..........#', '#..........#', '#..........#', '############'],
  frect: ['############', '##.#.#.#.#.#', '#.#.#.#.#.##', '##.#.#.#.#.#', '#.#.#.#.#.##', '##.#.#.#.#.#', '############'],
  oval: ['...######...', '.##......##.', '#..........#', '#..........#', '#..........#', '.##......##.', '...######...'],
  foval: ['...######...', '.###.#.#.##.', '#.#.#.#.#.##', '##.#.#.#.#.#', '#.#.#.#.#.##', '.##.#.#.###.', '...######...'],
};
const TOOLS = Object.keys(ICONS);
const SHAPES = new Set(['line', 'rect', 'frect', 'oval', 'foval']);

export class Paint extends Doc {
  appId = 'paint'; kind = 'paint'; opens = ['paint'];
  minW = 260; minH = 160; grow = true;
  constructor(path) {
    super();
    Object.assign(this, {
      tool: 'pencil', pat: 1, width: 0, ox: 0, oy: 0, z: 1, blink: 0,
      style: { bold: false, italic: false, under: false, scale: 1 },
      bm: new Bitmap(PW, PH), undos: [], sel: null, float: null, typing: null, poly: null, spray: null,
    });
    this.canvas = document.createElement('canvas');
    this.canvas.width = PW; this.canvas.height = PH;
    this.ctx = this.canvas.getContext('2d');
    this.img = this.ctx.createImageData(PW, PH);
    this.changed = true;
    if (path) this.load(path);
  }
  get menus() {
    const st = (label, k) => ({ label, check: this.style[k], action: () => this.setStyle(k, !this.style[k]) });
    const hasSel = !!(this.sel || this.float);
    return [
      { label: 'File', items: () => this.fileItems([{ label: 'Print…', action: () => this.print() }]) },
      { label: 'Edit', items: () => [
        { label: 'Undo', key: 'Z', disabled: !this.undos.length, action: () => this.undo() },
        '-',
        { label: 'Cut', key: 'X', disabled: !hasSel, action: () => this.cut() },
        { label: 'Copy', key: 'C', disabled: !hasSel, action: () => this.copy() },
        { label: 'Paste', key: 'V', disabled: this.wm.clip?.kind !== 'pict', action: () => this.paste() },
        { label: 'Clear', disabled: !hasSel, action: () => this.clearSel() },
        '-',
        { label: 'Select All', key: 'A', action: () => this.selectAll() },
        { label: 'Show Clipboard', action: () => this.wm.env.showClipboard() },
      ] },
      { label: 'Goodies', items: () => [
        { label: 'FatBits', check: this.z > 1, action: () => this.fatBits() },
        '-',
        { label: 'Invert', disabled: !hasSel, action: () => this.pick(b => { b.a = b.a.map(v => 1 - v); }) },
        { label: 'Flip Horizontal', disabled: !hasSel, action: () => this.pick(b => this.flip(b, true)) },
        { label: 'Flip Vertical', disabled: !hasSel, action: () => this.pick(b => this.flip(b, false)) },
      ] },
      { label: 'Style', items: () => [
        { label: 'Plain', check: !this.style.bold && !this.style.italic && !this.style.under, action: () => { for (const k of ['bold', 'italic', 'under']) this.setStyle(k, false); } },
        st('Bold', 'bold'), st('Italic', 'italic'), st('Underline', 'under'),
        '-',
        { label: 'Small', check: this.style.scale === 1, action: () => this.setStyle('scale', 1) },
        { label: 'Large', check: this.style.scale === 2, action: () => this.setStyle('scale', 2) },
      ] },
    ];
  }

  // ---- file ----------------------------------------------------------------
  serialize() { this.commit(); return { kind: 'paint', data: `${PAINT_HEADER}\n${PW} ${PH}\n${this.bm.pack()}` }; }
  deserialize(text) {
    const [head, size, data] = text.split('\n');
    const [w, h] = (size || '').split(' ').map(Number);
    if (head !== PAINT_HEADER || w !== PW || h !== PH || !data) throw new SyntaxError('not a picture');
    this.bm = Bitmap.unpack(PW, PH, data);
    this.undos = []; this.sel = this.float = this.typing = this.poly = null; this.changed = true;
  }
  reset() { this.bm = new Bitmap(PW, PH); this.undos = []; this.sel = this.float = this.typing = this.poly = null; this.changed = true; }
  // "Print" saves the picture as a PNG file on the real computer.
  print() {
    this.commit(); this.render();
    const a = document.createElement('a');
    a.download = `${this.docName.replace(/[^\w -]+/g, '').trim() || 'picture'}.png`;
    a.href = this.canvas.toDataURL('image/png');
    a.click();
  }
  fatBits() {
    const v = this.view(this.r), c = this.sel ?? (this.float ? { x: this.float.x, y: this.float.y, w: this.float.b.w, h: this.float.b.h } : null);
    const cx = c ? c.x + c.w / 2 : this.ox + v.w / 2 / this.z, cy = c ? c.y + c.h / 2 : this.oy + v.h / 2 / this.z;
    this.z = this.z > 1 ? 1 : FAT;
    this.ox = Math.round(cx - v.w / 2 / this.z); this.oy = Math.round(cy - v.h / 2 / this.z);
    this.wm.dirty = true;
  }

  // ---- editing helpers -----------------------------------------------------
  remember() {
    this.undos.push(this.bm.clone());
    if (this.undos.length > 20) this.undos.shift();
  }
  touched() { this.dirty = true; this.changed = true; if (this.wm) this.wm.dirty = true; }
  undo() {
    this.float = this.sel = this.typing = this.poly = null;
    const b = this.undos.pop();
    if (b) { this.bm = b; this.touched(); }
  }
  ink() { const p = this.pat; return (x, y) => patBit(p, x, y); }
  get lw() { return WIDTHS[this.width]; }
  setStyle(k, v) {
    this.style[k] = v;
    if (this.typing) this.retype();
  }
  // Finish whatever is in progress: floating selection, text, polygon.
  commit() {
    if (this.float) { this.bm.paste(this.float.b, this.float.x, this.float.y); this.float = null; this.touched(); }
    this.sel = null; this.typing = null; this.poly = null;
  }
  choose(tool) { this.commit(); this.tool = tool; }

  // ---- selection -------------------------------------------------------------
  // Lift the selected pixels into a floating piece, leaving white behind.
  lift() {
    if (this.float || !this.sel) return;
    const s = this.sel;
    this.remember();
    this.float = { b: this.bm.copyRect(s.x, s.y, s.w, s.h), x: s.x, y: s.y };
    this.bm.box(s.x, s.y, s.w, s.h, () => 0);
    this.sel = null; this.touched();
  }
  current() { return this.float ? this.float.b : this.sel && this.bm.copyRect(this.sel.x, this.sel.y, this.sel.w, this.sel.h); }
  copy() { const b = this.current(); if (b) this.wm.setClip({ kind: 'pict', pic: { w: b.w, h: b.h, data: b.pack() }, text: '' }); }
  onCopy(cut) { if (!(this.sel || this.float)) return null; if (cut) this.cut(); else this.copy(); return ''; }
  onPaste() { if (this.wm.clip?.kind === 'pict') this.paste(); }
  cut() { this.copy(); this.clearSel(); }
  clearSel() {
    if (this.float) { this.float = null; this.touched(); return; }
    if (!this.sel) return;
    const s = this.sel; this.remember(); this.bm.box(s.x, s.y, s.w, s.h, () => 0); this.sel = null; this.touched();
  }
  paste() {
    const c = this.wm.clip;
    if (c?.kind !== 'pict') return;
    const p = Bitmap.unpack(c.pic.w, c.pic.h, c.pic.data);
    this.commit(); this.remember();
    this.tool = 'select';
    this.float = { b: p, x: this.ox, y: this.oy };
    this.touched();
  }
  selectAll() { this.commit(); this.tool = 'select'; this.sel = { x: 0, y: 0, w: PW, h: PH }; }
  pick(fn) {
    if (!this.float) this.lift();
    if (this.float) { fn(this.float.b); this.touched(); }
  }
  flip(b, horizontal) {
    const out = new Uint8Array(b.a.length);
    for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++)
      out[y * b.w + x] = horizontal ? b.a[y * b.w + (b.w - 1 - x)] : b.a[(b.h - 1 - y) * b.w + x];
    b.a = out;
  }

  // ---- text tool -------------------------------------------------------------
  retype() {
    const t = this.typing;
    this.bm = t.base.clone();
    const s = this.style, lh = LINE * s.scale;
    t.text.split('\n').forEach((l, i) => { t.endX = t.x + this.bm.text(l, t.x, t.y + i * lh, s); t.endY = t.y + i * lh; });
    this.touched();
  }

  // ---- drawing -----------------------------------------------------------------
  render() {
    if (!this.changed) return;
    const d = this.img.data, a = this.bm.a, f = this.float;
    for (let i = 0, j = 0; i < a.length; i++, j += 4) { const v = a[i] ? 0 : 255; d[j] = d[j + 1] = d[j + 2] = v; d[j + 3] = 255; }
    if (f) for (let y = 0; y < f.b.h; y++) for (let x = 0; x < f.b.w; x++) {
      const px = f.x + x, py = f.y + y;
      if (px < 0 || py < 0 || px >= PW || py >= PH) continue;
      const j = (py * PW + px) * 4, v = f.b.a[y * f.b.w + x] ? 0 : 255;
      d[j] = d[j + 1] = d[j + 2] = v;
    }
    this.ctx.putImageData(this.img, 0, 0);
    this.changed = false;
  }
  view(r) { return { x: TOOLW + MARGIN, y: MARGIN, w: r.w - TOOLW - MARGIN * 2, h: r.h - BAR - MARGIN * 2 }; }
  clampScroll(v) {
    this.ox = Math.max(0, Math.min(this.ox, PW - Math.floor(v.w / this.z)));
    this.oy = Math.max(0, Math.min(this.oy, PH - Math.floor(v.h / this.z)));
  }
  // picture pixel → client point, and back
  toClient(px, py) { const v = this.view(this.r); return [v.x + (px - this.ox) * this.z, v.y + (py - this.oy) * this.z]; }
  marquee(g, x, y, w, h, v, r) {
    const z = this.z, X = r.x + v.x + (x - this.ox) * z, Y = r.y + v.y + (y - this.oy) * z;
    w *= z; h *= z;
    g.clip(r.x + v.x, r.y + v.y, Math.min(v.w, PW * z), Math.min(v.h, PH * z), () => {
      for (let i = 0; i < w; i += 4) { g.invert(X + i, Y - 1, Math.min(2, w - i), 1); g.invert(X + i, Y + h, Math.min(2, w - i), 1); }
      for (let j = 0; j < h; j += 4) { g.invert(X - 1, Y + j, 1, Math.min(2, h - j)); g.invert(X + w, Y + j, 1, Math.min(2, h - j)); }
    });
  }
  draw(g, r, active) {
    this.r = r;
    const v = this.view(r);
    this.clampScroll(v);
    g.pat(r.x, r.y, r.w, r.h, 'gray');
    // tool box
    g.fill(r.x, r.y, TOOLW, r.h - BAR, 'w'); g.vline(r.x + TOOLW - 1, r.y, r.h - BAR);
    TOOLS.forEach((t, i) => {
      const x = r.x + 2 + (i % 2) * CW, y = r.y + 2 + Math.floor(i / 2) * CH, ic = ICONS[t], on = t === this.tool;
      g.fill(x, y, CW - 1, CH - 1, on ? 'k' : 'w');
      g.bitmap(ic, x + ((CW - 1 - ic[0].length) >> 1), y + ((CH - 1 - ic.length) >> 1), { '#': on ? 'w' : 'k' });
    });
    // bottom bar: current pattern, widths, patterns
    const by = r.y + r.h - BAR;
    g.fill(r.x, by, r.w, BAR, 'w'); g.hline(r.x, by, r.w);
    this.swatch(g, r.x + 4, by + 3, TOOLW - 8, BAR - 6, this.pat);
    WIDTHS.forEach((w, i) => {
      const x = r.x + TOOLW + 2 + i * 16, y = by + 3;
      g.rect(x, y, 14, BAR - 6);
      g.fill(x + 3, y + ((BAR - 6 - w) >> 1), 8, w);
      if (i === this.width) g.invert(x + 1, y + 1, 12, BAR - 8);
    });
    PATTERNS.forEach((_, i) => {
      const x = r.x + TOOLW + 2 + WIDTHS.length * 16 + 6 + i * 18;
      this.swatch(g, x, by + 3, 16, BAR - 6, i);
      if (i === this.pat) g.rect(x - 2, by + 1, 20, BAR - 2);
    });
    // picture
    this.render();
    const z = this.z, w = Math.min(v.w, PW * z), h = Math.min(v.h, PH * z);
    g.g.drawImage(this.canvas, this.ox, this.oy, Math.ceil(w / z), Math.ceil(h / z), r.x + v.x, r.y + v.y, Math.ceil(w / z) * z, Math.ceil(h / z) * z);
    g.rect(r.x + v.x - 1, r.y + v.y - 1, w + 2, h + 2);
    if (z > 1) {   // FatBits: a white grid between the fat pixels, and the real size in a corner
      for (let x = z - 1; x < w; x += z) g.vline(r.x + v.x + x, r.y + v.y, h, 'w');
      for (let y = z - 1; y < h; y += z) g.hline(r.x + v.x, r.y + v.y + y, w, 'w');
      const pw = 64, ph = 48;
      g.box(r.x + v.x + 4, r.y + v.y + 4, pw + 2, ph + 2);
      g.g.drawImage(this.canvas, this.ox, this.oy, pw, ph, r.x + v.x + 5, r.y + v.y + 5, pw, ph);
    }
    if (this.sel) this.marquee(g, this.sel.x, this.sel.y, this.sel.w, this.sel.h, v, r);
    if (this.float) this.marquee(g, this.float.x, this.float.y, this.float.b.w, this.float.b.h, v, r);
    if (this.drag?.rubber) { const q = this.drag.rubber; this.marquee(g, q.x, q.y, q.w, q.h, v, r); }
    if (this.typing && active && this.blink < 6) {
      const t = this.typing, x = r.x + v.x + (t.endX - this.ox) * z, y = r.y + v.y + (t.endY - this.oy) * z;
      g.clip(r.x + v.x, r.y + v.y, w, h, () => g.invert(x, y + z, z, LINE * this.style.scale * z));
    }
  }
  swatch(g, x, y, w, h, p) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) g.fill(x + i, y + j, 1, 1, patBit(p, i, j) ? 'k' : 'w');
    g.rect(x, y, w, h);
  }
  get caret() { return !!this.typing; }
  // Where things are, relative to the client area (the Tour aims its pointer with these).
  toolPoint(t) { const i = TOOLS.indexOf(t); return [2 + (i % 2) * CW + 11, 2 + Math.floor(i / 2) * CH + 8]; }
  widthPoint(i) { return [TOOLW + 2 + i * 16 + 7, this.r.h - BAR + 12]; }
  patPoint(i) { return [TOOLW + 2 + WIDTHS.length * 16 + 6 + i * 18 + 8, this.r.h - BAR + 12]; }
  picPoint(px, py) { return this.toClient(px, py); }

  // ---- input -----------------------------------------------------------------
  onMouse(type, x, y, { double: dbl, shift } = {}) {
    const r = this.r;
    if (!r) return;
    x = Math.round(x); y = Math.round(y);
    const v = this.view(r);
    if (type === 'down') {
      if (x < TOOLW && y < r.h - BAR) {
        const i = Math.floor((x - 2) / CW) + 2 * Math.floor((y - 2) / CH);
        if (x >= 2 && i >= 0 && i < TOOLS.length && x < 2 + 2 * CW) this.choose(TOOLS[i]);
        return;
      }
      if (y >= r.h - BAR) {
        const wx = x - TOOLW - 2, wi = Math.floor(wx / 16);
        if (wx >= 0 && wi < WIDTHS.length) { this.width = wi; return; }
        const pi = Math.floor((wx - WIDTHS.length * 16 - 6) / 18);
        if (pi >= 0 && pi < PATTERNS.length) { this.pat = pi; if (this.float && this.tool === 'fill') this.commit(); }
        return;
      }
    }
    if (!this.drag && type !== 'down') return;
    const px = Math.floor((x - v.x) / this.z) + this.ox, py = Math.floor((y - v.y) / this.z) + this.oy;
    if (type === 'down') this.press(px, py, dbl, v, x, y);
    else if (type === 'move') this.move(px, py, shift, x, y);
    else if (type === 'up') { this.release(px, py, shift); this.drag = null; }
  }
  press(px, py, dbl, v, x, y) {
    if (x < v.x || y < v.y || x >= v.x + Math.min(v.w, PW * this.z) || y >= v.y + Math.min(v.h, PH * this.z)) return;
    const t = this.tool;
    const d = this.drag = { x0: px, y0: py, lx: px, ly: py, sx: x, sy: y, ox: this.ox, oy: this.oy };
    if (t !== 'select' && t !== 'text' && t !== 'polygon') this.commit();
    switch (t) {
      case 'hand': return;
      case 'select': {
        const f = this.float, s = this.sel;
        const inF = f && px >= f.x && py >= f.y && px < f.x + f.b.w && py < f.y + f.b.h;
        const inS = s && px >= s.x && py >= s.y && px < s.x + s.w && py < s.y + s.h;
        if (inS) this.lift();
        if (inF || inS) { d.move = { fx: this.float.x, fy: this.float.y }; return; }
        this.commit(); d.rubber = { x: px, y: py, w: 0, h: 0 };
        return;
      }
      case 'text':
        this.commit(); this.remember();
        this.typing = { x: px, y: py - (LINE * this.style.scale >> 1), text: '', base: this.bm.clone() };
        this.retype(); this.drag = null;
        return;
      case 'polygon': {
        const p = this.poly;
        if (p && (dbl || (p.pts.length > 2 && Math.abs(px - p.pts[0][0]) < 5 && Math.abs(py - p.pts[0][1]) < 5))) {
          if (!dbl) p.pts.push(p.pts[0]);
          this.drawPoly(); this.poly = null; this.drag = null; return;
        }
        if (!p) { this.commit(); this.remember(); this.poly = { base: this.bm.clone(), pts: [[px, py]] }; }
        this.poly.pts.push([px, py]); this.drawPoly();
        return;
      }
      case 'fill': this.remember(); this.bm.flood(px, py, this.ink()); this.touched(); this.drag = null; return;
      case 'pencil': this.remember(); d.ink = this.bm.get(px, py) ? 0 : 1; this.bm.set(px, py, d.ink); this.touched(); return;
      case 'spray': this.remember(); this.spray = { x: px, y: py }; this.sprayDots(); return;
      default:
        this.remember(); d.base = this.bm.clone();
        if (!SHAPES.has(t)) this.stroke(px, py, px, py);
        this.touched();
    }
  }
  move(px, py, shift, x, y) {
    const d = this.drag, t = this.tool;
    if (t === 'hand') { this.ox = d.ox - Math.round((x - d.sx) / this.z); this.oy = d.oy - Math.round((y - d.sy) / this.z); this.wm.dirty = true; return; }
    if (t === 'select') {
      if (d.move) { this.float.x = d.move.fx + px - d.x0; this.float.y = d.move.fy + py - d.y0; this.touched(); }
      else if (d.rubber) {
        const cx = Math.max(0, Math.min(PW, px)), cy = Math.max(0, Math.min(PH, py));
        d.rubber = { x: Math.min(d.x0, cx), y: Math.min(d.y0, cy), w: Math.abs(cx - d.x0), h: Math.abs(cy - d.y0) };
      }
      return;
    }
    if (t === 'polygon') { const p = this.poly; if (p) { p.pts[p.pts.length - 1] = [px, py]; this.drawPoly(); } return; }
    if (t === 'spray') { this.spray = { x: px, y: py }; this.sprayDots(); return; }
    if (t === 'pencil') { this.bm.line(d.lx, d.ly, px, py, 1, () => d.ink); }
    else if (SHAPES.has(t)) this.shape(d, px, py, shift);
    else this.stroke(d.lx, d.ly, px, py);
    d.lx = px; d.ly = py; this.touched();
  }
  release(px, py, shift) {
    const d = this.drag;
    if (this.tool === 'select' && d?.rubber) {
      const q = d.rubber;
      this.sel = q.w > 1 && q.h > 1 ? q : null;
    }
    if (this.tool === 'spray') this.spray = null;
    if (SHAPES.has(this.tool) && d?.base) { this.shape(d, px, py, shift); this.touched(); }
  }
  // Brush and eraser strokes.
  stroke(x0, y0, x1, y1) {
    const size = (this.tool === 'eraser' ? 8 : 3) + this.width * (this.tool === 'eraser' ? 3 : 2);
    this.bm.line(x0, y0, x1, y1, size, this.tool === 'eraser' ? () => 0 : this.ink());
  }
  shape(d, px, py, shift) {
    this.bm = d.base.clone();
    let x1 = px, y1 = py;
    if (shift) {
      if (this.tool === 'line') {
        const dx = px - d.x0, dy = py - d.y0, a = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4), len = Math.hypot(dx, dy);
        x1 = d.x0 + Math.round(Math.cos(a) * len); y1 = d.y0 + Math.round(Math.sin(a) * len);
      } else {
        const s = Math.max(Math.abs(px - d.x0), Math.abs(py - d.y0));
        x1 = d.x0 + Math.sign(px - d.x0 || 1) * s; y1 = d.y0 + Math.sign(py - d.y0 || 1) * s;
      }
    }
    const b = this.lw, fill = this.tool.startsWith('f') ? this.ink() : null;
    if (this.tool === 'line') this.bm.line(d.x0, d.y0, x1, y1, b, () => 1);
    else if (this.tool.endsWith('rect')) this.bm.rect(d.x0, d.y0, x1, y1, b, fill);
    else this.bm.ellipse(d.x0, d.y0, x1, y1, b, fill);
  }
  drawPoly() {
    const p = this.poly;
    this.bm = p.base.clone();
    for (let i = 1; i < p.pts.length; i++) this.bm.line(...p.pts[i - 1], ...p.pts[i], this.lw, () => 1);
    this.touched();
  }
  sprayDots() {
    const s = this.spray, rad = 6 + this.width * 3, ink = this.ink();
    for (let k = 0; k < 6 + this.width * 3; k++) {
      const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * rad;
      const x = Math.round(s.x + Math.cos(a) * d), y = Math.round(s.y + Math.sin(a) * d);
      this.bm.set(x, y, ink(x, y));
    }
    this.touched();
  }
  tick() {
    if (this.spray && this.drag) { this.sprayDots(); return true; }
    if (this.typing) { this.blink = (this.blink + 1) % 12; return this.blink === 0 || this.blink === 6; }
    return false;
  }
  scrollV() { const v = this.view(this.r ?? this.wm.chrome(this.win).client); return { pos: this.oy, max: Math.max(0, PH - Math.floor(v.h / this.z)), page: 32, unit: 8 }; }
  scrollTo(p) { this.oy = p; this.wm.dirty = true; }
  cursor(x, y) {
    const v = this.view(this.r ?? this.wm.chrome(this.win).client);
    if (x < v.x || y < v.y || x >= v.x + v.w || y >= v.y + v.h) return 'arrow';
    return this.tool === 'text' ? 'ibeam' : SHAPES.has(this.tool) || this.tool === 'polygon' || this.tool === 'select' ? 'cross' : 'arrow';
  }
  onKey(e) {
    const k = e.key;
    if (this.typing) {
      const t = this.typing;
      if (k === 'Escape') { this.typing = null; return true; }
      if (k === 'Backspace') { t.text = t.text.slice(0, -1); this.retype(); return true; }
      if (k === 'Enter') { t.text += '\n'; this.retype(); return true; }
      if (k.length === 1 && !e.altKey) { t.text += k; this.retype(); return true; }
      return false;
    }
    if (this.poly && (k === 'Enter' || k === 'Escape')) { this.poly = null; return true; }
    if ((k === 'Delete' || k === 'Backspace') && (this.sel || this.float)) { this.clearSel(); return true; }
    if (k === 'Escape' && (this.sel || this.float)) { this.commit(); return true; }
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k];
    if (step) {
      if (this.sel) this.lift();
      if (this.float) { this.float.x += step[0]; this.float.y += step[1]; this.touched(); }
      else { this.ox += step[0] * 24; this.oy += step[1] * 24; this.wm.dirty = true; }
      return true;
    }
    return false;
  }
}
