// Full screens: the boot (a sprout on a screen, then a hello) and the credits.
import { W, H, tw } from './gfx.js';
import { ICONS } from './icons.js';

const BOOT_T = 1100, HELLO_T = 2400;

export class Boot {
  constructor(done, sing) { Object.assign(this, { done, sing, t0: performance.now(), sung: false }); }
  cursor = false;
  get t() { return performance.now() - this.t0; }
  tick() {
    if (!this.sung && this.t > 250) { this.sung = true; this.sing?.(); }
    if (this.t > HELLO_T) this.done();
    return true;
  }
  down() { this.done(); }
  key() { this.done(); }
  draw(g) {
    g.pat(0, 0, W, H, 'gray');
    if (this.t < BOOT_T) {
      // the boot face: a little screen with a sprout growing in it
      const k = 3, x = (W - 16 * k) >> 1, y = ((H - 16 * k) >> 1) - 10;
      g.fill(x - 10, y - 10, 16 * k + 20, 16 * k + 20, 'w'); g.rect(x - 10, y - 10, 16 * k + 20, 16 * k + 20);
      g.icon(ICONS.boot, x, y, k);
      return;
    }
    const w = 280, h = 76, x = (W - w) >> 1, y = ((H - h) >> 1) - 10;
    g.box(x, y, w, h); g.rect(x + 3, y + 3, w - 6, h - 6); g.rect(x + 4, y + 4, w - 8, h - 8);
    g.icon(ICONS.sprout, x + 20, y + 14, 3);
    g.text('Hello.', x + 84, y + 14, { scale: 2 });
    g.text('This is 1984, made new.', x + 86, y + 46, { bold: false });
  }
}

const LINES = [
  ['Hello 1984', 'title'],
  ['an ode to the desk of 1984', 'sub'],
  ['', ''],
  ['Everything inside this screen was drawn, written and', ''],
  ['composed for this project: the letters, the icons, the', ''],
  ['programs, the words and the waltz.', ''],
  ['', ''],
  ['With thanks to the first Macintosh (1984) and the people', ''],
  ['who designed it, and to Basic Apple Guy, whose collection', ''],
  ['of the 2024 Macintosh wallpapers gave the room its relief.', ''],
  ['', ''],
  ['A sibling of Back to 1985.', ''],
  ['', ''],
  ['Not made by or with Apple. Macintosh is a trademark of Apple Inc.', 'small'],
];

export class Credits {
  constructor(done) { this.done = done; this.t0 = performance.now(); }
  down() { this.done(); }
  key() { this.done(); }
  tick() { return performance.now() - this.t0 < 1200; }
  draw(g) {
    g.fill(0, 0, W, H, 'w');
    g.icon(ICONS.sprout, (W - 48) >> 1, 18, 3);
    let y = 78;
    for (const [s, kind] of LINES) {
      if (kind === 'title') { g.center(s, 0, W, y, { scale: 2 }); y += 28; continue; }
      g.center(s, 0, W, y, { bold: kind === 'sub' });
      y += kind === 'sub' ? 16 : 14;
    }
    const s = 'Click to go back.';
    g.text(s, (W - tw(s, false)) >> 1, H - 22, { bold: false });
  }
}
