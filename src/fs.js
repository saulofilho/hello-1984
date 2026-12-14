// The virtual file system: two volumes and a Trash.
//   System — built into the program, locked (read-only); rebuilt on every start.
//   Desk   — yours, kept in localStorage.
// A path is an array of names: ['Desk', 'Letters', 'Hello']. ['Trash'] is the
// Trash, which keeps where each thing came from so it can be put back.
// Names are 1–31 characters and may hold anything but a colon.
import { SAMPLES } from './samples.js';

const KEY = 'hello1984.desk.v1';
const BORN = new Date(1984, 0, 24, 9, 0).getTime();
export const CAPACITY = { System: 409600, Desk: 819200 }; // a 400K disk and an 800K one

export class FsError extends Error {}

const folder = (kids = {}, t = BORN) => ({ kind: 'folder', kids, t });
const file = (kind, data, t = BORN, extra = {}) => ({ kind, data, t, ...extra });
const app = (id, size) => file('app', '', BORN, { app: id, size });

function systemDisk() {
  return folder({
    'System Folder': folder({
      System: file('system', '', BORN, { size: 92160 }),
      Finder: file('system', '', BORN, { size: 46080 }),
      'Note Pad File': file('system', '', BORN, { size: 1024 }),
      'Scrapbook File': file('system', '', BORN, { size: 2048 }),
    }),
    Paint: app('paint', 51200),
    Write: app('write', 54272),
    Tour: app('tour', 24576),
    'Read Me': file('text', SAMPLES.readme),
    Samples: folder({
      'Sprout Poster': file('paint', SAMPLES.poster()),
      'Letter to 1984': file('write', SAMPLES.letter),
      'Shopping List': file('text', SAMPLES.list),
    }),
  });
}
function freshDesk(t = Date.now()) {
  return {
    root: folder({
      Letters: folder({ Welcome: file('text', SAMPLES.welcome, t) }, t),
      Pictures: folder({}, t),
    }, t),
    trash: {},       // name → { node, from: path }
  };
}

export const validName = s => s.length >= 1 && s.length <= 31 && !s.includes(':');
export const sizeOf = n => (n.kind === 'folder' ? Object.values(n.kids).reduce((a, k) => a + sizeOf(k), 0) : n.size ?? (n.data?.length ?? 0));
export const kb = n => `${Math.max(1, Math.ceil(n / 1024))}K`;
export const KIND_NAMES = {
  folder: 'folder', text: 'text', write: 'Write document', paint: 'Paint picture', app: 'application',
  system: 'system file', volume: 'disk', trash: 'Trash',
};
export const iconFor = (n, name) => {
  if (n.kind === 'folder') return 'folder';
  if (n.kind === 'app') return { paint: 'brush', write: 'pencil', tour: 'star' }[n.app] ?? 'computer';
  if (n.kind === 'paint') return 'pict';
  if (n.kind === 'write') return 'note';
  if (n.kind === 'system') return name === 'Finder' ? 'hand' : name === 'System' ? 'computer' : 'scrap';
  return 'page';
};

export class FS {
  constructor() {
    this.sys = systemDisk();
    this.state = this.load();
  }
  load() {
    try { const j = localStorage.getItem(KEY); if (j) return JSON.parse(j); } catch { /* fall through */ }
    return freshDesk();
  }
  save() {
    try { localStorage.setItem(KEY, JSON.stringify(this.state)); }
    catch { throw new FsError('The disk is full.'); }
    this.onchange?.();
  }
  reset() { this.state = freshDesk(); this.save(); }
  get volumes() { return ['System', 'Desk']; }
  root(v) { return v === 'System' ? this.sys : v === 'Desk' ? this.state.root : null; }
  locked(path) { return path[0] === 'System'; }

  node(path) {
    if (path[0] === 'Trash') {
      if (path.length === 1) return { kind: 'folder', kids: Object.fromEntries(Object.entries(this.state.trash).map(([k, v]) => [k, v.node])) };
      let n = this.state.trash[path[1]]?.node;
      for (const p of path.slice(2)) n = n?.kind === 'folder' ? n.kids[p] : null;
      return n ?? null;
    }
    let n = this.root(path[0]);
    for (const p of path.slice(1)) { n = n?.kind === 'folder' ? n.kids[p] : null; if (!n) return null; }
    return n ?? null;
  }
  exists(path) { return !!this.node(path); }
  list(path) {
    const n = this.node(path);
    if (n?.kind !== 'folder') throw new FsError('That folder cannot be found.');
    return Object.entries(n.kids).map(([name, k]) => ({ name, node: k }));
  }
  read(path) {
    const n = this.node(path);
    if (!n || n.kind === 'folder') throw new FsError('That document cannot be found.');
    return n.data;
  }
  writable(path) {
    if (this.locked(path)) throw new FsError('The System disk is locked. Save your work on Desk.');
    if (path[0] === 'Trash') throw new FsError('Things in the Trash cannot be changed. Drag them out first.');
  }
  dirOf(path) {
    const d = this.node(path.slice(0, -1));
    if (d?.kind !== 'folder') throw new FsError('That folder cannot be found.');
    return d;
  }
  write(path, kind, data) {
    this.writable(path);
    const d = this.dirOf(path), name = path.at(-1);
    if (!validName(name)) throw new FsError('Names are 1 to 31 characters long, without a colon.');
    if (d.kids[name]?.kind === 'folder') throw new FsError(`“${name}” is a folder.`);
    const before = this.used('Desk') - (d.kids[name] ? sizeOf(d.kids[name]) : 0);
    if (before + data.length > CAPACITY.Desk) throw new FsError('The Desk disk is full.');
    d.kids[name] = file(kind, data, Date.now());
    this.save();
  }
  unique(dirPath, base) {
    const d = this.node(dirPath);
    if (!d.kids[base]) return base;
    for (let i = 2; ; i++) { const n = `${base} ${i}`.slice(0, 31); if (!d.kids[n]) return n; }
  }
  newFolder(dirPath) {
    this.writable(dirPath.concat('x'));
    const name = this.unique(dirPath, 'Empty Folder');
    this.node(dirPath).kids[name] = folder({}, Date.now());
    this.save();
    return name;
  }
  rename(path, to) {
    this.writable(path);
    to = to.trim();
    const d = this.dirOf(path), name = path.at(-1);
    if (!validName(to)) throw new FsError('Names are 1 to 31 characters long, without a colon.');
    if (to === name) return;
    if (d.kids[to]) throw new FsError(`There is already something named “${to}”.`);
    d.kids[to] = d.kids[name]; delete d.kids[name];
    this.save();
  }
  // Drag-and-drop: same volume moves, another volume copies. Into the Trash: trash().
  move(src, dstDir) {
    if (dstDir[0] === 'Trash') return this.trash(src);
    const n = this.node(src), name = src.at(-1);
    if (!n) throw new FsError('That item cannot be found.');
    this.writable(dstDir.concat(name));
    const d = this.node(dstDir);
    if (d?.kind !== 'folder') throw new FsError('That folder cannot be found.');
    if (dstDir.join(':').startsWith(src.join(':'))) throw new FsError('A folder cannot go inside itself.');
    if (src.slice(0, -1).join(':') === dstDir.join(':')) return { name, same: true };
    const copy = src[0] !== dstDir[0] || this.locked(src) || src[0] === 'Trash';
    let to = name;
    if (d.kids[to]) {
      if (!copy) throw new FsError(`There is already something named “${to}” there.`);
      to = this.unique(dstDir, name);
    }
    if (copy && dstDir[0] === 'Desk' && this.used('Desk') + sizeOf(n) > CAPACITY.Desk) throw new FsError('The Desk disk is full.');
    if (src[0] === 'Trash') { d.kids[to] = n; delete this.state.trash[src[1]]; }
    else if (copy) d.kids[to] = structuredClone(n);
    else { d.kids[to] = n; delete this.dirOf(src).kids[name]; }
    this.save();
    return { name: to, copied: copy && src[0] !== 'Trash' };
  }
  trash(src) {
    if (this.locked(src)) throw new FsError('The System disk is locked; nothing on it can be thrown away.');
    if (src[0] === 'Trash') return { name: src.at(-1), same: true };
    const n = this.node(src), name = src.at(-1);
    let tn = name; for (let i = 2; this.state.trash[tn]; i++) tn = `${name} ${i}`;
    this.state.trash[tn] = { node: n, from: src.slice(0, -1) };
    delete this.dirOf(src).kids[name];
    this.save();
    return { name: tn };
  }
  putAway(name) {
    const t = this.state.trash[name]; if (!t) return;
    let dir = t.from; if (this.node(dir)?.kind !== 'folder') dir = ['Desk'];
    const to = this.unique(dir, name.replace(/ \d+$/, '') || name);
    this.node(dir).kids[to] = t.node; delete this.state.trash[name];
    this.save();
  }
  get trashFull() { return Object.keys(this.state.trash).length > 0; }
  emptyTrash() { this.state.trash = {}; this.save(); }
  used(v) { return sizeOf(this.root(v)) + (v === 'Desk' ? Object.values(this.state.trash).reduce((a, t) => a + sizeOf(t.node), 0) : 0); }
  free(v) { return Math.max(0, CAPACITY[v] - this.used(v)); }
  // every document of some kinds, on both volumes: [{ path, name, node }]
  docs(kinds) {
    const out = [];
    const walk = (n, path) => {
      for (const [name, k] of Object.entries(n.kids)) {
        if (k.kind === 'folder') walk(k, path.concat(name));
        else if (kinds.includes(k.kind)) out.push({ path: path.concat(name), name, node: k });
      }
    };
    for (const v of this.volumes) walk(this.root(v), [v]);
    return out;
  }
}

export const fs = new FS();
