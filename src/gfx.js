// 1-bit drawing on a 512 × 342 canvas. Every primitive lands on whole pixels,
// black or white only; grey is always an 8 × 8 pattern.
import { LINE, CHARS, rows, glyphW, adv, tw } from './font.js';
export { tw };

export const W = 512, H = 342;
const INK = { k: '#000', w: '#fff' };
const CELL = 8; // atlas slot width (widest glyph is 7)

// 8 × 8 patterns, one row per byte, 1 = black.
export const PATTERNS = {
  gray: [0xaa, 0x55, 0xaa, 0x55, 0xaa, 0x55, 0xaa, 0x55],
  light: [0x88, 0x22, 0x88, 0x22, 0x88, 0x22, 0x88, 0x22],
  dark: [0x77, 0xdd, 0x77, 0xdd, 0x77, 0xdd, 0x77, 0xdd],
  desk: [0x88, 0x00, 0x22, 0x00, 0x88, 0x00, 0x22, 0x00],
};

function atlas(color) {
  const c = document.createElement('canvas');
  c.width = CHARS.length * CELL; c.height = LINE;
  const g = c.getContext('2d');
  g.fillStyle = color;
  CHARS.forEach((ch, i) => rows(ch).forEach((r, y) => {
    for (let x = 0; x < r.length; x++) if (r[x] === '#') g.fillRect(i * CELL + x, y + 1, 1, 1);
  }));
  return c;
}

// Arrow pointer, drawn for this project: '#' black, 'o' white.
export const ARROW = [
  '#', '##', '#o#', '#oo#', '#ooo#', '#oooo#', '#ooooo#', '#oooooo#', '#ooooooo#',
  '#oooooooo#', '#ooooo####', '#oo#oo#', '#o# #oo#', '##  #oo#', '#    #oo#', '      ##',
];
// Wristwatch, ours: shown while the system is busy.
export const WATCH = [
  '  ######', '  #oooo#', ' ########', '#oooooooo#', '#ooo#oooo#', '#ooo#oooo##',
  '#ooo###oo##', '#oooooooo#', '#oooooooo#', ' ########', '  #oooo#', '  ######',
];

export class Gfx {
  constructor(canvas) {
    canvas.width = W; canvas.height = H;
    this.g = canvas.getContext('2d');
    this.g.imageSmoothingEnabled = false;
    this.font = { k: atlas(INK.k), w: atlas(INK.w) };
    this.idx = new Map(CHARS.map((c, i) => [c, i]));
    this.pats = {};
    this.patXor = this.pattern(PATTERNS.gray, '#fff');
  }
  pattern(bytes, color = '#000') {
    const c = document.createElement('canvas'); c.width = c.height = 8;
    const g = c.getContext('2d'); g.fillStyle = color;
    bytes.forEach((b, y) => { for (let x = 0; x < 8; x++) if (b & (0x80 >> x)) g.fillRect(x, y, 1, 1); });
    return this.g.createPattern(c, 'repeat');
  }
  fill(x, y, w, h, col = 'k') { this.g.fillStyle = INK[col] ?? col; this.g.fillRect(x, y, w, h); }
  hline(x, y, w, col = 'k') { this.fill(x, y, w, 1, col); }
  vline(x, y, h, col = 'k') { this.fill(x, y, 1, h, col); }
  rect(x, y, w, h, col = 'k') {
    this.hline(x, y, w, col); this.hline(x, y + h - 1, w, col);
    this.vline(x, y, h, col); this.vline(x + w - 1, y, h, col);
  }
  box(x, y, w, h) { this.fill(x, y, w, h, 'w'); this.rect(x, y, w, h); }
  // Fill with a named 8 × 8 pattern, aligned to the screen grid.
  pat(x, y, w, h, name = 'gray') {
    this.fill(x, y, w, h, 'w');
    this.g.fillStyle = this.pats[name] ??= this.pattern(PATTERNS[name] ?? name);
    this.g.fillRect(x, y, w, h);
  }
  // Knock out half of whatever is there (disabled items, dimmed text).
  dim(x, y, w, h) {
    this.g.fillStyle = this.pats.__w ??= this.pattern(PATTERNS.gray.map(b => b ^ 0xff), '#fff');
    this.g.fillRect(x, y, w, h);
  }
  invert(x, y, w, h) {
    const g = this.g; g.save(); g.globalCompositeOperation = 'difference';
    g.fillStyle = '#fff'; g.fillRect(x, y, w, h); g.restore();
  }
  // Dotted outline that inverts what it crosses: drag and grow feedback.
  xorFrame(x, y, w, h) {
    const g = this.g; g.save(); g.globalCompositeOperation = 'difference'; g.fillStyle = this.patXor;
    g.fillRect(x, y, w, 1); g.fillRect(x, y + h - 1, w, 1); g.fillRect(x, y + 1, 1, h - 2); g.fillRect(x + w - 1, y + 1, 1, h - 2);
    g.restore();
  }
  // Rounded rectangle with corner radius r: a pixel mask, then its edge.
  // thick > 1 draws nested outlines (the default-button ring); fillCol paints the inside.
  roundRect(x, y, w, h, r = 6, col = 'k', thick = 1, fillCol = null) {
    const ins = (i, n, R) => {
      const d = Math.min(i, n - 1 - i);
      return d >= R ? 0 : R - Math.round(Math.sqrt(R * R - (R - d - 0.5) ** 2));
    };
    const inside = (i, j, t) => {
      const n = h - 2 * t, m = w - 2 * t, R = Math.max(0, r - t);
      if (j < 0 || j >= n || i < 0 || i >= m) return false;
      const k = ins(j, n, R);
      return i >= k && i < m - k;
    };
    if (fillCol) for (let j = 0; j < h; j++) { const k = ins(j, h, r); this.hline(x + k, y + j, w - 2 * k, fillCol); }
    this.g.fillStyle = INK[col] ?? col;
    for (let t = 0; t < thick; t++)
      for (let j = 0; j < h - 2 * t; j++)
        for (let i = 0; i < w - 2 * t; i++)
          if (inside(i, j, t) && !(inside(i - 1, j, t) && inside(i + 1, j, t) && inside(i, j - 1, t) && inside(i, j + 1, t)))
            this.g.fillRect(x + t + i, y + t + j, 1, 1);
  }
  // Text: bold (the system face) strikes each glyph twice, one pixel apart.
  // y is the top of the 13-px cell; caps sit on rows y+1 … y+9.
  text(s, x, y, { col = 'k', bold = true, scale = 1 } = {}) {
    const a = this.font[col] ??= atlas(INK[col] ?? col), q = this.idx.get('?');
    for (const ch of s) {
      const i = this.idx.get(ch) ?? q, w = glyphW(this.idx.has(ch) ? ch : '?');
      this.g.drawImage(a, i * CELL, 0, w, LINE, x, y, w * scale, LINE * scale);
      if (bold) this.g.drawImage(a, i * CELL, 0, w, LINE, x + scale, y, w * scale, LINE * scale);
      x += adv(this.idx.has(ch) ? ch : '?', bold) * scale;
    }
    return x;
  }
  // Styled text (Write): bold strikes twice, italic leans the top rows right,
  // underline sits under the baseline. Returns the x after the text.
  styled(s, x, y, { col = 'k', bold = false, italic = false, under = false, scale = 1 } = {}) {
    if (!italic) { const e = this.text(s, x, y, { col, bold, scale }); if (under) this.fill(x, y + 11 * scale, e - x - scale, scale, col); return e; }
    const a = this.font[col] ??= atlas(INK[col] ?? col), q = this.idx.get('?');
    let cx = x;
    for (const ch of s) {
      const k = this.idx.has(ch) ? ch : '?', i = this.idx.get(k), w = glyphW(k);
      for (const [y0, y1, dx] of [[0, 4, 2], [4, 8, 1], [8, LINE, 0]])
        for (const b of bold ? [0, scale] : [0])
          this.g.drawImage(a, i * CELL, y0, w, y1 - y0, cx + dx * scale + b, y + y0 * scale, w * scale, (y1 - y0) * scale);
      cx += adv(k, bold) * scale;
    }
    if (under) this.fill(x, y + 11 * scale, cx - x - scale, scale, col);
    return cx;
  }
  // A push button: rounded, label centred; pressed buttons invert.
  button(x, y, w, h, label, { pressed = false, r = 5, bold = true } = {}) {
    this.roundRect(x, y, w, h, r, 'k', 1, pressed ? 'k' : 'w');
    this.text(label, x + ((w - tw(label, bold)) >> 1), y + ((h - 11) >> 1), { col: pressed ? 'w' : 'k', bold });
  }
  // Text centred in a box.
  center(s, x, w, y, o = {}) { return this.text(s, x + ((w - tw(s, o.bold ?? true) * (o.scale ?? 1)) >> 1), y, o); }
  // Words wrapped to a width; returns the lines.
  wrap(s, width, bold = false) {
    const out = [];
    for (const para of s.split('\n')) {
      let line = '';
      for (const word of para.split(' ')) {
        const t = line ? line + ' ' + word : word;
        if (tw(t, bold) > width && line) { out.push(line); line = word; } else line = t;
      }
      out.push(line);
    }
    return out;
  }
  line(x0, y0, x1, y1, col = 'k') {
    [x0, y0, x1, y1] = [x0, y0, x1, y1].map(Math.round);
    const dx = Math.abs(x1 - x0), sx = x0 < x1 ? 1 : -1, dy = -Math.abs(y1 - y0), sy = y0 < y1 ? 1 : -1;
    let e = dx + dy;
    this.g.fillStyle = INK[col] ?? col;
    for (;;) {
      this.g.fillRect(x0, y0, 1, 1);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * e;
      if (e2 >= dy) { e += dy; x0 += sx; }
      if (e2 <= dx) { e += dx; y0 += sy; }
    }
  }
  // Draw a bitmap from text rows; map turns characters into ink.
  bitmap(lines, x, y, map = { '#': 'k', o: 'w' }, k = 1) {
    lines.forEach((r, j) => [...r].forEach((c, i) => { if (map[c]) this.fill(x + i * k, y + j * k, k, k, map[c]); }));
  }
  // An icon from icons.js (16 × 16 strings), at any integer scale.
  icon(rowsOf, x, y, k = 1, col = 'k') { this.bitmap(rowsOf, x, y, { '#': col }, k); }
  clip(x, y, w, h, fn) {
    const g = this.g; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
    try { fn(); } finally { g.restore(); }
  }
}
