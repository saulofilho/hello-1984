// Wallpaper (desk accessory): picks the tint of the relief around the screen.
// Inside the screen there is no colour, so the choices are words and buttons.
import { TINT_NAMES } from '../relief.js';
import { daMenus } from './da.js';

const ROW = 16;

export class Wallpaper {
  get menus() { return daMenus(this); }
  title = 'Wallpaper';
  constructor(relief) { this.relief = relief; }
  static size = { w: 190, h: 19 + 8 + 5 * ROW + 34 };
  tintPoint(name) { const i = TINT_NAMES.indexOf(name); return [10 + (i >= 5 ? 90 : 0) + 24, 8 + (i % 5) * ROW + 7]; }
  hit(x, y) {
    if (y >= 8 && y < 8 + 5 * ROW) return { tint: TINT_NAMES[Math.floor((y - 8) / ROW) + (x >= 92 ? 5 : 0)] };
    if (y >= 8 + 5 * ROW + 10 && y < 8 + 5 * ROW + 26) return { drift: true };
    return null;
  }
  onMouse(type, x, y) {
    if (type !== 'down') return;
    const h = this.hit(x, y);
    if (h?.tint) this.relief.setTint(h.tint);
    if (h?.drift) this.relief.setDrift(!this.relief.prefs.drift);
    this.wm.dirty = true;
  }
  radio(g, x, y, on) {
    g.bitmap(['..###..', '.#...#.', '#.....#', '#.....#', '#.....#', '.#...#.', '..###..'], x, y, { '#': 'k' });
    if (on) g.fill(x + 2, y + 2, 3, 3);
  }
  draw(g, c) {
    g.fill(c.x, c.y, c.w, c.h, 'w');
    TINT_NAMES.forEach((n, i) => {
      const x = c.x + 10 + (i >= 5 ? 90 : 0), y = c.y + 8 + (i % 5) * ROW;
      this.radio(g, x, y + 3, n === this.relief.tint);
      g.text(n, x + 12, y, { bold: false });
    });
    const y = c.y + 8 + 5 * ROW + 12;
    g.rect(c.x + 10, y + 2, 9, 9);
    if (this.relief.prefs.drift) { g.line(c.x + 10, y + 2, c.x + 18, y + 10); g.line(c.x + 18, y + 2, c.x + 10, y + 10); }
    g.text('Drift slowly', c.x + 26, y, { bold: false });
    g.hline(c.x, y - 6, c.w);
  }
}
