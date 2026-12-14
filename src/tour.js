// The Tour: an automatic demonstration that plays the real desk on its own.
// Its pointer glides, presses and types through the window manager the way a
// person would; captions sit at the bottom of the screen. Any click or key
// leaves it (M turns the music off or on). Our own words, our own waltz.
import { W, H, tw } from './gfx.js';
import { Music } from './music.js';
import { Credits } from './screens.js';
import { FolderWindow } from './finder.js';

const STOP = Symbol('stop');
const sleep = ms => new Promise(r => setTimeout(r, ms));

export function startTour(wm, env) {
  const busy = wm.wins.find(w => w.app.dirty);
  if (busy) return wm.alert(`Save your work before the Tour: “${busy.app.docName}” has changes.`);
  wm.alert('The Tour clears the desk and plays on its own, with music. Any key or click leaves it. Start the Tour?', [
    { label: 'Cancel', cancel: true },
    { label: 'Start', def: true, action: () => new Tour(wm, env).run() },
  ], 'star');
}

class Tour {
  constructor(wm, env) { Object.assign(this, { wm, env, passing: false, cap: null, music: new Music(env.audio()) }); }

  async run() {
    const wm = this.wm, tint = this.env.relief.tint;
    for (const w of [...wm.wins]) wm.closeNow(w);
    wm.overlay = this;
    Object.assign(wm.mouse, { x: W >> 1, y: 150, in: true });
    this.music.start();
    try { await this.script(); } catch (e) { if (e !== STOP) console.error(e); }
    this.music.stop();
    wm.overlay = null; wm.layer = null;
    for (const w of [...wm.wins]) { w.app.dirty = false; wm.closeNow(w); }
    if (this.env.relief.tint !== tint) this.env.relief.setTint(tint);
    this.env.restart(true);
  }

  // ---- the overlay ---------------------------------------------------------
  stop() { this.stopped = true; }
  down() { this.stop(); }
  key(e) { if (e.key === 'm' || e.key === 'M') this.music.toggle(); else this.stop(); }
  draw(g) {
    if (!this.cap) return;
    const [a, b] = this.cap, w = Math.max(tw(a), b ? tw(b, false) : 0) + 28, h = b ? 36 : 22;
    const x = (W - w) >> 1, y = H - h - 8;
    g.fill(x + 2, y + 2, w, h); g.box(x, y, w, h); g.rect(x + 2, y + 2, w - 4, h - 4);
    g.center(a, x, w, y + 5);
    if (b) g.center(b, x, w, y + 19, { bold: false });
  }
  say(a, b) { this.cap = a ? [a, b] : null; this.wm.dirty = true; }

  // ---- acting like a person ------------------------------------------------
  check() { if (this.stopped) throw STOP; }
  async wait(ms) {
    const end = performance.now() + ms / (window.tourSpeed || 1); // tourSpeed: for testing only
    for (;;) { this.check(); const left = end - performance.now(); if (left <= 0) return; await sleep(Math.min(40, left)); }
  }
  pass(fn) { this.passing = true; try { fn(); } finally { this.passing = false; } this.wm.dirty = true; }
  async glide(x, y, ms = 420) {
    ms /= window.tourSpeed || 1;
    const m = this.wm.mouse, x0 = m.x, y0 = m.y, t0 = performance.now();
    for (;;) {
      const k = Math.min(1, (performance.now() - t0) / Math.max(1, ms)), e = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
      this.pass(() => this.wm.move(Math.round(x0 + (x - x0) * e), Math.round(y0 + (y - y0) * e)));
      if (k >= 1) return;
      await this.wait(16);
    }
  }
  press() { const m = this.wm.mouse; this.pass(() => this.wm.down(m.x, m.y, {})); }
  release() { const m = this.wm.mouse; this.pass(() => this.wm.up(m.x, m.y)); }
  async click(x, y, ms) { await this.glide(x, y, ms); this.press(); await this.wait(70); this.release(); await this.wait(150); }
  async dbl(x, y) {
    await this.glide(x, y);
    this.press(); this.release(); await sleep(90); this.check(); this.press(); this.release();
    await this.wait(400);
  }
  async drag(x0, y0, x1, y1, ms = 600) { await this.glide(x0, y0); this.press(); await this.wait(80); await this.glide(x1, y1, ms); await this.wait(80); this.release(); await this.wait(200); }
  async type(s, ms = 70) { for (const k of s) { this.pass(() => this.wm.key({ key: k, shiftKey: false })); await this.wait(ms); } }
  // press a menu title, slide down to the item, let go
  async menu(title, item) {
    const wm = this.wm, ts = wm.titles(), i = ts.findIndex(t => t.m.label === title);
    const t = ts[i];
    await this.glide(t.x + t.w / 2, 9); this.press(); await this.wait(250);
    const b = wm.menuBox(i), k = b.items.findIndex(it => it !== '-' && it.label === item);
    await this.glide(b.x + 30, b.y + 1 + k * 16 + 8, 380); await this.wait(220);
    this.release(); await this.wait(300);
  }
  // screen rectangle of an item in a folder window, in either view
  item(fw, name) {
    const it = fw.view === 'icon' ? fw.layoutIcons().find(i => i.name === name) : fw.items().find(i => i.name === name);
    return it ? fw.itemRect(it) : null;
  }
  client(app) { const w = this.wm.find(a => a === app); return this.wm.chrome(w).client; }
  async atClient(app, [x, y], fn = 'click') { const c = this.client(app); await this[fn](c.x + x, c.y + y); }

  // ---- the script ----------------------------------------------------------
  async script() {
    const wm = this.wm, env = this.env, f = env.finder;
    this.say('Hello.', 'This is a desk from 1984, built again from scratch.');
    await this.glide(250, 160, 800); await this.wait(2600);

    // the Finder
    this.say('Double-click a disk to see what is inside.');
    const desk = f.icons.find(i => i.id === 'Desk');
    await this.dbl(desk.x + 16, desk.y + 16); await this.wait(700);
    const dw = wm.find(a => a instanceof FolderWindow && a.title === 'Desk');
    this.say('Windows lie on top of each other, like paper.', 'Drag one by its striped title bar; it moves when you let go.');
    await this.drag(dw.x + 70, dw.y + 9, 90, 40, 900); await this.wait(500);
    const letters = this.item(dw.app, 'Letters');
    if (letters) {
      this.say('Folders open into windows of their own.');
      await this.dbl(letters.x + 12, letters.y + 10); await this.wait(1400);
    }

    // a desk accessory
    this.say('The sprout menu holds the desk accessories.', 'They float over whatever else is open.');
    await this.menu('\u0001', 'Calculator'); await this.wait(400);
    const calc = wm.front.app;
    for (const k of ['1', '9', '8', '4', '+', '4', '0', '=']) await this.atClient(calc, calc.keyPoint(k));
    this.say('1984 + 40 = 2024.'); await this.wait(1800);
    await this.click(wm.front.x + 13, wm.front.y + 9); await this.wait(300);

    // Paint
    this.say('Paint draws in one bit:', 'black, white and sixteen patterns.');
    const sys = f.icons.find(i => i.id === 'System');
    await this.dbl(sys.x + 16, sys.y + 16); await this.wait(600);
    const paintIcon = this.item(wm.front.app, 'Paint');
    await this.dbl(paintIcon.x + 12, paintIcon.y + 10); await this.wait(900);
    const paint = wm.front.app; wm.draw();
    const tool = async t => this.atClient(paint, paint.toolPoint(t));
    const pic = async (x0, y0, x1, y1) => { const c = this.client(paint), a = paint.picPoint(x0, y0), b = paint.picPoint(x1, y1); await this.drag(c.x + a[0], c.y + a[1], c.x + b[0], c.y + b[1], 700); };
    await tool('foval'); await this.atClient(paint, paint.patPoint(11)); await pic(40, 30, 170, 130);
    await tool('frect'); await this.atClient(paint, paint.patPoint(13)); await pic(150, 90, 270, 170);
    await tool('oval'); await pic(190, 20, 250, 70);
    await tool('spray'); await this.atClient(paint, paint.patPoint(1));
    { const c = this.client(paint), a = paint.picPoint(60, 160), b = paint.picPoint(140, 150); await this.glide(c.x + a[0], c.y + a[1]); this.press(); await this.glide(c.x + b[0], c.y + b[1], 900); this.release(); }
    this.say('Select a part of the picture and Copy it.');
    await tool('select'); await pic(30, 14, 280, 180);
    await this.menu('Edit', 'Copy'); await this.wait(500);

    // Write
    this.say('Write sets words in four styles, four ways round.');
    env.launchApp('write'); await this.wait(700);
    const write = wm.front;
    await this.drag(write.x + 120, write.y + 9, 150, 60, 700);
    await this.click(write.x + 60, write.y + 80);
    await this.menu('Style', 'Bold');
    await this.type('Dear 1984,');
    this.pass(() => wm.key({ key: 'Enter' }));
    await this.menu('Style', 'Bold');
    await this.type('here is a picture for you:', 55);
    this.pass(() => wm.key({ key: 'Enter' }));
    this.say('Paste: pictures travel between programs', 'through the Clipboard.');
    await this.menu('Edit', 'Paste'); await this.wait(1600);

    // the room
    this.say('Outside the screen, the same icons', 'are pressed into the wall, one tint at a time.');
    await this.menu('\u0001', 'Wallpaper'); await this.wait(300);
    const wp = wm.front.app;
    for (const t of ['blue', 'orange', 'pink', 'rainbow', 'chartreuse']) { await this.atClient(wp, wp.tintPoint(t)); await this.wait(900); }

    this.say('That is the desk.', 'Now it is yours.');
    await this.glide(256, 120, 900); await this.wait(2600);
    this.say();
    wm.layer = new Credits(() => this.stop());
    await this.wait(7000);
  }
}
