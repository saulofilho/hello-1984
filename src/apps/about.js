// About Hello 1984: the sprout, the name, a line of thanks.
import { ICONS } from '../icons.js';
import { tw } from '../gfx.js';

export class About {
  title = 'About Hello 1984';
  draw(g, c) {
    g.fill(c.x, c.y, c.w, c.h, 'w');
    g.icon(ICONS.sprout, c.x + 16, c.y + 14, 4);
    const x = c.x + 96;
    g.text('Hello 1984', x, c.y + 14, { scale: 2 });
    g.text('version 1.0', x, c.y + 44, { bold: false });
    g.text('An ode to the desk of 1984,', x, c.y + 66, { bold: false });
    g.text('drawn and written from scratch.', x, c.y + 80, { bold: false });
    const s = 'Sibling of Back to 1985';
    g.text(s, c.x + 96, c.y + c.h - 22, { bold: false });
    g.button(c.x + c.w - 78, c.y + c.h - 28, 66, 18, 'Credits', { pressed: this.pressed });
  }
  onMouse(type, x, y) {
    const c = this.wm.chrome(this.win).client, on = x >= c.w - 78 && x < c.w - 12 && y >= c.h - 28 && y < c.h - 10;
    if (type === 'down') this.pressed = on; else if (type === 'move') this.pressed = this.pressed && on;
    else { if (this.pressed && on) this.wm.env.credits(); this.pressed = false; }
    this.wm.dirty = true;
  }
}
