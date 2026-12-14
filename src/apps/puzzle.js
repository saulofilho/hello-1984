// Puzzle (desk accessory): fifteen numbered tiles and one gap. Click a tile
// next to the gap to slide it. In order, the board shows a sprout.
import { ICONS } from '../icons.js';
import { daMenus } from './da.js';

const T = 26;

export class Puzzle {
  get menus() { return daMenus(this); }
  title = 'Puzzle';
  static size = { w: 4 * T + 10, h: 19 + 4 * T + 9 };
  constructor() { this.tiles = [...Array(15).keys()].map(i => i + 1).concat(0); this.shuffle(); }
  solved() { return this.tiles.every((t, i) => t === (i === 15 ? 0 : i + 1)); }
  shuffle() {
    // random legal moves keep the puzzle solvable
    let gap = this.tiles.indexOf(0);
    for (let n = 0; n < 300; n++) {
      const opts = [gap - 4, gap + 4, gap % 4 ? gap - 1 : -1, gap % 4 < 3 ? gap + 1 : -1].filter(i => i >= 0 && i < 16);
      const k = opts[Math.floor(Math.random() * opts.length)];
      [this.tiles[gap], this.tiles[k]] = [this.tiles[k], this.tiles[gap]]; gap = k;
    }
    this.won = false;
  }
  slide(k) {
    const gap = this.tiles.indexOf(0), r = a => Math.floor(a / 4), c = a => a % 4;
    if (r(k) === r(gap)) { const d = Math.sign(gap - k); for (let i = gap; i !== k; i -= d) this.tiles[i] = this.tiles[i - d]; this.tiles[k] = 0; }
    else if (c(k) === c(gap)) { const d = Math.sign(gap - k) * 4; for (let i = gap; i !== k; i -= d) this.tiles[i] = this.tiles[i - d]; this.tiles[k] = 0; }
    else { this.wm.env.beep(); return; }
    this.won = this.solved();
  }
  onMouse(type, x, y) {
    if (type !== 'down') return;
    if (this.won) { this.shuffle(); this.wm.dirty = true; return; }
    const i = Math.floor((x - 4) / T), j = Math.floor((y - 4) / T);
    if (i >= 0 && i < 4 && j >= 0 && j < 4) this.slide(j * 4 + i);
    this.wm.dirty = true;
  }
  draw(g, c) {
    g.pat(c.x, c.y, c.w, c.h, 'gray');
    if (this.won) {
      g.fill(c.x + 4, c.y + 4, 4 * T, 4 * T, 'w'); g.rect(c.x + 4, c.y + 4, 4 * T, 4 * T);
      g.icon(ICONS.sprout, c.x + 4 + (4 * T - 64) / 2, c.y + 10, 4);
      g.center('In order!', c.x, c.w, c.y + 4 * T - 12);
      return;
    }
    this.tiles.forEach((t, k) => {
      if (!t) return;
      const x = c.x + 4 + (k % 4) * T, y = c.y + 4 + Math.floor(k / 4) * T;
      g.box(x, y, T - 1, T - 1); g.hline(x + 1, y + T - 2, T - 2); g.vline(x + T - 2, y + 1, T - 2);
      g.center(String(t), x, T - 1, y + 7);
    });
  }
}
