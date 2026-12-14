// A 1-bit picture (1 = black) — shared with Back to 1985, adapted to the
// proportional font — and the raster operations Paint needs: patterns,
// thick lines, rectangles, ellipses, flood fill and bitmap-font text.
import { rows, adv } from './font.js';

// 8 × 8 fill patterns, one byte per row, leftmost pixel in the high bit.
export const PATTERNS = [
  [0, 0, 0, 0, 0, 0, 0, 0],                                   // white
  [255, 255, 255, 255, 255, 255, 255, 255],                   // black
  [0xAA, 0x55, 0xAA, 0x55, 0xAA, 0x55, 0xAA, 0x55],           // 50 % grey
  [0x88, 0x22, 0x88, 0x22, 0x88, 0x22, 0x88, 0x22],           // 25 % grey
  [0x77, 0xDD, 0x77, 0xDD, 0x77, 0xDD, 0x77, 0xDD],           // 75 % grey
  [0x80, 0x00, 0x08, 0x00, 0x80, 0x00, 0x08, 0x00],           // dots
  [0xFF, 0x00, 0x00, 0x00, 0xFF, 0x00, 0x00, 0x00],           // horizontal lines
  [0x88, 0x88, 0x88, 0x88, 0x88, 0x88, 0x88, 0x88],           // vertical lines
  [0x01, 0x02, 0x04, 0x08, 0x10, 0x20, 0x40, 0x80],           // diagonal /
  [0x80, 0x40, 0x20, 0x10, 0x08, 0x04, 0x02, 0x01],           // diagonal \
  [0xC1, 0x83, 0x07, 0x0E, 0x1C, 0x38, 0x70, 0xE0],           // wide diagonal
  [0x81, 0x42, 0x24, 0x18, 0x18, 0x24, 0x42, 0x81],           // diamonds
  [0xFF, 0x88, 0x88, 0x88, 0xFF, 0x88, 0x88, 0x88],           // grid
  [0xFF, 0x80, 0x80, 0x80, 0xFF, 0x08, 0x08, 0x08],           // bricks
  [0xF8, 0x74, 0x22, 0x47, 0x8F, 0x17, 0x22, 0x71],           // weave
  [0x80, 0x80, 0x41, 0x3E, 0x08, 0x08, 0x14, 0xE3],           // scales
];
export const patBit = (p, x, y) => (PATTERNS[p][y & 7] >> (7 - (x & 7))) & 1;

export class Bitmap {
  constructor(w, h, a) { Object.assign(this, { w, h, a: a ?? new Uint8Array(w * h) }); }
  clone() { return new Bitmap(this.w, this.h, this.a.slice()); }
  get(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h ? this.a[y * this.w + x] : 0; }
  set(x, y, v) { if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.a[y * this.w + x] = v; }
  // Paint with pattern p (pattern bits are tied to the picture, so fills line up).
  pat(x, y, p) { this.set(x, y, patBit(p, x, y)); }
  box(x, y, w, h, ink) {
    for (let j = Math.max(0, y); j < Math.min(this.h, y + h); j++)
      for (let i = Math.max(0, x); i < Math.min(this.w, x + w); i++) this.a[j * this.w + i] = ink(i, j);
  }
  // ink(x, y) gives the value for a pixel; size is a square brush.
  line(x0, y0, x1, y1, size, ink) {
    [x0, y0, x1, y1] = [x0, y0, x1, y1].map(Math.round);
    const dx = Math.abs(x1 - x0), sx = x0 < x1 ? 1 : -1, dy = -Math.abs(y1 - y0), sy = y0 < y1 ? 1 : -1, o = size >> 1;
    let e = dx + dy;
    for (;;) {
      if (size === 1) this.set(x0, y0, ink(x0, y0)); else this.box(x0 - o, y0 - o, size, size, ink);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * e;
      if (e2 >= dy) { e += dy; x0 += sx; }
      if (e2 <= dx) { e += dx; y0 += sy; }
    }
  }
  // Rectangle from corner to corner (inclusive): fill with ink, then a border of width b.
  rect(x0, y0, x1, y1, b, fill) {
    [x0, x1] = [Math.min(x0, x1), Math.max(x0, x1)]; [y0, y1] = [Math.min(y0, y1), Math.max(y0, y1)];
    const w = x1 - x0 + 1, h = y1 - y0 + 1, k = () => 1;
    if (fill) this.box(x0, y0, w, h, fill);
    b = Math.min(b, Math.ceil(w / 2), Math.ceil(h / 2));
    this.box(x0, y0, w, b, k); this.box(x0, y1 - b + 1, w, b, k);
    this.box(x0, y0, b, h, k); this.box(x1 - b + 1, y0, b, h, k);
  }
  // Ellipse inside the box from corner to corner. The border is the ring of pixels
  // inside the ellipse that touch the outside, b pixels deep; it has no gaps, so a
  // flood fill cannot leak through it.
  ellipse(x0, y0, x1, y1, b, fill) {
    [x0, x1] = [Math.min(x0, x1), Math.max(x0, x1)]; [y0, y1] = [Math.min(y0, y1), Math.max(y0, y1)];
    const cx = (x0 + x1 + 1) / 2, cy = (y0 + y1 + 1) / 2, ra = (x1 - x0 + 1) / 2, rb = (y1 - y0 + 1) / 2;
    const inside = (x, y, a, c) => a > 0 && c > 0 && ((x + 0.5 - cx) / a) ** 2 + ((y + 0.5 - cy) / c) ** 2 <= 1;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      if (!inside(x, y, ra, rb)) continue;
      const edge = b === 1
        ? !inside(x - 1, y, ra, rb) || !inside(x + 1, y, ra, rb) || !inside(x, y - 1, ra, rb) || !inside(x, y + 1, ra, rb)
        : !inside(x, y, ra - b, rb - b);
      if (edge) this.set(x, y, 1); else if (fill) this.set(x, y, fill(x, y));
    }
  }
  // Fill the 4-connected area of one colour around (x, y) with ink.
  flood(x, y, ink) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const { w, h, a } = this, c = a[y * w + x], seen = new Uint8Array(w * h), stack = [x, y];
    while (stack.length) {
      const sy = stack.pop(); let sx = stack.pop();
      let i = sy * w + sx;
      if (seen[i] || a[i] !== c) continue;
      while (sx > 0 && a[i - 1] === c && !seen[i - 1]) { sx--; i--; }
      let up = false, down = false;
      for (; sx < w && a[i] === c && !seen[i]; sx++, i++) {
        seen[i] = 1;
        if (sy > 0) { const u = a[i - w] === c && !seen[i - w]; if (u && !up) stack.push(sx, sy - 1); up = u; }
        if (sy < h - 1) { const d = a[i + w] === c && !seen[i + w]; if (d && !down) stack.push(sx, sy + 1); down = d; }
      }
    }
    for (let j = 0; j < w * h; j++) if (seen[j]) a[j] = ink(j % w, (j / w) | 0);
  }
  // Text in the system font, black ink only. Returns the advance in pixels.
  text(s, x, y, { scale = 1, bold = false, italic = false, under = false } = {}) {
    let cx = x;
    for (const ch of s) {
      rows(ch).forEach((r, j) => {
        const slant = italic ? (j < 3 ? 2 : j < 7 ? 1 : 0) * scale : 0;
        for (let i = 0; i < r.length; i++) if (r[i] === '#')
          for (const bx of bold ? [0, scale] : [0]) this.box(cx + i * scale + bx + slant, y + (j + 1) * scale, scale, scale, () => 1);
      });
      cx += adv(ch, bold) * scale;
    }
    if (under) this.box(x, y + 11 * scale, cx - x - scale, scale, () => 1);
    return cx - x;
  }
  copyRect(x, y, w, h) {
    const out = new Bitmap(w, h);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) out.a[j * w + i] = this.get(x + i, y + j);
    return out;
  }
  paste(src, x, y) { for (let j = 0; j < src.h; j++) for (let i = 0; i < src.w; i++) this.set(x + i, y + j, src.a[j * src.w + i]); }

  // ---- storage: 1 bit per pixel, base64 ----------------------------------------
  pack() {
    const bytes = new Uint8Array(Math.ceil(this.a.length / 8));
    this.a.forEach((v, i) => { if (v) bytes[i >> 3] |= 0x80 >> (i & 7); });
    let s = ''; for (const b of bytes) s += String.fromCharCode(b);
    return btoa(s);
  }
  static unpack(w, h, b64) {
    const s = atob(b64), bm = new Bitmap(w, h);
    for (let i = 0; i < w * h; i++) bm.a[i] = (s.charCodeAt(i >> 3) >> (7 - (i & 7))) & 1;
    return bm;
  }
}
