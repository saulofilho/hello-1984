// Control Panel (desk accessory): the desktop pattern (edit it pixel by
// pixel, or step through ready ones), the beep's volume and how fast a
// double-click must be.
import { PATTERNS } from '../gfx.js';
import { Presser, daMenus } from './da.js';

const READY = [
  PATTERNS.gray, PATTERNS.light, PATTERNS.dark, PATTERNS.desk,
  [0xff, 0x80, 0x80, 0x80, 0xff, 0x08, 0x08, 0x08], [0x81, 0x42, 0x24, 0x18, 0x18, 0x24, 0x42, 0x81],
  [0x01, 0x02, 0x04, 0x08, 0x10, 0x20, 0x40, 0x80], [0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00],
  [0x88, 0x88, 0x88, 0x88, 0x88, 0x88, 0x88, 0x88], [0xc1, 0x83, 0x07, 0x0e, 0x1c, 0x38, 0x70, 0xe0],
];
const FAT = 6, DBL = [700, 450, 250];

export class ControlPanel {
  get menus() { return daMenus(this); }
  title = 'Control Panel';
  static size = { w: 300, h: 19 + 120 };
  constructor(prefs) {
    this.prefs = prefs; this.p = new Presser();
    const p = prefs.pattern;
    this.bytes = Array.isArray(p) ? [...p] : [...(PATTERNS[p] ?? PATTERNS.gray)];
    this.k = 0;
  }
  apply() { this.prefs.pattern = [...this.bytes]; this.prefs.save(); this.wm.dirty = true; }
  bit(x, y) { return (this.bytes[y] >> (7 - x)) & 1; }
  parts() {
    return {
      fat: { x: 10, y: 22, w: 8 * FAT, h: 8 * FAT }, prev: { x: 66, y: 54, w: 14, h: 14 }, next: { x: 106, y: 54, w: 14, h: 14 },
      prevPat: { x: 66, y: 22, w: 54, h: 28 },
      vol: { x: 150, y: 24, w: 8 * 16, h: 12 }, dbl: { x: 150, y: 80, w: 3 * 44, h: 14 },
    };
  }
  partAt(x, y) { const P = this.parts(); return Object.keys(P).find(k => x >= P[k].x && y >= P[k].y && x < P[k].x + P[k].w && y < P[k].y + P[k].h) ?? null; }
  onMouse(type, x, y) {
    const part = this.partAt(x, y), P = this.parts();
    if (type === 'down' && part === 'fat') { const i = Math.floor((x - P.fat.x) / FAT), j = Math.floor((y - P.fat.y) / FAT); this.paintV = 1 - this.bit(i, j); }
    if ((type === 'down' || type === 'move') && this.paintV != null && part === 'fat') {
      const i = Math.floor((x - P.fat.x) / FAT), j = Math.floor((y - P.fat.y) / FAT);
      this.bytes[j] = this.paintV ? this.bytes[j] | (0x80 >> i) : this.bytes[j] & ~(0x80 >> i);
      this.wm.dirty = true;
    }
    if (type === 'down' && part === 'prevPat') this.apply();
    if (type === 'down' && part === 'vol') { this.prefs.volume = Math.max(0, Math.min(7, Math.floor((x - P.vol.x) / 16))); this.prefs.save(); this.wm.env.beep(); }
    if (type === 'down' && part === 'dbl') { this.prefs.dbl = DBL[Math.floor((x - P.dbl.x) / 44)]; this.prefs.save(); }
    if (type === 'down') this.p.down(part === 'prev' || part === 'next' ? part : null);
    else if (type === 'move') this.p.move(part);
    else {
      const b = this.p.up(part);
      if (b) { this.k = (this.k + (b === 'next' ? 1 : -1) + READY.length) % READY.length; this.bytes = [...READY[this.k]]; }
      if (this.paintV != null) { this.paintV = null; this.apply(); }
    }
    this.wm.dirty = true;
  }
  draw(g, c) {
    g.fill(c.x, c.y, c.w, c.h, 'w');
    const P = this.parts(), at = r => [c.x + r.x, c.y + r.y];
    g.text('Desktop pattern', c.x + 10, c.y + 6, { bold: false });
    const [fx, fy] = at(P.fat);
    for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) g.fill(fx + i * FAT, fy + j * FAT, FAT, FAT, this.bit(i, j) ? 'k' : 'w');
    g.rect(fx - 1, fy - 1, 8 * FAT + 2, 8 * FAT + 2);
    const [px, py] = at(P.prevPat);
    g.pat(px, py, 54, 28, this.bytes); g.rect(px, py, 54, 28);
    const L = ['...#', '..##', '.###', '####', '.###', '..##', '...#'], R = L.map(r => [...r].reverse().join(''));
    for (const [k, b] of [['prev', L], ['next', R]]) { const [x, y] = at(P[k]); g.rect(x, y, 14, 14); g.bitmap(b, x + 5, y + 3, { '#': 'k' }); if (this.p.pressed(k)) g.invert(x, y, 14, 14); }
    g.text('click it to use it', c.x + 10, c.y + 76, { bold: false });
    g.vline(c.x + 138, c.y + 4, c.h - 8);
    g.text('Speaker volume', c.x + 150, c.y + 6, { bold: false });
    const [vx, vy] = at(P.vol);
    g.hline(vx, vy + 6, 8 * 16 - 4);
    for (let i = 0; i < 8; i++) g.vline(vx + i * 16 + 6, vy + 3, 7);
    g.fill(vx + this.prefs.volume * 16 + 2, vy, 9, 13, 'w'); g.rect(vx + this.prefs.volume * 16 + 2, vy, 9, 13);
    g.text('0', vx + 4, vy + 14, { bold: false }); g.text('7', vx + 7 * 16 + 4, vy + 14, { bold: false });
    g.text('Double-click speed', c.x + 150, c.y + 62, { bold: false });
    const [dx, dy] = at(P.dbl);
    ['slow', 'mid', 'fast'].forEach((l, i) => g.button(dx + i * 44, dy, 40, 14, l, { pressed: this.prefs.dbl === DBL[i], bold: false, r: 4 }));
  }
}
