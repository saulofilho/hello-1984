// Calculator (desk accessory): four functions, typed or clicked; Copy takes
// the display, Paste puts a number into it.
import { daMenus, Presser } from './da.js';
import { tw } from '../gfx.js';

const KEYS = [['C', 'E', '±', '*'], ['7', '8', '9', '/'], ['4', '5', '6', '-'], ['1', '2', '3', '+'], ['0', '0', '.', '=']];
const KW = 24, KH = 18, GAP = 4, PAD = 8, DISP = 22;

export class Calculator {
  title = 'Calculator';
  static size = { w: 4 * KW + 3 * GAP + 2 * PAD + 2, h: 19 + PAD + DISP + 6 + 5 * KH + 4 * GAP + PAD + 1 };
  constructor() { Object.assign(this, { cur: '0', acc: null, op: null, fresh: true, p: new Presser() }); }
  get menus() { return daMenus(this); }
  canCopy() { return true; }
  canPaste() { return this.wm.clip?.kind === 'text' && /^-?\d*\.?\d+$/.test(this.wm.clip.text.trim()); }
  menuCopy() { this.wm.setClip({ kind: 'text', text: this.cur }); navigator.clipboard?.writeText(this.cur).catch(() => {}); }
  menuPaste() { if (this.canPaste()) { this.cur = this.wm.clip.text.trim(); this.fresh = true; } }
  onCopy() { this.menuCopy(); return this.cur; }
  onPaste(t) { if (/^-?\d*\.?\d+$/.test(t.trim())) { this.cur = t.trim(); this.fresh = true; } }
  // where a key sits, in client coordinates (the Tour aims with this)
  keyPoint(k) {
    for (let r = 0; r < 5; r++) { const c = KEYS[r].indexOf(k); if (c >= 0) return [PAD + c * (KW + GAP) + KW / 2, PAD + DISP + 6 + r * (KH + GAP) + KH / 2]; }
    return [0, 0];
  }
  keyAt(x, y) {
    const r = Math.floor((y - PAD - DISP - 6) / (KH + GAP)), c = Math.floor((x - PAD) / (KW + GAP));
    if (r < 0 || r > 4 || c < 0 || c > 3) return null;
    return KEYS[r][c];
  }
  show(n) {
    if (!isFinite(n)) return 'Error';
    let s = String(+n.toPrecision(10));
    if (s.length > 12) s = n.toExponential(5);
    return s;
  }
  press(k) {
    const calc = (a, o, b) => ({ '+': a + b, '-': a - b, '*': a * b, '/': a / b }[o]);
    if (/\d/.test(k)) { this.cur = this.fresh || this.cur === '0' ? k : (this.cur + k).slice(0, 12); this.fresh = false; }
    else if (k === '.') { if (this.fresh) { this.cur = '0.'; this.fresh = false; } else if (!this.cur.includes('.')) this.cur += '.'; }
    else if (k === 'C') { this.cur = '0'; this.acc = null; this.op = null; this.fresh = true; }
    else if (k === 'E') { this.cur = '0'; this.fresh = true; }
    else if (k === '±') { this.cur = this.cur.startsWith('-') ? this.cur.slice(1) : this.cur === '0' ? '0' : '-' + this.cur; }
    else if ('+-*/='.includes(k)) {
      if (this.op && !this.fresh) this.cur = this.show(calc(this.acc, this.op, +this.cur));
      this.acc = +this.cur; this.op = k === '=' ? null : k; this.fresh = true;
    }
    this.wm.dirty = true;
  }
  onMouse(type, x, y) {
    const k = this.keyAt(x, y);
    if (type === 'down') this.p.down(k); else if (type === 'move') this.p.move(k);
    else { const h = this.p.up(k); if (h) this.press(h); }
    this.wm.dirty = true;
  }
  onKey(e) {
    const map = { Enter: '=', '=': '=', Escape: 'C', Backspace: 'E', Delete: 'C', c: 'C', C: 'C', e: 'E', E: 'E' };
    const k = map[e.key] ?? ('0123456789.+-*/'.includes(e.key) ? e.key : null);
    if (!k) return false;
    this.press(k); return true;
  }
  draw(g, c) {
    g.fill(c.x, c.y, c.w, c.h, 'w');
    g.rect(c.x + PAD, c.y + PAD, c.w - 2 * PAD, DISP);
    g.text(this.cur, c.x + c.w - PAD - 6 - tw(this.cur), c.y + PAD + 5);
    KEYS.forEach((row, r) => row.forEach((k, i) => {
      if (k === '0' && i === 1) return;
      const wide = k === '0' && i === 0, x = c.x + PAD + i * (KW + GAP), y = c.y + PAD + DISP + 6 + r * (KH + GAP);
      g.button(x, y, wide ? 2 * KW + GAP : KW, KH, k, { pressed: this.p.pressed(k), r: 4 });
    }));
  }
}
