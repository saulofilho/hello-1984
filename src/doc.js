// What every program that edits one document shares: the File menu (New,
// Open…, Close, Save, Save As…, Quit), "Save changes?" before work is lost,
// and saving on the Desk disk (the System disk is locked).
// A subclass provides: kind (fs kind it writes), opens (kinds it can open),
// serialize() → { kind, data }, deserialize(data, kind), reset(), appId.
import { fs, FsError } from './fs.js';
import { Dialog } from './dialogs.js';
import { iconFor } from './fs.js';

export class Doc {
  path = null; dirty = false; loadError = null;
  get docName() { return this.path ? this.path.at(-1) : 'Untitled'; }
  get title() { return this.docName; }
  load(path) {
    try { const n = fs.node(path); this.deserialize(fs.read(path), n.kind); this.path = path; this.dirty = false; }
    catch (e) { this.loadError = e instanceof FsError ? e.message : `“${path.at(-1)}” could not be read.`; }
  }
  fail(e) { if (e instanceof FsError) this.wm.alert(e.message); else if (e instanceof SyntaxError) this.wm.alert('That document could not be read.'); else throw e; }
  fileItems(extra = []) {
    return [
      { label: 'New', action: () => this.wm.env.launchApp(this.appId) },
      { label: 'Open…', key: 'O', action: () => this.openDialog() },
      '-',
      { label: 'Close', action: () => this.wm.close(this.win) },
      { label: 'Save', key: 'S', action: () => this.save() },
      { label: 'Save As…', action: () => this.saveAs() },
      ...extra,
      '-',
      { label: 'Quit', action: () => this.quit() },
    ];
  }
  openDialog() {
    const items = fs.docs(this.opens).map(d => ({ label: d.name, icon: iconFor(d.node, d.name), path: d.path }));
    this.wm.modal(Dialog.picker(this.wm.g, `Open a document:`, items, it => {
      const open = this.wm.find(a => a.appId === this.appId && a.path?.join(':') === it.path.join(':'));
      if (open) { this.wm.select(open); return; }
      if (!this.dirty && !this.path) { this.load(it.path); if (this.loadError) { this.wm.alert(this.loadError); this.loadError = null; } this.wm.dirty = true; }
      else this.wm.env.launch(it.path);
    }));
  }
  save(then) {
    if (!this.path || fs.locked(this.path) || this.path[0] === 'Trash') return this.saveAs(then);
    try { const { kind, data } = this.serialize(); fs.write(this.path, kind, data); this.dirty = false; this.wm.dirty = true; then?.(); }
    catch (e) { this.fail(e); }
  }
  saveAs(then) {
    const here = this.path && this.path[0] === 'Desk' ? this.path.slice(0, -1) : ['Desk'];
    this.wm.prompt(`Save this document on the Desk disk${here.length > 1 ? ` (in “${here.at(-1)}”)` : ''} as:`, this.path ? this.docName : 'Untitled', name => {
      if (!name) return;
      const p = here.concat(name);
      const write = () => {
        try { const { kind, data } = this.serialize(); fs.write(p, kind, data); this.path = p; this.dirty = false; this.wm.dirty = true; then?.(); }
        catch (e) { this.fail(e); }
      };
      if (fs.exists(p) && p.join(':') !== this.path?.join(':')) {
        this.wm.alert(`Replace the existing “${name}”?`, [{ label: 'Cancel', cancel: true, def: true }, { label: 'Replace', action: write }]);
      } else write();
    }, 'Save');
  }
  // Run fn, but first offer to save unsaved changes.
  guard(fn) {
    if (!this.dirty) return fn();
    this.wm.select(this.win);
    this.wm.alert(`Save changes to “${this.docName}” before closing?`, [
      { label: 'No', action: fn },
      { label: 'Cancel', cancel: true },
      { label: 'Yes', def: true, action: () => this.save(fn) },
    ]);
  }
  onClose() {
    if (!this.dirty) return true;
    this.guard(() => this.wm.closeNow(this.win));
    return false;
  }
  // Quit: close every window of this program, asking about each unsaved one.
  quit() {
    const mine = this.wm.wins.filter(w => w.app.appId === this.appId);
    const next = () => { const w = mine.shift(); if (!w) return; if (w.app.dirty) w.app.guard(() => { this.wm.closeNow(w); next(); }); else { this.wm.closeNow(w); next(); } };
    next();
  }
}
