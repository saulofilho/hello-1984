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
    g.text('version 0.1 — the core', x, c.y + 44, { bold: false });
    g.text('An ode to the desk of 1984,', x, c.y + 66, { bold: false });
    g.text('drawn and written from scratch.', x, c.y + 80, { bold: false });
    const s = 'Sibling of Back to 1985';
    g.text(s, c.x + c.w - tw(s, false) - 10, c.y + c.h - 18, { bold: false });
  }
}
