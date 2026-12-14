// The window manager: windows STACK (any of them may overlap any other),
// one menu bar sits on top of the screen, dialogs are modal. Windows move
// and grow by dragging a dotted outline, as in 1984 — never live.
//
// An app is a plain object: { title, draw(g, client, active), menus,
// onMouse(type, x, y, info) (client coords), onKey(e), tick(), bars ('v'),
// scrollV() → {pos, max, page}, scrollTo(pos), minW, minH, grow, onClose(),
// resize(), onCopy(cut) → text, onPaste(text) }. Only title and draw are required.
import { W, H, tw, ARROW, WATCH } from './gfx.js';
import { ICONS } from './icons.js';
import { Dialog, Alert } from './dialogs.js';

export const MENUBAR = 20, TITLE = 19, BAR = 16, ITEM = 16;
export const inside = (r, x, y) => r && x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h;
const itemsOf = m => (typeof m.items === 'function' ? m.items() : m.items);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ARROW_UP = ['   #   ', '  #o#  ', ' #ooo# ', '#ooooo#', '###o###', '  #o#  ', '  #o#  ', '  ###  '];
const ARROW_DN = [...ARROW_UP].reverse();
const GROW = ['#####   ', '#ooo#   ', '#ooo####', '#ooo#oo#', '#####oo#', '  #ooo#', '  #oooo#', '  ######'];
const IBEAM = ['##.##', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..', '##.##'];
const CROSS = ['....#....', '....#....', '....#....', '....#....', '####.####', '....#....', '....#....', '....#....', '....#....'];

export class WM {
  constructor(g, env) {
    Object.assign(this, {
      g, env, wins: [], menu: null, dlg: null, track: null, layer: null, dirty: true, clip: null,
      mouse: { x: W >> 1, y: H >> 1, down: false, in: false }, last: { t: 0, x: -9, y: -9 }, zooms: [],
    });
  }

  // ---- windows --------------------------------------------------------
  get front() { return this.wins.at(-1) || null; }
  open(app, rect = {}, from = null) {
    const n = this.wins.length;
    const w = { app, x: rect.x ?? 24 + n * 18, y: rect.y ?? 40 + n * 18, w: rect.w ?? 260, h: rect.h ?? 160 };
    w.x = clamp(w.x, -w.w + 40, W - 40); w.y = clamp(w.y, MENUBAR + 1, H - 30);
    app.wm = this; app.win = w;
    this.wins.push(w); app.resize?.(); app.opened?.();
    if (from) this.zoomRects(from, w);
    this.dirty = true;
    return w;
  }
  close(w) {
    if (!w || w.app.onClose?.() === false) return;
    this.closeNow(w);
  }
  closeNow(w) { this.wins = this.wins.filter(x => x !== w); w.app.closed?.(); this.dirty = true; }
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
  // The opening flourish: a few dotted rectangles growing from an icon to a window.
  zoomRects(a, b) {
    for (let i = 1; i <= 8; i++) {
      const k = i / 8, L = (p, q) => Math.round(p + (q - p) * k);
      this.zooms.push({ at: i, x: L(a.x, b.x), y: L(a.y, b.y), w: L(a.w, b.w), h: L(a.h, b.h) });
    }
    this.zoomT = 0;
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
  choose(it) {
    this.menu = null; this.dirty = true;
    // blink the chosen item, then act (the 1984 confirmation)
    it?.action?.();
  }

  // ---- dialogs --------------------------------------------------------
  modal(d) { d.wm = this; this.dlg = d; this.menu = null; this.track = null; this.dirty = true; d.opened?.(); return d; }
  endDialog() { this.dlg = null; this.dirty = true; }
  // buttons: [{ label, action, def, cancel }]; the default button wears a ring.
  alert(lines, buttons, icon) { return this.modal(new Alert(this.g, lines, buttons, icon)); }
  // A one-line question with a text field: onOK(value).
  prompt(label, value, onOK, okLabel = 'OK') { return this.modal(Dialog.prompt(this.g, label, value, onOK, okLabel)); }
  // Icon drag: outlines follow the pointer; onDrop(x, y, dx, dy) on release.
  ghost(rects, x, y, onDrop) { this.track = { kind: 'ghost', rects, sx: x, sy: y, dx: 0, dy: 0, onDrop, moved: false }; }

  // ---- input ----------------------------------------------------------
  // The overlay (the Tour) sits on top of a live desk: real input goes to it,
  // and it drives the desk itself by setting passing while it acts.
  blocked() { return this.overlay && !this.overlay.passing; }
  move(x, y) {
    if (this.blocked()) return;
    const m = this.mouse; m.x = x; m.y = y; m.in = true; this.dirty = true;
    if (this.layer) { this.layer.move?.(x, y); return; }
    if (this.dlg) { this.dlg.move?.(x, y, m.down); return; }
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
      t.nw = clamp(t.w.w + x - t.sx, a.minW ?? 120, a.maxW ?? W * 2); t.nh = clamp(t.w.h + y - t.sy, a.minH ?? 70, a.maxH ?? H * 2);
    } else if (t.kind === 'close') t.in = inside(t.r, x, y);
    else if (t.kind === 'thumb') t.pos = clamp(t.p0 + Math.round((y - t.sy) * t.max / Math.max(1, t.travel)), 0, t.max);
    else if (t.kind === 'ghost') { t.dx = x - t.sx; t.dy = y - t.sy; if (Math.abs(t.dx) + Math.abs(t.dy) > 2) t.moved = true; }
    else if (t.kind === 'client') t.w.app.onMouse?.('move', ...this.local(t.w, x, y), { shift: this.shift });
    else if (t.kind === 'desk') this.env.desk?.move?.(x, y);
  }
  local(w, x, y) { const c = this.chrome(w).client; return [x - c.x, y - c.y]; }
  dbl(x, y) {
    const now = performance.now(), l = this.last, speed = this.env.dblTime?.() ?? 450;
    const d = now - l.t < speed && Math.abs(x - l.x) < 5 && Math.abs(y - l.y) < 5;
    this.last = d ? { t: 0, x: -9, y: -9 } : { t: now, x, y };
    return d;
  }

  down(x, y, info = {}) {
    if (this.blocked()) { this.overlay.down?.(); return; }
    this.mouse.down = true; this.dirty = true; this.shift = !!info.shift;
    info.double = this.dbl(x, y);
    if (this.layer) { this.layer.down?.(x, y, info); return; }
    if (this.dlg) { this.dlg.down(x, y, info); return; }
    const ti = this.titleAt(x, y);
    if (ti >= 0) { this.menu = { i: ti, hot: -1, sticky: !this.menu || this.menu.i !== ti, fresh: true }; return; }
    if (this.menu) {
      const k = this.itemAt(x, y);
      if (k >= 0) { this.menu.hot = k; return; }   // choose on release
      this.menu = null;
    }
    const w = this.winAt(x, y);
    if (!w) { this.track = { kind: 'desk' }; this.env.desk?.down?.(x, y, info); return; }
    const wasFront = this.front === w;
    this.select(w);
    const c = this.chrome(w);
    if (wasFront && inside(c.close, x, y)) { this.track = { kind: 'close', w, r: c.close, in: true }; return; }
    if (inside(c.title, x, y)) { this.track = { kind: 'drag', w, sx: x, sy: y, nx: w.x, ny: w.y }; return; }
    if (c.grow && inside(c.grow, x, y)) { this.track = { kind: 'grow', w, sx: x, sy: y, nw: w.w, nh: w.h }; return; }
    if (c.vbar && inside(c.vbar, x, y)) { if (wasFront) this.barDown(w, c.vbar, y); return; }
    if (!wasFront && !w.app.clickThrough) return;      // the first click only brings a window forward
    if (inside(c.client, x, y)) {
      this.track = { kind: 'client', w };
      w.app.onMouse?.('down', ...this.local(w, x, y), info);
    }
  }
  up(x, y) {
    if (this.blocked()) return;
    this.mouse.down = false; this.dirty = true;
    const t = this.track;
    if (this.layer) { this.layer.up?.(x, y); return; }
    if (this.dlg) { this.dlg.up?.(x, y); return; }
    if (t?.kind !== 'ghost') this.track = null;
    if (this.menu) {
      const k = this.itemAt(x, y);
      if (k >= 0) { this.choose(this.menuBox(this.menu.i).items[k]); return; }
      if (this.menu.fresh && this.titleAt(x, y) === this.menu.i && this.menu.sticky) { this.menu.fresh = false; return; }
      this.menu = null; return;
    }
    if (!t) return;
    if (t.kind === 'close' && t.in) this.close(t.w);
    else if (t.kind === 'drag') { t.w.x = t.nx; t.w.y = t.ny; t.w.app.moved?.(); }
    else if (t.kind === 'grow') { t.w.w = t.nw; t.w.h = t.nh; t.w.app.resize?.(); t.w.app.moved?.(); }
    else if (t.kind === 'thumb') t.w.app.scrollTo?.(t.pos);
    else if (t.kind === 'client') t.w.app.onMouse?.('up', ...this.local(t.w, x, y), { shift: this.shift });
    else if (t.kind === 'desk') this.env.desk?.up?.(x, y);
    else if (t.kind === 'ghost') { this.track = null; if (t.moved) t.onDrop(x, y, t.dx, t.dy); }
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
    const unit = s.unit ?? 1;
    if (inside(p.up, x, y)) this.track = { kind: 'repeat', w, fn: () => step(-unit), r: p.up };
    else if (inside(p.dn, x, y)) this.track = { kind: 'repeat', w, fn: () => step(unit), r: p.dn };
    else if (th && inside(th, x, y)) { this.track = { kind: 'thumb', w, sy: y, p0: s.pos, pos: s.pos, max: s.max, travel: th.travel }; return; }
    else if (th) { const d = y < th.y ? -s.page : s.page; this.track = { kind: 'repeat', w, fn: () => step(d), r: null }; }
    this.track?.fn(); this.track && (this.track.wait = 3);
  }
  wheel(x, y, d) {
    if (this.dlg || this.layer || this.menu) { this.dlg?.wheel?.(d); return; }
    const w = this.winAt(x, y), s = w?.app.scrollV?.();
    if (!s || s.max <= 0) return;
    w.app.scrollTo(clamp(s.pos + d * (s.unit ?? 1) * 3, 0, s.max));
  }

  // ---- keyboard and clipboard ----------------------------------------
  key(e) {
    if (this.blocked()) { this.overlay.key?.(e); return true; }
    if (this.layer) { this.layer.key?.(e); return true; }
    if (this.dlg) { this.dlg.key?.(e); this.dirty = true; return true; }
    if (e.key === 'Escape' && this.menu) { this.menu = null; this.dirty = true; return true; }
    const r = !!this.front?.app.onKey?.(e);
    if (r) this.dirty = true;
    return r;
  }
  // ⌘/Ctrl + letter: find the menu item that owns it and flash its title.
  shortcut(e) {
    if (this.layer || this.blocked()) return false;
    if (this.dlg) return this.dlg.shortcut?.(e) ?? false;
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
  // The system clipboard bridges to the real one as text; pictures stay inside.
  copy(cut) { const t = this.dlg ? this.dlg.onCopy?.(cut) : this.front?.app.onCopy?.(cut); this.dirty = true; return t ?? null; }
  paste(text) {
    if (this.dlg) this.dlg.onPaste?.(text);
    else if (this.front?.app.onPaste) {
      // a picture copied inside the system wins over stale outside text
      if (!(this.clip?.kind === 'pict' && this.clip.text === text)) this.setClip({ kind: 'text', text });
      this.front.app.onPaste(text);
    }
    this.dirty = true;
  }
  setClip(c) { this.clip = c; this.env.clipChanged?.(); }

  tick() {
    const t = this.track;
    if (t?.kind === 'repeat' && this.mouse.down && (!t.r || inside(t.r, this.mouse.x, this.mouse.y))) {
      if (t.wait > 0) t.wait--; else t.fn();
    }
    for (const w of this.wins) if (w.app.tick?.()) this.dirty = true;
    if (this.layer?.tick?.()) this.dirty = true;
    if (this.overlay?.tick?.()) this.dirty = true;
    if (this.dlg?.tick?.()) this.dirty = true;
    if (this.flash && performance.now() > this.flash.until) { this.flash = null; this.dirty = true; }
    if (this.zooms.length) { this.zoomT++; this.zooms = this.zooms.filter(z => z.at > this.zoomT - 3); this.dirty = true; }
  }

  // ---- drawing --------------------------------------------------------
  draw() {
    const g = this.g;
    this.dirty = false;
    if (this.layer) {
      this.layer.draw(g); this.corners();
      if (this.layer.cursor !== false && this.mouse.in) g.bitmap(ARROW, this.mouse.x, this.mouse.y);
      return;
    }
    g.pat(0, 0, W, H, this.env.deskPattern?.() ?? 'gray');
    this.env.desk?.draw(g);
    for (const w of this.wins) this.drawWin(w, w === this.front && !this.dlg);
    this.drawBar();
    if (this.menu) this.drawMenu();
    if (this.dlg) this.dlg.drawFrame(g);
    const t = this.track;
    if (t?.kind === 'drag') g.xorFrame(t.nx, t.ny, t.w.w, t.w.h);
    if (t?.kind === 'grow') g.xorFrame(t.w.x, t.w.y, t.nw, t.nh);
    if (t?.kind === 'ghost' && t.moved) for (const r of t.rects) g.xorFrame(r.x + t.dx, r.y + t.dy, r.w, r.h);
    for (const z of this.zooms) if (z.at <= this.zoomT && z.at > this.zoomT - 3) g.xorFrame(z.x, z.y, z.w, z.h);
    this.overlay?.draw(g);
    this.corners();
    if (this.mouse.in) {
      const m = this.mouse;
      if (this.env.busy?.()) g.bitmap(WATCH, m.x - 5, m.y - 6);
      else {
        const cur = !this.menu && !this.dlg && !this.track ? this.cursorAt(m.x, m.y) : 'arrow';
        if (cur === 'ibeam') g.bitmap(IBEAM, m.x - 2, m.y - 5, { '#': 'k' });
        else if (cur === 'cross') g.bitmap(CROSS, m.x - 4, m.y - 4, { '#': 'k' });
        else g.bitmap(ARROW, m.x, m.y);
      }
    }
  }
  cursorAt(x, y) {
    const w = this.winAt(x, y);
    if (!w || w !== this.front) return 'arrow';
    const c = this.chrome(w).client;
    return inside(c, x, y) ? w.app.cursor?.(x - c.x, y - c.y) ?? 'arrow' : 'arrow';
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
    let title = w.app.title;
    while (title.length > 3 && tw(title) > w.w - 60) title = title.slice(0, -2) + '…';
    const ttw = tw(title) + 12, tx = x + ((w.w - ttw) >> 1);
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
      if (this.dlg && t.m.label !== '\u0001') g.dim(t.tx, 2, tw(t.m.label), 14);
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
      g.text(it.label, b.x + 14, y + 2, it.style ?? {});
      if (it.check) g.text('✓', b.x + 3, y + 2, { bold: false });
      if (it.key) g.text('⌘' + it.key, b.x + b.w - 30, y + 2);
      if (it.disabled) g.dim(b.x + 1, y, b.w - 2, ITEM);
      else if (this.menu.hot === k) g.invert(b.x + 1, y, b.w - 2, ITEM);
    });
  }
}
