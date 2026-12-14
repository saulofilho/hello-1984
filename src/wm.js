// The window manager: windows STACK (any of them may overlap any other),
// one menu bar sits on top of the screen, alerts are modal. Windows move
// and grow by dragging a dotted outline, as in 1984 — never live.
//
// An app is a plain object: { title, draw(g, client, active), menus,
// onMouse(type, x, y, info) (client coords), onKey(e), tick(), bars ('v'),
// scrollV() → {pos, max, page}, scrollTo(pos), minW, minH, grow, onClose(),
// resize() }. Everything but title and draw is optional.
import { W, H, tw, ARROW, WATCH } from './gfx.js';
import { ICONS } from './icons.js';

export const MENUBAR = 20, TITLE = 19, BAR = 16, ITEM = 16;
const inside = (r, x, y) => r && x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h;
const itemsOf = m => (typeof m.items === 'function' ? m.items() : m.items);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ARROW_UP = ['   #   ', '  #o#  ', ' #ooo# ', '#ooooo#', '###o###', '  #o#  ', '  #o#  ', '  ###  '];
const ARROW_DN = [...ARROW_UP].reverse();
const GROW = ['#####   ', '#ooo#   ', '#ooo####', '#ooo#oo#', '#####oo#', '  #ooo#', '  #oooo#', '  ######'];

export class WM {
  constructor(g, env) {
    Object.assign(this, {
      g, env, wins: [], menu: null, dlg: null, track: null, layer: null, dirty: true,
      mouse: { x: W >> 1, y: H >> 1, down: false, in: false },
    });
  }

  // ---- windows --------------------------------------------------------
  get front() { return this.wins.at(-1) || null; }
  open(app, rect = {}) {
    const n = this.wins.length;
    const w = { app, x: rect.x ?? 24 + n * 18, y: rect.y ?? 40 + n * 18, w: rect.w ?? 260, h: rect.h ?? 160 };
    app.wm = this; app.win = w;
    this.wins.push(w); app.resize?.();
    this.dirty = true;
    return w;
  }
  close(w) {
    if (w.app.onClose?.() === false) return;
    this.wins = this.wins.filter(x => x !== w);
    this.dirty = true;
  }
  select(w) {
    if (this.front === w) return;
    this.wins = this.wins.filter(x => x !== w).concat(w);
    this.dirty = true;
  }
  find(test) { return this.wins.find(w => test(w.app)); }
  // Clean Up: a neat cascade, front window last.
  cleanUp() {
    this.wins.forEach((w, i) => { w.x = 12 + i * 20; w.y = MENUBAR + 10 + i * 20; });
    this.dirty = true;
  }
  chrome(w) {
    const { x, y } = w, bars = w.app.bars === 'v';
    const c = {
      frame: { x, y, w: w.w, h: w.h },
      title: { x, y, w: w.w, h: TITLE },
      close: { x: x + 8, y: y + 4, w: 11, h: 11 },
      client: { x: x + 1, y: y + TITLE, w: w.w - 2 - (bars ? BAR - 1 : 0), h: w.h - TITLE - 1 },
    };
    if (bars) {
      c.vbar = { x: x + w.w - BAR, y: y + TITLE - 1, w: BAR, h: w.h - TITLE + 1 - (BAR - 1) };
      c.grow = { x: x + w.w - BAR, y: y + w.h - BAR, w: BAR, h: BAR };
    } else if (w.app.grow) c.grow = { x: x + w.w - BAR + 1, y: y + w.h - BAR + 1, w: BAR - 1, h: BAR - 1 };
    return c;
  }
  winAt(x, y) { for (let i = this.wins.length - 1; i >= 0; i--) if (inside(this.wins[i], x, y)) return this.wins[i]; return null; }

  // ---- menus ----------------------------------------------------------
  menus() {
    const sys = {
      label: '\u0001', items: () => [
        { label: 'About Hello 1984…', action: () => this.env.about() },
        '-',
        ...this.env.accessories().map(a => ({ label: a.label, action: a.open })),
      ],
    };
    const f = this.front?.app;
    const mine = typeof f?.menus === 'function' ? f.menus() : f?.menus;
    return [sys, ...(mine ?? this.env.deskMenus())];
  }
  titles() {
    let x = 10;
    return this.menus().map(m => {
      const w = m.label === '\u0001' ? 16 : tw(m.label);
      const t = { m, x: x - 6, w: w + 12, tx: x };
      x += w + 14;
      return t;
    });
  }
  titleAt(x, y) { return y < MENUBAR - 1 ? this.titles().findIndex(t => x >= t.x && x < t.x + t.w) : -1; }
  menuBox(i) {
    const t = this.titles()[i], items = itemsOf(t.m);
    let wd = 0;
    for (const it of items) if (it !== '-') wd = Math.max(wd, tw(it.label) + (it.key ? 34 : 0));
    const w = wd + 30, h = items.length * ITEM + 2;
    return { x: clamp(t.x, 0, W - w - 2), y: MENUBAR - 1, w, h, items };
  }
  itemAt(x, y) {
    if (!this.menu) return -1;
    const b = this.menuBox(this.menu.i);
    if (!inside(b, x, y)) return -1;
    const k = Math.floor((y - b.y - 1) / ITEM), it = b.items[k];
    return it && it !== '-' && !it.disabled ? k : -1;
  }
  choose(it) { this.menu = null; this.dirty = true; it?.action?.(); }

  // ---- alerts ---------------------------------------------------------
  // buttons: [{ label, action, def, cancel }]; the default button wears a ring.
  alert(lines, buttons = [{ label: 'OK', def: true }], icon = 'say') {
    const msg = Array.isArray(lines) ? lines.join('\n') : lines;
    const w = 300, textW = w - 76;
    const wrapped = this.g.wrap(msg, textW, true);
    const bh = 20, bw = Math.max(60, ...buttons.map(b => tw(b.label) + 24));
    const h = Math.max(64, 18 + wrapped.length * 14) + bh + 24;
    const x = (W - w) >> 1, y = Math.max(MENUBAR + 30, (H - h) >> 1) - 20;
    const bs = buttons.map((b, i) => ({ ...b, x: x + w - 16 - (buttons.length - i) * (bw + 12) + 12, y: y + h - bh - 14, w: bw, h: bh }));
    this.dlg = { x, y, w, h, lines: wrapped, buttons: bs, icon, press: null };
    this.menu = null; this.track = null; this.dirty = true;
  }
  endDialog(b) { this.dlg = null; this.dirty = true; b?.action?.(); }

  // ---- input ----------------------------------------------------------
  move(x, y) {
    const m = this.mouse; m.x = x; m.y = y; m.in = true; this.dirty = true;
    if (this.layer) return;
    const t = this.track;
    if (this.menu && m.down) {
      const i = this.titleAt(x, y);
      if (i >= 0 && i !== this.menu.i) this.menu = { i, hot: -1, sticky: false };
      this.menu.hot = this.itemAt(x, y);
    } else if (this.menu) this.menu.hot = this.itemAt(x, y);
    if (!t) return;
    if (t.kind === 'drag') { t.nx = t.w.x + x - t.sx; t.ny = clamp(t.w.y + y - t.sy, MENUBAR + 1, H - 8); }
    else if (t.kind === 'grow') {
      const a = t.w.app;
      t.nw = clamp(t.w.w + x - t.sx, a.minW ?? 120, W * 2); t.nh = clamp(t.w.h + y - t.sy, a.minH ?? 70, H * 2);
    } else if (t.kind === 'close' || t.kind === 'button') t.in = inside(t.r, x, y);
    else if (t.kind === 'thumb') t.pos = clamp(t.p0 + Math.round((y - t.sy) * t.max / Math.max(1, t.travel)), 0, t.max);
    else if (t.kind === 'client') t.w.app.onMouse?.('move', ...this.local(t.w, x, y));
  }
  local(w, x, y) { const c = this.chrome(w).client; return [x - c.x, y - c.y]; }

  down(x, y, info = {}) {
    this.mouse.down = true; this.dirty = true;
    if (this.layer) { this.layer.down?.(x, y); return; }
    if (this.dlg) {
      const b = this.dlg.buttons.find(b => inside(b, x, y));
      if (b) this.track = { kind: 'button', b, r: b, in: true };
      else this.env.beep();
      return;
    }
    const ti = this.titleAt(x, y);
    if (ti >= 0) { this.menu = { i: ti, hot: -1, sticky: !this.menu || this.menu.i !== ti, fresh: true }; return; }
    if (this.menu) {
      const k = this.itemAt(x, y);
      if (k >= 0) { this.menu.hot = k; return; }   // choose on release
      this.menu = null;
    }
    const w = this.winAt(x, y);
    if (!w) return;
    const wasFront = this.front === w;
    this.select(w);
    const c = this.chrome(w);
    if (wasFront && inside(c.close, x, y)) { this.track = { kind: 'close', w, r: c.close, in: true }; return; }
    if (inside(c.title, x, y)) { this.track = { kind: 'drag', w, sx: x, sy: y, nx: w.x, ny: w.y }; return; }
    if (c.grow && inside(c.grow, x, y)) { this.track = { kind: 'grow', w, sx: x, sy: y, nw: w.w, nh: w.h }; return; }
    if (c.vbar && inside(c.vbar, x, y)) { if (wasFront) this.barDown(w, c.vbar, y); return; }
    if (!wasFront) return;                              // the first click only brings a window forward
    if (inside(c.client, x, y)) {
      this.track = { kind: 'client', w };
      w.app.onMouse?.('down', ...this.local(w, x, y), info);
    }
  }
  up(x, y) {
    this.mouse.down = false; this.dirty = true;
    const t = this.track; this.track = null;
    if (this.layer) return;
    if (this.menu) {
      const k = this.itemAt(x, y);
      if (k >= 0) { this.choose(this.menuBox(this.menu.i).items[k]); return; }
      if (this.menu.fresh && this.titleAt(x, y) === this.menu.i && this.menu.sticky) { this.menu.fresh = false; return; }
      this.menu = null; return;
    }
    if (!t) return;
    if (t.kind === 'button' && t.in) this.endDialog(t.b);
    else if (t.kind === 'close' && t.in) this.close(t.w);
    else if (t.kind === 'drag') { t.w.x = t.nx; t.w.y = t.ny; }
    else if (t.kind === 'grow') { t.w.w = t.nw; t.w.h = t.nh; t.w.app.resize?.(); }
    else if (t.kind === 'thumb') t.w.app.scrollTo?.(t.pos);
    else if (t.kind === 'client') t.w.app.onMouse?.('up', ...this.local(t.w, x, y));
  }

  // ---- scroll bars ----------------------------------------------------
  barParts(v) {
    const up = { x: v.x, y: v.y, w: BAR, h: BAR }, dn = { x: v.x, y: v.y + v.h - BAR, w: BAR, h: BAR };
    return { up, dn, track: { x: v.x, y: v.y + BAR - 1, w: BAR, h: v.h - 2 * BAR + 2 } };
  }
  thumb(w, v) {
    const s = w.app.scrollV?.(); if (!s || s.max <= 0) return null;
    const p = this.barParts(v), travel = p.track.h - BAR;
    const pos = this.track?.kind === 'thumb' && this.track.w === w ? this.track.pos : s.pos;
    return { x: v.x, y: p.track.y + Math.round(travel * pos / s.max), w: BAR, h: BAR, travel, s };
  }
  barDown(w, v, y) {
    const s = w.app.scrollV?.(); if (!s || s.max <= 0) return;
    const p = this.barParts(v), th = this.thumb(w, v), x = v.x + 1;
    const step = d => w.app.scrollTo?.(clamp(w.app.scrollV().pos + d, 0, s.max));
    if (inside(p.up, x, y)) this.track = { kind: 'repeat', w, fn: () => step(-1), r: p.up };
    else if (inside(p.dn, x, y)) this.track = { kind: 'repeat', w, fn: () => step(1), r: p.dn };
    else if (th && inside(th, x, y)) { this.track = { kind: 'thumb', w, sy: y, p0: s.pos, pos: s.pos, max: s.max, travel: th.travel }; return; }
    else if (th) { const d = y < th.y ? -s.page : s.page; this.track = { kind: 'repeat', w, fn: () => step(d), r: null }; }
    this.track?.fn(); this.track && (this.track.wait = 3);
  }

  // ---- keyboard -------------------------------------------------------
  key(e) {
    if (this.layer) { this.layer.key?.(e); return true; }
    if (this.dlg) {
      const b = e.key === 'Enter' ? this.dlg.buttons.find(b => b.def) : e.key === 'Escape' ? this.dlg.buttons.find(b => b.cancel) : null;
      if (b) this.endDialog(b);
      return true;
    }
    if (e.key === 'Escape' && this.menu) { this.menu = null; this.dirty = true; return true; }
    return !!this.front?.app.onKey?.(e);
  }
  // ⌘/Ctrl + letter: find the menu item that owns it and flash its title.
  shortcut(e) {
    if (this.dlg || this.layer) return false;
    const k = e.key.toUpperCase();
    const ts = this.titles();
    for (let i = 0; i < ts.length; i++)
      for (const it of itemsOf(ts[i].m))
        if (it !== '-' && it.key === k && !it.disabled) {
          this.flash = { i, until: performance.now() + 120 };
          it.action?.(); this.dirty = true;
          return true;
        }
    return false;
  }

  tick() {
    const t = this.track;
    if (t?.kind === 'repeat' && this.mouse.down && (!t.r || inside(t.r, this.mouse.x, this.mouse.y))) {
      if (t.wait > 0) t.wait--; else t.fn();
    }
    for (const w of this.wins) if (w.app.tick?.()) this.dirty = true;
    if (this.flash && performance.now() > this.flash.until) { this.flash = null; this.dirty = true; }
  }

  // ---- drawing --------------------------------------------------------
  draw() {
    const g = this.g;
    this.dirty = false;
    if (this.layer) { this.layer.draw(g); this.corners(); return; }
    g.pat(0, 0, W, H, this.env.desk?.() ?? 'gray');
    this.env.drawDesk?.(g);
    for (const w of this.wins) this.drawWin(w, w === this.front);
    this.drawBar();
    if (this.menu) this.drawMenu();
    if (this.dlg) this.drawDialog();
    const t = this.track;
    if (t?.kind === 'drag') g.xorFrame(t.nx, t.ny, t.w.w, t.w.h);
    if (t?.kind === 'grow') g.xorFrame(t.w.x, t.w.y, t.nw, t.nh);
    this.corners();
    if (this.mouse.in) g.bitmap(this.env.busy?.() ? WATCH : ARROW, this.mouse.x, this.mouse.y);
  }
  // The screen's own rounded corners.
  corners() {
    const g = this.g, R = [3, 1, 1];
    R.forEach((n, j) => {
      g.fill(0, j, n, 1); g.fill(W - n, j, n, 1);
      g.fill(0, H - 1 - j, n, 1); g.fill(W - n, H - 1 - j, n, 1);
    });
  }
  drawWin(w, active) {
    const g = this.g, c = this.chrome(w), { x, y } = w;
    g.fill(x + 1, y + w.h, w.w, 1); g.fill(x + w.w, y + 1, 1, w.h);   // 1-px shadow
    g.box(x, y, w.w, w.h);
    g.hline(x, y + TITLE - 1, w.w);
    const title = w.app.title, ttw = tw(title) + 12, tx = x + ((w.w - ttw) >> 1);
    if (active) {
      for (let i = 4; i <= 14; i += 2) g.hline(x + 2, y + i, w.w - 4);
      g.fill(c.close.x - 1, c.close.y - 1, 13, 13, 'w'); g.rect(c.close.x, c.close.y, 11, 11);
      const t = this.track;
      if (t?.kind === 'close' && t.w === w && t.in) {
        for (const [dx, dy] of [[2, 2], [8, 2], [2, 8], [8, 8], [5, 1], [5, 9], [1, 5], [9, 5], [3, 3], [7, 3], [3, 7], [7, 7]]) g.fill(c.close.x + dx, c.close.y + dy, 1, 1);
      }
    }
    g.fill(tx, y + 2, ttw, TITLE - 4, 'w');
    g.text(title, tx + 6, y + 3);
    g.clip(c.client.x, c.client.y, c.client.w, c.client.h, () => w.app.draw(g, c.client, active));
    if (c.vbar) this.drawBar1(w, c.vbar, active);
    if (c.grow) {
      if (!c.vbar) g.box(c.grow.x - 1, c.grow.y - 1, c.grow.w + 1, c.grow.h + 1);
      else g.rect(c.grow.x, c.grow.y, c.grow.w, c.grow.h);
      if (active) g.bitmap(GROW, c.grow.x + 4, c.grow.y + 4);
    }
  }
  drawBar1(w, v, active) {
    const g = this.g;
    g.box(v.x, v.y, v.w, v.h);
    if (!active) return;
    const p = this.barParts(v), th = this.thumb(w, v), t = this.track;
    const hot = r => t?.kind === 'repeat' && t.r === r && inside(r, this.mouse.x, this.mouse.y);
    if (th) { g.pat(p.track.x + 1, p.track.y + 1, BAR - 2, p.track.h - 2, 'gray'); g.box(th.x, th.y, th.w, th.h); }
    g.rect(p.up.x, p.up.y, BAR, BAR); g.rect(p.dn.x, p.dn.y, BAR, BAR);
    const map = r => (hot(r) ? { '#': 'k', o: 'k' } : { '#': 'k', o: 'w' });
    g.bitmap(ARROW_UP, p.up.x + 4, p.up.y + 4, map(p.up));
    g.bitmap(ARROW_DN, p.dn.x + 4, p.dn.y + 4, map(p.dn));
  }
  drawBar() {
    const g = this.g;
    g.fill(0, 0, W, MENUBAR - 1, 'w'); g.hline(0, MENUBAR - 1, W);
    this.titles().forEach((t, i) => {
      if (t.m.label === '\u0001') g.icon(ICONS.sprout, t.tx, 2);
      else g.text(t.m.label, t.tx, 3);
      if (this.menu?.i === i || this.flash?.i === i) g.invert(t.x, 0, t.w, MENUBAR - 1);
    });
  }
  drawMenu() {
    const g = this.g, b = this.menuBox(this.menu.i);
    g.fill(b.x + 1, b.y + b.h, b.w, 1); g.fill(b.x + b.w, b.y + 1, 1, b.h);
    g.box(b.x, b.y, b.w, b.h);
    b.items.forEach((it, k) => {
      const y = b.y + 1 + k * ITEM;
      if (it === '-') { for (let i = b.x + 1; i < b.x + b.w - 1; i += 2) g.fill(i, y + 8, 1, 1); return; }
      g.text(it.label, b.x + 14, y + 2);
      if (it.check) g.text('✓', b.x + 3, y + 2, { bold: false });
      if (it.key) g.text('⌘' + it.key, b.x + b.w - 30, y + 2);
      if (it.disabled) g.dim(b.x + 1, y, b.w - 2, ITEM);
      else if (this.menu.hot === k) g.invert(b.x + 1, y, b.w - 2, ITEM);
    });
  }
  drawDialog() {
    const g = this.g, d = this.dlg;
    g.box(d.x, d.y, d.w, d.h);
    g.rect(d.x + 3, d.y + 3, d.w - 6, d.h - 6); g.rect(d.x + 4, d.y + 4, d.w - 8, d.h - 8);
    g.icon(ICONS[d.icon] ?? ICONS.say, d.x + 18, d.y + 16, 2);
    d.lines.forEach((l, i) => g.text(l, d.x + 62, d.y + 18 + i * 14));
    for (const b of d.buttons) {
      g.roundRect(b.x, b.y, b.w, b.h, 6, 'k', 1, 'w');
      g.text(b.label, b.x + ((b.w - tw(b.label)) >> 1), b.y + 4);
      if (b.def) g.roundRect(b.x - 4, b.y - 4, b.w + 8, b.h + 8, 9, 'k', 3);
      const t = this.track;
      if (t?.kind === 'button' && t.b === b && t.in) { g.roundRect(b.x, b.y, b.w, b.h, 6, 'k', 1, 'k'); g.text(b.label, b.x + ((b.w - tw(b.label)) >> 1), b.y + 4, { col: 'w' }); }
    }
  }
}
