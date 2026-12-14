// The room around the screen: our own icons rebuilt as embossed pixel tiles,
// tone on tone in a single hue (after the 2024 "Macintosh" wallpapers).
// Built from the same bitmaps the system draws, rendered once into a
// seamless square, then tiled — and, in Drift mode, slid very slowly.
import { ICONS, bits } from './icons.js';

export const TINTS = {
  chartreuse: [72, 55, 56], blue: [222, 52, 40], orange: [30, 72, 52], rust: [14, 55, 42],
  pink: [340, 62, 70], purple: [266, 42, 48], yellow: [48, 85, 60], grey: [220, 6, 58],
  teal: [176, 42, 42], rainbow: null,
};
export const TINT_NAMES = Object.keys(TINTS);
const hsl = (h, s, l, a = 1) => `hsla(${h},${s}%,${Math.max(0, Math.min(100, l))}%,${a})`;

function tile(g, x, y, s, h, sat, l) {
  const e = Math.max(1, Math.round(s * 0.16));
  g.fillStyle = hsl(h, sat, l - 22, 0.35); g.fillRect(x + e * 1.5, y + e * 1.5, s, s);   // drop shadow
  g.fillStyle = hsl(h, sat, l - 6); g.fillRect(x, y, s, s);                               // body
  g.fillStyle = hsl(h, sat, l + 10); g.fillRect(x, y, s, e); g.fillRect(x, y, e, s);      // light, top-left
  g.fillStyle = hsl(h, sat, l - 16); g.fillRect(x, y + s - e, s, e); g.fillRect(x + s - e, y, e, s); // shade
}

// One seamless square of relief, P × P device pixels.
export function reliefTile(tintName, P, k = 1, seed = 7) {
  const c = document.createElement('canvas'); c.width = c.height = P;
  const g = c.getContext('2d'), t = TINTS[tintName];
  let r = seed; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
  // background: a soft vertical wash (rainbow: hue runs along the diagonal)
  if (t) { g.fillStyle = hsl(t[0], t[1], t[2] + 2); g.fillRect(0, 0, P, P); }
  else for (let i = 0; i < P; i += 2) { g.fillStyle = hsl((i / P) * 360, 60, 64); g.fillRect(i, 0, 2, P); }
  const names = Object.keys(ICONS), cell = Math.round(160 * k), n = Math.max(1, Math.round(P / cell)), step = P / n;
  const placed = [];
  for (let gy = 0; gy < n; gy++) for (let gx = 0; gx < n; gx++) {
    const name = names[Math.floor(rnd() * names.length)];
    const s = Math.round((rnd() < 0.15 ? 9 : 5 + rnd() * 2) * k);
    placed.push({ name, s, x: gx * step + rnd() * step * 0.35, y: gy * step + (gx % 2) * step * 0.4 + rnd() * step * 0.2 });
  }
  // draw each icon nine times (wrapped) so the square tiles without seams;
  // top-to-bottom order keeps shadows falling the right way
  placed.sort((a, b) => a.y - b.y);
  for (const p of placed) {
    const b = bits(p.name);
    for (const ox of [-P, 0, P]) for (const oy of [-P, 0, P]) {
      const X = p.x + ox, Y = p.y + oy, span = 16 * p.s;
      if (X > P || Y > P || X + span < 0 || Y + span < 0) continue;
      const hue = t ? t[0] : (((X + Y) / (2 * P)) * 360 + 360) % 360;
      const sat = t ? t[1] : 60, lig = t ? t[2] : 64;
      b.forEach((row, y) => row.forEach((on, x) => on && tile(g, Math.round(X + x * p.s), Math.round(Y + y * p.s), p.s, hue, sat, lig)));
    }
  }
  return c;
}

export class Relief {
  constructor(canvas, prefs) {
    Object.assign(this, { cv: canvas, prefs, off: 0, last: 0, tiles: {} });
    this.reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    addEventListener('resize', () => this.size());
    this.size();
    requestAnimationFrame(t => this.frame(t));
  }
  get tint() { return this.prefs.tint; }
  get drift() { return this.prefs.drift && !this.reduce; }
  setTint(name) { this.prefs.tint = name; this.prefs.save(); this.paint(); this.onchange?.(); }
  setDrift(on) { this.prefs.drift = on; this.prefs.save(); this.onchange?.(); }
  size() {
    const d = devicePixelRatio || 1;
    this.cv.width = Math.ceil(innerWidth * d); this.cv.height = Math.ceil(innerHeight * d);
    this.k = d; this.tiles = {};
    this.paint();
  }
  // CSS colours for the bezel and page, derived from the tint.
  colors() {
    const t = TINTS[this.tint];
    if (!t) return { bezel: 'hsl(40,20%,90%)', edge: 'hsl(260,30%,18%)', ink: '#1d1d1d' };
    return { bezel: hsl(t[0], Math.min(40, t[1]), 90), edge: hsl(t[0], 40, 16), ink: hsl(t[0], 40, 14) };
  }
  paint() {
    const P = Math.round(960 * this.k);
    const tl = this.tiles[this.tint] ??= reliefTile(this.tint, P, this.k);
    const g = this.cv.getContext('2d');
    const o = Math.round(this.off * this.k) % P;
    g.save(); g.translate(o - P, (o >> 1) - P);
    g.fillStyle = g.createPattern(tl, 'repeat');
    g.fillRect(0, 0, this.cv.width + 2 * P, this.cv.height + 2 * P);
    g.restore();
  }
  frame(t) {
    // ~15 frames a second is plenty for a field that moves 6 px a second
    if (this.drift && t - this.last > 66) { this.off += (t - this.last) * 0.006; this.last = t; this.paint(); }
    else if (!this.drift) this.last = t;
    requestAnimationFrame(x => this.frame(x));
  }
}
