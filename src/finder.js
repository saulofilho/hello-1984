// The Finder: disk and Trash icons on the desktop, folder windows (by icon or
// as a list), drag-and-drop between them, the Trash, and the Finder menus.
import { W, H, tw } from './gfx.js';
import { ICONS, mask } from './icons.js';
import { fs, FsError, sizeOf, kb, KIND_NAMES, iconFor, CAPACITY } from './fs.js';
import { MENUBAR, inside } from './wm.js';

const CELL_W = 84, CELL_H = 58, HEAD = 22, ROW = 16;
const key = path => path.join(':');
const DESK_KEY = 'hello1984.deskicons.v1';
const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const dateOf = t => { const d = new Date(t); return `${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}`; };

// A 32 × 32 icon (16 × 16 drawn doubled) with its name underneath.
export function drawIcon(g, name, x, y, label, { selected = false, open = false } = {}) {
  const m = mask(name), b = ICONS[name];
  for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) {
    if (!m[j][i]) continue;
    const on = b[j][i] === '#';
    const ink = selected ? !on : open ? (on || ((i + j) & 1) === 0) : on;
    g.fill(x + i * 2, y + j * 2, 2, 2, ink ? 'k' : 'w');
  }
  if (label != null) {
    const lw = tw(label, false), lx = x + 16 - (lw >> 1);
    g.fill(lx - 2, y + 33, lw + 3, 13, selected ? 'k' : 'w');
    g.text(label, lx, y + 33, { bold: false, col: selected ? 'w' : 'k' });
  }
}
const iconRect = (x, y, label) => {
  const lw = tw(label, false);
  return { x: Math.min(x, x + 16 - (lw >> 1) - 2), y, w: Math.max(32, lw + 4), h: 46 };
};

export class Finder {
  constructor(wm, env) {
    Object.assign(this, { wm, env, sel: null });
    const saved = JSON.parse(localStorage.getItem(DESK_KEY) || '{}');
    this.icons = [
      { id: 'System', icon: 'disk', x: 456, y: 28 },
      { id: 'Desk', icon: 'disk', x: 456, y: 84 },
      { id: 'Trash', icon: 'trash', x: 456, y: 286 },
    ].map(i => ({ ...i, ...(saved[i.id] ?? {}) }));
    this.desk = {
      draw: g => this.drawDesk(g),
      down: (x, y, info) => this.deskDown(x, y, info),
    };
  }
  saveIcons() { localStorage.setItem(DESK_KEY, JSON.stringify(Object.fromEntries(this.icons.map(i => [i.id, { x: i.x, y: i.y }])))); }
  windows() { return this.wm.wins.filter(w => w.app instanceof FolderWindow); }
  windowFor(path) { return this.windows().find(w => key(w.app.path) === key(path)); }
  isOpen(path) { return !!this.windowFor(path); }

  // ---- desktop ------------------------------------------------------------
  drawDesk(g) {
    for (const i of this.icons) {
      const name = i.id === 'Trash' && fs.trashFull ? 'trashFull' : i.icon;
      drawIcon(g, name, i.x, i.y, i.id, { selected: this.sel?.desk === i.id, open: this.isOpen([i.id]) });
    }
  }
  deskIconAt(x, y) { return this.icons.find(i => inside(iconRect(i.x, i.y, i.id), x, y)); }
  deskDown(x, y, info) {
    const i = this.deskIconAt(x, y);
    this.sel = i ? { desk: i.id, path: [i.id] } : null;
    this.wm.dirty = true;
    if (!i) return;
    if (info.double) { this.open([i.id], iconRect(i.x, i.y, i.id)); return; }
    this.wm.ghost([{ x: i.x, y: i.y, w: 32, h: 32 }], x, y, (X, Y, dx, dy) => this.drop({ desk: i }, X, Y, dx, dy));
  }

  // ---- opening ------------------------------------------------------------
  open(path, from) {
    const n = fs.node(path);
    if (!n) return;
    if (n.kind === 'folder' || path.length === 1) {
      const w = this.windowFor(path);
      if (w) { this.wm.select(w); return; }
      const k = this.windows().length;
      const r = this.rects[key(path)] ?? { x: 20 + k * 22, y: 44 + k * 18, w: 300, h: 190 };
      this.wm.open(new FolderWindow(this, path), r, from);
      return;
    }
    this.env.launch(path, from);
  }
  rects = {};

  // ---- drag and drop ------------------------------------------------------
  // src: { desk } for a desktop icon, or { win, name } for an icon in a window.
  drop(src, x, y, dx, dy) {
    const tw_ = this.wm.winAt(x, y);
    let dst = null, place = null;
    if (tw_?.app instanceof FolderWindow) {
      const fw = tw_.app, hit = fw.itemAt(...this.wm.local(tw_, x, y));
      if (hit && (hit.node.kind === 'folder') && !(src.win === fw && src.name === hit.name)) dst = fw.path.concat(hit.name);
      else { dst = fw.path; place = fw; }
    } else if (!tw_) {
      const di = this.deskIconAt(x, y);
      if (di && di !== src.desk) dst = [di.id];
      else if (src.desk) { src.desk.x = Math.max(0, Math.min(W - 32, src.desk.x + dx)); src.desk.y = Math.max(MENUBAR + 2, Math.min(H - 46, src.desk.y + dy)); this.saveIcons(); this.wm.dirty = true; return; }
    }
    if (!dst) return;
    if (src.desk) { if (src.desk.id !== 'Trash' && dst[0] === 'Trash') this.wm.alert('A disk cannot be thrown away. Its contents can.'); else this.wm.env.beep(); return; }
    const from = src.win.path.concat(src.name);
    if (key(dst) === key(from)) return;
    try {
      const r = fs.move(from, dst);
      if (r.same && place === src.win) {   // same folder: just move the icon
        const p = src.win.posOf(src.name); src.win.setPos(src.name, p.x + dx, p.y + dy);
      } else if (place && place.view === 'icon') {
        const [lx, ly] = this.wm.local(place.win, x, y);
        place.setPos(r.name, lx - 16 + place.sx, ly - 16 - HEAD + place.sy);
      }
      if (!r.same) this.sel = place ? { win: place, name: r.name } : null;
    } catch (e) { this.fail(e); }
    this.wm.dirty = true;
  }
  fail(e) { if (e instanceof FsError) this.wm.alert(e.message); else throw e; }

  // ---- commands -----------------------------------------------------------
  get selPath() { return this.sel ? (this.sel.path ?? this.sel.win.path.concat(this.sel.name)) : null; }
  getInfo() {
    const p = this.selPath; if (!p) return;
    const n = fs.node(p), vol = p.length === 1;
    const kind = vol ? (p[0] === 'Trash' ? 'Trash' : 'disk') : KIND_NAMES[n.kind] ?? n.kind;
    const size = vol && p[0] !== 'Trash' ? `${kb(fs.used(p[0]))} used of ${kb(CAPACITY[p[0]])}` : `${kb(sizeOf(n))}`;
    const where = vol ? 'the desktop' : p.slice(0, -1).join(' ▸ ');
    const lines = [`${p.at(-1)}`, `Kind: ${kind}`, `Size: ${size}`, `Where: ${where}`];
    if (!vol) lines.push(`Modified: ${dateOf(n.t)}`);
    if (fs.locked(p)) lines.push('Locked');
    this.wm.alert(lines.join('\n'), undefined, vol ? (p[0] === 'Trash' ? 'trash' : 'disk') : iconFor(n, p.at(-1)));
  }
  rename() {
    const p = this.selPath; if (!p || p.length === 1) return;
    const s = this.sel;
    this.wm.prompt(`Rename “${p.at(-1)}” to:`, p.at(-1), v => {
      try { fs.rename(p, v); const pos = s.win.pos[s.name]; if (pos) { s.win.pos[v] = pos; delete s.win.pos[s.name]; } s.name = v; } catch (e) { this.fail(e); }
    }, 'Rename');
  }
  newFolder() {
    const w = this.wm.front?.app;
    const dir = w instanceof FolderWindow ? w.path : ['Desk'];
    try {
      const name = fs.newFolder(dir);
      const fw = this.windowFor(dir)?.app;
      this.sel = fw ? { win: fw, name } : null;
      if (!fw) this.open(dir);
    } catch (e) { this.fail(e); }
  }
  duplicate() {
    const s = this.sel; if (!s?.win) return;
    try {
      const p = s.win.path.concat(s.name);
      fs.writable(p);
      const name = fs.unique(s.win.path, `${s.name} copy`.slice(0, 31));
      fs.node(s.win.path).kids[name] = structuredClone(fs.node(p));
      fs.node(s.win.path).kids[name].t = Date.now();
      fs.save();
      const q = s.win.posOf(s.name); s.win.setPos(name, q.x + 14, q.y + 14);
      this.sel = { win: s.win, name };
    } catch (e) { this.fail(e); }
  }
  putBack() { const s = this.sel; if (s?.win?.path[0] === 'Trash') { fs.putAway(s.name); this.sel = null; } }
  emptyTrash() {
    if (!fs.trashFull) return;
    const n = Object.keys(fs.state.trash).length;
    this.wm.alert(`The Trash holds ${n} item${n > 1 ? 's' : ''}. Throw ${n > 1 ? 'them' : 'it'} away for good?`, [
      { label: 'Cancel', cancel: true },
      { label: 'OK', def: true, action: () => { fs.emptyTrash(); this.sel = null; } },
    ], 'trashFull');
  }
  eraseDesk() {
    this.wm.alert('Erase the Desk disk? Everything on it, and in the Trash, will be lost.', [
      { label: 'Cancel', cancel: true, def: true },
      { label: 'Erase', action: () => { this.windows().filter(w => w.app.path[0] !== 'System').forEach(w => this.wm.closeNow(w)); fs.reset(); this.sel = null; } },
    ], 'sorry');
  }
  menus() {
    const fw = this.wm.front?.app instanceof FolderWindow ? this.wm.front.app : null;
    const p = this.selPath, inTrash = p?.[0] === 'Trash' && p.length > 1, file = p && p.length > 1;
    const view = v => ({ label: `by ${v[0].toUpperCase()}${v.slice(1)}`, check: fw?.view === v, disabled: !fw, action: () => fw.setView(v) });
    return [
      { label: 'File', items: () => [
        { label: 'Open', key: 'O', disabled: !p, action: () => this.open(p) },
        { label: 'Duplicate', key: 'D', disabled: !file || inTrash || fs.locked(p), action: () => this.duplicate() },
        { label: 'Get Info', key: 'I', disabled: !p, action: () => this.getInfo() },
        { label: 'Put Back', disabled: !inTrash, action: () => this.putBack() },
        '-',
        { label: 'New Folder', disabled: fw ? fw.path[0] !== 'Desk' : false, action: () => this.newFolder() },
        { label: 'Rename…', key: 'E', disabled: !file || inTrash || fs.locked(p), action: () => this.rename() },
        { label: 'Close', disabled: !this.wm.front, action: () => this.wm.close(this.wm.front) },
      ] },
      { label: 'Edit', items: () => [
        { label: 'Undo', key: 'Z', disabled: true }, '-',
        { label: 'Cut', key: 'X', disabled: true }, { label: 'Copy', key: 'C', disabled: true },
        { label: 'Paste', key: 'V', disabled: true }, { label: 'Clear', disabled: true },
        '-', { label: 'Show Clipboard', action: () => this.env.showClipboard() },
      ] },
      { label: 'View', items: () => [view('icon'), view('name'), view('date'), view('size'), view('kind')] },
      { label: 'Special', items: () => [
        { label: 'Clean Up', disabled: !fw || fw.view !== 'icon', action: () => fw.cleanUp() },
        { label: 'Empty Trash', disabled: !fs.trashFull, action: () => this.emptyTrash() },
        { label: 'Erase Desk…', action: () => this.eraseDesk() },
        '-',
        { label: 'Restart', action: () => this.env.restart() },
        { label: 'Shut Down…', action: () => this.env.shutDown() },
      ] },
    ];
  }
}

// One window per open folder, disk or the Trash.
export class FolderWindow {
  bars = 'v'; minW = 180; minH = 100; clickThrough = true;
  constructor(finder, path) {
    Object.assign(this, { finder, path, view: 'icon', sy: 0, sx: 0, pos: {} });
    const n = fs.node(path);
    if (n?.pos) this.pos = { ...n.pos };
    if (n?.view) this.view = n.view;
  }
  get title() { return this.path.length === 1 ? this.path[0] : this.path.at(-1); }
  get menus() { return this.finder.menus(); }
  items() {
    let it; try { it = fs.list(this.path); } catch { return []; }
    const by = {
      name: (a, b) => a.name.localeCompare(b.name),
      date: (a, b) => b.node.t - a.node.t,
      size: (a, b) => sizeOf(b.node) - sizeOf(a.node),
      kind: (a, b) => (KIND_NAMES[a.node.kind] ?? '').localeCompare(KIND_NAMES[b.node.kind] ?? '') || a.name.localeCompare(b.name),
    };
    return it.sort(by[this.view] ?? by.name);
  }
  closed() { this.finder.rects[key(this.path)] = { x: this.win.x, y: this.win.y, w: this.win.w, h: this.win.h }; if (this.finder.sel?.win === this) this.finder.sel = null; }
  persist() {
    if (this.path[0] !== 'Desk') return;
    const n = fs.node(this.path); if (!n) return;
    n.pos = this.pos; n.view = this.view;
    try { fs.save(); } catch { /* positions are a nicety */ }
  }
  setView(v) { this.view = v; this.sy = 0; this.persist(); this.wm.dirty = true; }
  setPos(name, x, y) { this.pos[name] = { x: Math.max(4, Math.round(x)), y: Math.max(4, Math.round(y)) }; this.persist(); }
  // icon view: saved place, or the first free cell in reading order
  layoutIcons() {
    const c = this.wm.chrome(this.win).client, cols = Math.max(1, Math.floor((c.w - 8) / CELL_W));
    const taken = new Set(), out = [];
    const items = this.items();
    for (const it of items) if (this.pos[it.name]) out.push({ ...it, ...this.pos[it.name] });
    for (const it of items) if (!this.pos[it.name]) {
      let k = 0;
      for (;; k++) {
        const x = 26 + (k % cols) * CELL_W, y = 8 + Math.floor(k / cols) * CELL_H;
        if (!out.some(o => Math.abs(o.x - x) < 40 && Math.abs(o.y - y) < 40) && !taken.has(k)) { taken.add(k); out.push({ ...it, x, y }); break; }
      }
    }
    return out;
  }
  posOf(name) { return this.layoutIcons().find(i => i.name === name) ?? { x: 20, y: 8 }; }
  cleanUp() { this.pos = {}; this.persist(); this.wm.dirty = true; }
  contentH() {
    if (this.view === 'icon') return Math.max(0, ...this.layoutIcons().map(i => i.y + CELL_H)) + 8;
    return 22 + this.items().length * ROW + 6;
  }
  viewH() { return this.wm.chrome(this.win).client.h - HEAD; }
  scrollV() { return { pos: this.sy, max: Math.max(0, this.contentH() - this.viewH()), page: Math.max(16, this.viewH() - 16), unit: 8 }; }
  scrollTo(p) { this.sy = p; this.wm.dirty = true; }
  resize() { if (this.win) this.sy = Math.min(this.sy, this.scrollV().max); }
  // the item under a point in client coordinates
  itemAt(x, y) {
    if (y < HEAD) return null;
    const vy = y - HEAD + this.sy;
    if (this.view === 'icon') return this.layoutIcons().find(i => inside(iconRect(i.x, i.y, i.name), x, vy)) ?? null;
    const k = Math.floor((vy - 22) / ROW), it = this.items();
    return vy >= 22 && k < it.length ? it[k] : null;
  }
  itemRect(it) {
    const c = this.wm.chrome(this.win).client;
    if (this.view === 'icon') return { x: c.x + it.x, y: c.y + HEAD + it.y - this.sy, w: 32, h: 32 };
    const k = this.items().findIndex(i => i.name === it.name);
    return { x: c.x + 4, y: c.y + HEAD + 22 + k * ROW - this.sy, w: c.w - 8, h: ROW };
  }
  onMouse(type, x, y, info) {
    if (type !== 'down') return;
    const it = this.itemAt(x, y), f = this.finder;
    f.sel = it ? { win: this, name: it.name } : null;
    this.wm.dirty = true;
    if (!it) return;
    const r = this.itemRect(this.view === 'icon' ? this.layoutIcons().find(i => i.name === it.name) : it);
    if (info.double) { f.open(this.path.concat(it.name), r); return; }
    const [sx, sy] = [this.wm.mouse.x, this.wm.mouse.y];
    this.wm.ghost([r], sx, sy, (X, Y, dx, dy) => f.drop({ win: this, name: it.name }, X, Y, dx, dy));
  }
  onKey(e) {
    const f = this.finder;
    if (e.key === 'Enter' && f.sel?.win === this) { f.rename(); return true; }
    if (e.key.length === 1 && /\S/.test(e.key)) {
      const it = this.items().find(i => i.name.toLowerCase().startsWith(e.key.toLowerCase()));
      if (it) { f.sel = { win: this, name: it.name }; this.wm.dirty = true; }
      return true;
    }
    return false;
  }
  draw(g, c, active) {
    g.fill(c.x, c.y, c.w, c.h, 'w');
    // header: how many things, how much room
    const items = this.items(), vol = this.path[0];
    const n = `${items.length} item${items.length === 1 ? '' : 's'}`;
    const used = vol === 'Trash' ? `${kb(sizeOf(fs.node(['Trash'])))} in Trash` : `${kb(fs.used(vol))} in disk`;
    const free = vol === 'Trash' ? '' : `${kb(fs.free(vol))} available`;
    g.text(n, c.x + 8, c.y + 4, { bold: false });
    if (free) g.text(free, c.x + c.w - tw(free, false) - 8, c.y + 4, { bold: false });
    // the middle figure only when it has room between the other two
    const ux = c.x + ((c.w - tw(used, false)) >> 1);
    if (ux > c.x + 14 + tw(n, false) && ux + tw(used, false) < c.x + c.w - tw(free, false) - 30) g.text(used, ux, c.y + 4, { bold: false });
    g.hline(c.x, c.y + HEAD - 4, c.w); g.hline(c.x, c.y + HEAD - 2, c.w);
    if (fs.locked(this.path)) g.icon(['..##..', '.#..#.', '.#..#.', '######', '######', '######', '######'], c.x + c.w - 10 - tw(free, false) - 14, c.y + 6);
    const sel = this.finder.sel?.win === this ? this.finder.sel.name : null;
    g.clip(c.x, c.y + HEAD, c.w, c.h - HEAD, () => {
      const oy = c.y + HEAD - this.sy;
      if (this.view === 'icon') {
        for (const it of this.layoutIcons())
          drawIcon(g, iconFor(it.node, it.name), c.x + it.x, oy + it.y, it.name,
            { selected: sel === it.name && active, open: it.node.kind === 'folder' && this.finder.isOpen(this.path.concat(it.name)) });
      } else {
        const cols = [[24, 'Name'], [Math.max(150, c.w - 230), 'Size'], [Math.max(200, c.w - 180), 'Kind'], [Math.max(290, c.w - 100), 'Last Modified']];
        cols.forEach(([x, l]) => g.text(l, c.x + x, oy + 4, { bold: l.toLowerCase() === this.view || (l === 'Last Modified' && this.view === 'date') }));
        items.forEach((it, k) => {
          const y = oy + 22 + k * ROW;
          g.icon(ICONS[iconFor(it.node, it.name)], c.x + 4, y);
          const vals = [it.name, it.node.kind === 'folder' ? '—' : kb(sizeOf(it.node)), KIND_NAMES[it.node.kind] ?? it.node.kind, dateOf(it.node.t)];
          cols.forEach(([x], i) => g.text(vals[i], c.x + x, y + 2, { bold: false }));
          if (sel === it.name && active) g.invert(c.x + 22, y, c.w - 26, ROW);
        });
      }
    });
  }
}
