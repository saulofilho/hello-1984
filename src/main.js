// Boot: the room (relief), the machine (512 × 342 canvas) and the desk.
import { Gfx, W, H, tw } from './gfx.js';
import { WM } from './wm.js';
import { Relief } from './relief.js';
import { Finder } from './finder.js';
import { fs } from './fs.js';
import { launch, APPS } from './apps/registry.js';
import { About } from './apps/about.js';
import { Wallpaper } from './apps/wallpaper.js';
import { ClipboardView } from './apps/clipboard.js';
import { Calculator } from './apps/calculator.js';
import { NotePad } from './apps/notepad.js';
import { AlarmClock } from './apps/alarm.js';
import { Puzzle } from './apps/puzzle.js';
import { Scrapbook } from './apps/scrapbook.js';
import { KeyCaps } from './apps/keycaps.js';
import { ControlPanel } from './apps/control.js';
import { Boot, Credits } from './screens.js';
import { startTour } from './tour.js';
import { hello } from './music.js';

// ---- preferences -------------------------------------------------------
const KEY = 'hello1984.prefs.v1';
const prefs = Object.assign({ tint: 'chartreuse', drift: true, pattern: 'gray', dbl: 450, volume: 3, blink: 6 }, JSON.parse(localStorage.getItem(KEY) || '{}'));
prefs.save = () => { const { save, ...rest } = prefs; localStorage.setItem(KEY, JSON.stringify(rest)); };

// ---- the room ------------------------------------------------------------
const relief = new Relief(document.getElementById('room'), prefs);
const paintCss = () => {
  const c = relief.colors(), s = document.documentElement.style;
  s.setProperty('--bezel', c.bezel); s.setProperty('--edge', c.edge);
};
relief.onchange = () => { paintCss(); if (wm) wm.dirty = true; };
paintCss();

// ---- sound: one short square-wave beep -----------------------------------
let ac;
export function audio() { try { ac ??= new AudioContext(); if (ac.state === 'suspended') ac.resume(); } catch { /* no audio */ } return ac; }
function beep() {
  if (!prefs.volume) { flashMenuBar(); return; }
  try {
    const a = audio(), o = a.createOscillator(), v = a.createGain();
    o.type = 'square'; o.frequency.value = 740; v.gain.value = 0.012 * prefs.volume;
    o.connect(v).connect(a.destination); o.start(); o.stop(a.currentTime + 0.12);
  } catch { /* no sound, no matter */ }
}
// with the volume at zero, the menu bar blinks instead
function flashMenuBar() { wm.flash = { i: -1, until: 0 }; wm.g.invert(0, 0, W, 19); setTimeout(() => { wm.dirty = true; }, 120); }

// ---- the desk ------------------------------------------------------------
const cv = document.getElementById('screen');
const g = new Gfx(cv);
let wm, finder;

// Open an app, or bring its window forward if one is already open.
function show(test, make, rect) {
  const w = wm.find(test);
  if (w) wm.select(w); else wm.open(make(), rect);
}
const about = () => show(a => a instanceof About, () => new About(), { x: (W - 330) >> 1, y: 60, w: 330, h: 142 });
const wallpaper = () => show(a => a instanceof Wallpaper, () => new Wallpaper(relief), { x: 300, y: 150, ...Wallpaper.size });
// Desk accessories: each opens once; choosing it again brings it forward.
const da = (label, Cls, x, y, ...args) => ({ label, open: () => show(a => a instanceof Cls, () => new Cls(...args), { x, y, ...Cls.size }) });
const accessories = [
  da('Alarm Clock', AlarmClock, 290, 28, prefs),
  da('Calculator', Calculator, 380, 40),
  da('Control Panel', ControlPanel, 100, 150, prefs),
  da('Key Caps', KeyCaps, 120, 180),
  da('Note Pad', NotePad, 260, 120),
  da('Puzzle', Puzzle, 300, 60),
  da('Scrapbook', Scrapbook, 150, 60),
  { label: 'Wallpaper', open: wallpaper },
];

const ShutDown = {
  draw(g) {
    g.fill(0, 0, W, H);
    const s = 'You may now close this tab.', t = 'Click to start again.';
    g.text(s, (W - tw(s)) >> 1, (H >> 1) - 16, { col: 'w' });
    g.text(t, (W - tw(t, false)) >> 1, (H >> 1) + 2, { col: 'w', bold: false });
  },
  cursor: false,
  down() { boot(); },
};

// stagger windows of the same program so they never land exactly on top
const offset = (rect, id) => {
  const n = wm.wins.filter(w => w.app.appId === id).length;
  return { ...rect, x: rect.x + n * 16, y: rect.y + n * 14 };
};
export const env = {
  beep, about, prefs, relief, audio,
  get finder() { return finder; },
  credits: () => { wm.layer = new Credits(() => { wm.layer = null; wm.dirty = true; }); wm.dirty = true; },
  accessories: () => accessories,
  deskMenus: () => finder.menus(),
  get desk() { return finder.desk; },
  deskPattern: () => prefs.pattern,
  dblTime: () => prefs.dbl,
  busy: () => false,
  launch(path, from) {
    const open = wm.find(a => a.path && a.path.join(':') === path.join(':') && a.appId);
    if (open) { wm.select(open); return; }
    const r = launch(path);
    if (r.error) wm.alert(r.error, undefined, 'sorry');
    else if (r.run) r.run();
    else wm.open(r.app, offset(r.rect, r.app.appId), from);
  },
  launchApp(id) { const a = APPS[id]; if (a?.run) a.run(); else if (a) { const app = a.make(); wm.open(app, offset(a.rect, id)); } },
  showClipboard: () => show(a => a instanceof ClipboardView, () => new ClipboardView(), { x: 40, y: 200, w: 300, h: 120 }),
  clipChanged: () => { wm.dirty = true; },
  restart: quiet => boot(quiet),
  shutDown: () => {
    const go = () => { wm.layer = ShutDown; wm.dirty = true; };
    const dirty = wm.wins.filter(w => w.app.dirty);
    if (!dirty.length) return wm.alert('Shut down now? Windows that are open will be closed.', [{ label: 'Cancel', cancel: true }, { label: 'Shut Down', def: true, action: go }]);
    dirty[0].app.guard(() => { wm.closeNow(dirty[0].win); env.shutDown(); });
  },
  addAccessory: a => accessories.push(a),
};
export const getWM = () => wm;

APPS.tour = { run: () => startTour(wm, env) };

export function boot(quiet = false) {
  wm = new WM(g, env);
  finder = new Finder(wm, env);
  fs.onchange = () => { wm.dirty = true; };
  finder.open(['System']);
  env.launch(['System', 'Read Me']);
  if (!quiet) wm.layer = new Boot(() => { wm.layer = null; wm.dirty = true; }, () => hello(audio(), prefs.volume));
  window.wm = wm; window.fs = fs; window.finder = finder; // handy from the console
}

// ---- integer scaling: 1×, 2×, 3×… (phones shrink to fit) ------------------
const machine = document.getElementById('machine');
function fit() {
  const pad = 56;
  const k = Math.min((innerWidth - pad * 2) / W, (innerHeight - pad * 2) / H);
  const s = k >= 1 ? Math.floor(k) : Math.max(0.3, k);
  cv.style.width = `${W * s}px`; cv.style.height = `${H * s}px`;
  machine.style.setProperty('--pad', `${Math.max(10, Math.round(9 * Math.min(s, 3)))}px`);
}
addEventListener('resize', fit); fit();

// ---- input ---------------------------------------------------------------
const pos = e => {
  const r = cv.getBoundingClientRect();
  return [Math.floor((e.clientX - r.left) * W / r.width), Math.floor((e.clientY - r.top) * H / r.height)];
};
cv.addEventListener('pointerdown', e => {
  cv.focus(); try { cv.setPointerCapture(e.pointerId); } catch { /* synthetic pointers */ }
  const [x, y] = pos(e); wm.move(x, y); wm.down(x, y, { shift: e.shiftKey }); e.preventDefault();
});
cv.addEventListener('pointermove', e => wm.move(...pos(e)));
cv.addEventListener('pointerup', e => wm.up(...pos(e)));
cv.addEventListener('pointerleave', () => { wm.mouse.in = false; wm.dirty = true; });
cv.addEventListener('contextmenu', e => e.preventDefault());
cv.addEventListener('wheel', e => { e.preventDefault(); const [x, y] = pos(e); wm.wheel(x, y, Math.sign(e.deltaY)); }, { passive: false });
addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey) {
    // ⌘C, ⌘X and ⌘V go through the browser's own copy/cut/paste events
    if (['c', 'x', 'v'].includes(e.key.toLowerCase())) return;
    if (wm.shortcut(e)) e.preventDefault();
    return;
  }
  if (wm.key(e)) e.preventDefault();
});
document.addEventListener('copy', e => { const t = wm.copy(false); if (t != null) { e.clipboardData.setData('text/plain', t); e.preventDefault(); } });
document.addEventListener('cut', e => { const t = wm.copy(true); if (t != null) { e.clipboardData.setData('text/plain', t); e.preventDefault(); } });
document.addEventListener('paste', e => { wm.paste(e.clipboardData.getData('text/plain')); e.preventDefault(); });

boot(new URLSearchParams(location.search).has('noboot'));
setInterval(() => wm.tick(), 80);
(function loop() { if (wm.dirty) wm.draw(); requestAnimationFrame(loop); })();
