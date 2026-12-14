// Show Clipboard: what Cut or Copy last put aside, text or picture.
import { picCanvas } from '../editor.js';

export class ClipboardView {
  title = 'Clipboard';
  grow = true; minW = 160; minH = 80;
  draw(g, c) {
    g.fill(c.x, c.y, c.w, c.h, 'w');
    const clip = this.wm.clip;
    if (!clip) { g.text('The Clipboard is empty.', c.x + 10, c.y + 8, { bold: false }); return; }
    if (clip.kind === 'pict') { g.g.drawImage(picCanvas(clip.pic), c.x + 8, c.y + 8); return; }
    g.wrap(clip.text, c.w - 20, false).slice(0, 40).forEach((l, i) => g.text(l, c.x + 8, c.y + 6 + i * 14, { bold: false }));
  }
}
