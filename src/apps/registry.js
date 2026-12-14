// Which program runs an application file, and which opens each kind of document.
import { fs, FsError } from '../fs.js';
import { Write } from './write.js';
import { Paint } from './paint.js';

export const APPS = {
  write: { make: () => new Write(), rect: { x: 30, y: 30, w: 400, h: 270 } },
  paint: { make: () => new Paint(), rect: { x: 8, y: 26, w: 440, h: 300 } },
};
const OPENERS = { write: 'write', text: 'write', paint: 'paint' };
export const registerApp = (id, make, rect) => { APPS[id] = { make, rect }; };
export const registerOpener = (kind, id) => { OPENERS[kind] = id; };

// → { app, rect } to open, { run } to call, or { error } to show.
export function launch(path) {
  const n = fs.node(path);
  if (!n) return { error: 'That item cannot be found.' };
  if (n.kind === 'app') {
    const a = APPS[n.app];
    if (!a) return { error: `“${path.at(-1)}” cannot be opened yet.` };
    return a.run ? { run: a.run } : { app: a.make(), rect: a.rect };
  }
  if (n.kind === 'system') return { error: `“${path.at(-1)}” is part of the system; it works by itself.` };
  const id = OPENERS[n.kind], a = APPS[id];
  if (!a) return { error: `There is no program here that opens “${path.at(-1)}”.` };
  const app = a.make(); app.load?.(path);
  if (app.loadError) return { error: app.loadError };
  return { app, rect: a.rect };
}
export { FsError };
