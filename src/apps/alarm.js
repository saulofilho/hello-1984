// Alarm Clock (desk accessory): the time, the date, and one alarm that
// beeps and blinks the sprout when its minute comes.
import { Presser, daMenus } from './da.js';
import { tw } from '../gfx.js';

const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const hm = (h, m) => `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
const UP = ['...#...', '..###..', '.#####.', '#######'], DN = [...UP].reverse();

export class AlarmClock {
  get menus() { return daMenus(this); }
  title = 'Alarm Clock';
  static size = { w: 210, h: 19 + 104 };
  constructor(prefs) { this.prefs = prefs; this.p = new Presser(); this.last = ''; this.ring = 0; this.prefs.alarm ??= { h: 7, m: 0, on: false }; }
  get a() { return this.prefs.alarm; }
  parts() {
    return { hUp: { x: 120, y: 66, w: 12, h: 8 }, hDn: { x: 120, y: 76, w: 12, h: 8 }, mUp: { x: 136, y: 66, w: 12, h: 8 }, mDn: { x: 136, y: 76, w: 12, h: 8 }, on: { x: 158, y: 68, w: 40, h: 14 } };
  }
  partAt(x, y) { const P = this.parts(); return Object.keys(P).find(k => x >= P[k].x && y >= P[k].y && x < P[k].x + P[k].w && y < P[k].y + P[k].h) ?? null; }
  onMouse(type, x, y) {
    const k = this.partAt(x, y);
    if (type === 'down') this.p.down(k); else if (type === 'move') this.p.move(k);
    else {
      const h = this.p.up(k), a = this.a;
      if (h === 'hUp') a.h = (a.h + 1) % 24; if (h === 'hDn') a.h = (a.h + 23) % 24;
      if (h === 'mUp') a.m = (a.m + 1) % 60; if (h === 'mDn') a.m = (a.m + 59) % 60;
      if (h === 'on') a.on = !a.on;
      if (h) { this.prefs.save(); this.ring = 0; }
    }
    this.wm.dirty = true;
  }
  tick() {
    const d = new Date(), s = d.toTimeString().slice(0, 8);
    if (s === this.last) return false;
    this.last = s;
    if (this.a.on && d.getHours() === this.a.h && d.getMinutes() === this.a.m && d.getSeconds() === 0) this.ring = 6;
    if (this.ring > 0) { this.ring--; this.wm.env.beep(); }
    return true;
  }
  draw(g, c) {
    g.fill(c.x, c.y, c.w, c.h, 'w');
    const d = new Date(), t = `${hm(d.getHours(), d.getMinutes()).replace(' ', `:${String(d.getSeconds()).padStart(2, '0')} `)}`;
    g.center(t, c.x, c.w, c.y + 8, { scale: 2 });
    g.center(`${days[d.getDay()]}, ${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}`, c.x, c.w, c.y + 38, { bold: false });
    g.hline(c.x, c.y + 58, c.w);
    g.icon(['....##....', '...#..#...', '..#....#..', '..#....#..', '..#....#..', '.#......#.', '##########', '....##....'], c.x + 10, c.y + 70);
    g.text(hm(this.a.h, this.a.m), c.x + 26, c.y + 68);
    const P = this.parts(), at = r => ({ x: c.x + r.x, y: c.y + r.y });
    for (const [k, b] of [['hUp', UP], ['hDn', DN], ['mUp', UP], ['mDn', DN]]) {
      const q = at(P[k]); g.rect(q.x, q.y, 12, 8);
      g.bitmap(b, q.x + 3, q.y + 2, { '#': 'k' });
      if (this.p.pressed(k)) g.invert(q.x, q.y, 12, 8);
    }
    const o = at(P.on);
    g.button(o.x, o.y, 40, 14, this.a.on ? 'On' : 'Off', { pressed: this.p.pressed('on') !== this.a.on, r: 4 });
    if (this.ring % 2) g.invert(c.x, c.y, c.w, c.h);
  }
}
