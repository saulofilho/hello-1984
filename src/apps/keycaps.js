// Key Caps (desk accessory): a keyboard that shows which key you press,
// and a line where what you type appears. Shift shows the capitals.
import { daMenus } from './da.js';
import { tw } from '../gfx.js';

const ROWS = [
  ['`1234567890-=', 0], ['qwertyuiop[]\\', 14], ["asdfghjkl;'", 18], ['zxcvbnm,./', 34],
];
const SHIFT = { '`': '~', 1: '!', 2: '@', 3: '#', 4: '$', 5: '%', 6: '^', 7: '&', 8: '*', 9: '(', 0: ')', '-': '_', '=': '+', '[': '{', ']': '}', '\\': '|', ';': ':', "'": '"', ',': '<', '.': '>', '/': '?' };
const K = 18;

export class KeyCaps {
  title = 'Key Caps';
  static size = { w: 13 * K + 34 + 12, h: 19 + 26 + 5 * K + 18 };
  constructor() { this.line = ''; this.down = null; this.shift = false; this.mouseKey = null; }
  get menus() { return daMenus(this); }
  canCopy() { return !!this.line; }
  canPaste() { return this.wm.clip?.kind === 'text'; }
  menuCopy(cut) { this.wm.setClip({ kind: 'text', text: this.line }); navigator.clipboard?.writeText(this.line).catch(() => {}); if (cut) this.line = ''; this.wm.dirty = true; return this.line; }
  menuPaste() { this.line = (this.line + this.wm.clip.text.split('\n')[0]).slice(-40); }
  clear() { this.line = ''; }
  onCopy(cut) { const t = this.line; this.menuCopy(cut); return t; }
  onPaste(t) { this.line = (this.line + t.split('\n')[0]).slice(-40); }
  keys() {
    const out = [];
    ROWS.forEach(([row, off], r) => [...row].forEach((ch, i) => out.push({ ch, x: 8 + off + i * K, y: 26 + r * K, w: K - 1 })));
    out.push({ ch: ' ', x: 8 + 3.5 * K, y: 26 + 4 * K, w: 6 * K, label: '' });
    out.push({ ch: 'Shift', x: 8, y: 26 + 3 * K, w: 32, label: 'shift' });
    out.push({ ch: 'Backspace', x: 8 + 13 * K + 2, y: 26, w: 28, label: 'del' });
    out.push({ ch: 'Enter', x: 8 + 18 + 11 * K, y: 26 + 2 * K, w: 32, label: 'ret' });
    return out;
  }
  keyAt(x, y) { return this.keys().find(k => x >= k.x && y >= k.y && x < k.x + k.w && y < k.y + K - 1); }
  type(ch) {
    if (ch === 'Backspace') this.line = this.line.slice(0, -1);
    else if (ch === 'Enter') this.line = '';
    else if (ch.length === 1) this.line = (this.line + ch).slice(-40);
  }
  onKey(e) {
    this.shift = e.shiftKey;
    const base = e.key.length === 1 ? (Object.entries(SHIFT).find(([, v]) => v === e.key)?.[0] ?? e.key.toLowerCase()) : e.key;
    this.down = base; clearTimeout(this.t); this.t = setTimeout(() => { this.down = null; this.wm.dirty = true; }, 160);
    this.type(e.key.length === 1 ? e.key : e.key);
    return true;
  }
  onMouse(type, x, y) {
    const k = this.keyAt(x, y);
    if (type === 'down' && k) { if (k.ch === 'Shift') this.shift = !this.shift; else { this.mouseKey = k.ch; this.type(this.shift && k.ch.length === 1 ? SHIFT[k.ch] ?? k.ch.toUpperCase() : k.ch); } }
    if (type === 'up') this.mouseKey = null;
    this.wm.dirty = true;
  }
  draw(g, c) {
    g.fill(c.x, c.y, c.w, c.h, 'w');
    g.rect(c.x + 8, c.y + 4, c.w - 16, 16);
    g.text(this.line, c.x + 12, c.y + 6, { bold: false });
    g.vline(c.x + 12 + tw(this.line, false), c.y + 6, 12);
    for (const k of this.keys()) {
      const x = c.x + k.x, y = c.y + k.y, cap = k.label ?? (this.shift ? SHIFT[k.ch] ?? k.ch.toUpperCase() : k.ch);
      const on = this.down === k.ch || this.mouseKey === k.ch || (k.ch === 'Shift' && this.shift);
      g.roundRect(x, y, k.w, K - 2, 3, 'k', 1, on ? 'k' : 'w');
      g.text(cap, x + ((k.w - tw(cap, false)) >> 1), y + 2, { bold: false, col: on ? 'w' : 'k' });
    }
  }
}
