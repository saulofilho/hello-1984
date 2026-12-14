// Boot: the room (relief), the machine (512 × 342 canvas) and the desk.
import { Gfx, W, H, tw } from './gfx.js';
import { WM, MENUBAR } from './wm.js';
import { Relief } from './relief.js';
import { About } from './apps/about.js';
import { ReadMe } from './apps/readme.js';
import { Wallpaper } from './apps/wallpaper.js';

// ---- preferences -------------------------------------------------------
const KEY = 'hello1984.prefs.v1';
const prefs = Object.assign({ tint: 'chartreuse', drift: true }, JSON.parse(localStorage.getItem(KEY) || '{}'));
prefs.save = () => localStorage.setItem(KEY, JSON.stringify({ tint: prefs.tint, drift: prefs.drift }));

// ---- the room ------------------------------------------------------------
const relief = new Relief(document.getElementById('room'), prefs);
const paintCss = () => {
  const c = relief.colors(), s = document.documentElement.style;
  s.setProperty('--bezel', c.bezel); s.setProperty('--edge', c.edge);
};
relief.onchange = () => { paintCss(); wm.dirty = true; };
paintCss();

// ---- sound: one short square-wave beep -----------------------------------
let ac;
function beep() {
  try {
    ac ??= new AudioContext();
    const o = ac.createOscillator(), v = ac.createGain();
    o.type = 'square'; o.frequency.value = 740; v.gain.value = 0.05;
    o.connect(v).connect(ac.destination); o.start(); o.stop(ac.currentTime + 0.12);
  } catch { /* no sound, no matter */ }
}

// ---- the desk ------------------------------------------------------------
const cv = document.getElementById('screen');
const g = new Gfx(cv);
let wm;

// Open an app, or bring its window forward if one is already open.
function show(test, make, rect) {
  const w = wm.find(test);
  if (w) wm.select(w); else wm.open(make(), rect);
}
const about = () => show(a => a instanceof About, () => new About(), { x: (W - 330) >> 1, y: 60, w: 330, h: 142 });
const wallpaper = () => show(a => a instanceof Wallpaper, () => new Wallpaper(relief), { x: 310, y: 150, ...Wallpaper.size });
const readme = () => show(a => a instanceof ReadMe, () => new ReadMe(), { x: 20, y: 34, w: 300, h: 220 });

const ShutDown = {
  draw(g) {
    g.fill(0, 0, W, H);
    const s = 'You may now close this tab.', t = 'Click to start again.';
    g.text(s, (W - tw(s)) >> 1, (H >> 1) - 16, { col: 'w' });
    g.text(t, (W - tw(t, false)) >> 1, (H >> 1) + 2, { col: 'w', bold: false });
  },
  down() { boot(); },
};

const env = {
  beep,
  about,
  accessories: () => [
    { label: 'Read Me', open: readme },
    { label: 'Wallpaper', open: wallpaper },
  ],
  deskMenus: () => [
    { label: 'File', items: () => [
      { label: 'Open', disabled: true },
      { label: 'Close', disabled: !wm.front, action: () => wm.close(wm.front) },
      '-',
      { label: 'Get Info', disabled: true },
    ] },
    { label: 'Edit', items: [
      { label: 'Undo', key: 'Z', disabled: true }, '-',
      { label: 'Cut', key: 'X', disabled: true }, { label: 'Copy', key: 'C', disabled: true },
      { label: 'Paste', key: 'V', disabled: true }, { label: 'Clear', disabled: true },
    ] },
    { label: 'Special', items: () => [
      { label: 'Clean Up Windows', disabled: !wm.wins.length, action: () => wm.cleanUp() },
      '-',
      { label: 'Restart', action: () => boot() },
      { label: 'Shut Down…', action: () => wm.alert('Shut down now? Windows that are open will be closed.', [
        { label: 'Cancel', cancel: true },
        { label: 'Shut Down', def: true, action: () => { wm.layer = ShutDown; wm.dirty = true; } },
      ]) },
    ] },
  ],
};

function boot() {
  wm = new WM(g, env);
  readme();
  wallpaper();
  about();
  window.wm = wm; // handy from the console
}
boot();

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
addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey) { if (wm.shortcut(e)) e.preventDefault(); return; }
  if (wm.key(e)) e.preventDefault();
});

setInterval(() => wm.tick(), 80);
(function loop() { if (wm.dirty) wm.draw(); requestAnimationFrame(loop); })();
