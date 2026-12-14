// Music for Hello 1984, written for this project: a small waltz in F for a
// square-wave lead, a triangle bass and a soft arpeggio (Web Audio), and the
// two-note "hel-lo" the machine sings when it starts.
const BPM = 138, EIGHTH = 60 / BPM / 2, BAR = 6;
const n = s => s.trim().split(/\s+/).map(x => (x === '-' ? null : Number(x)));
// MIDI notes, six eighths a bar (3/4). Chords: F, Dm, Bb, C, F, Am, Bb–C, F.
const LEAD = n(
  '77 81 84 81 77 -   74 77 81 77 74 72   70 74 77 82 81 79   76 79 84 79 76 79 ' +
  '81 84 89 84 81 77  76 81 84 88 86 84   82 86 89 84 88 91   89 84 81 77 - -');
const ROOTS = [41, 38, 34, 36, 41, 33, [34, 36], 41];
const CHORDS = [[65, 69, 72], [62, 65, 69], [58, 62, 65], [60, 64, 67], [65, 69, 72], [57, 60, 64], [[58, 62, 65], [60, 64, 67]], [65, 69, 72]];
const hz = m => 440 * 2 ** ((m - 69) / 12);

export class Music {
  constructor(ac) { this.ac = ac; this.on = false; }
  start() {
    if (this.on || !this.ac) return;
    this.ac.resume?.();
    this.out = this.ac.createGain(); this.out.gain.value = 0.11; this.out.connect(this.ac.destination);
    Object.assign(this, { on: true, step: 0, at: this.ac.currentTime + 0.12 });
    this.timer = setInterval(() => this.schedule(), 50);
  }
  stop() {
    if (!this.on) return;
    this.on = false; clearInterval(this.timer);
    const g = this.out; g.gain.setTargetAtTime(0, this.ac.currentTime, 0.08);
    setTimeout(() => g.disconnect(), 600);
  }
  toggle() { if (this.on) this.stop(); else this.start(); }
  note(type, m, t, len, vol, out = this.out) {
    if (m == null) return;
    const o = this.ac.createOscillator(), g = this.ac.createGain();
    o.type = type; o.frequency.value = hz(m);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.006);
    g.gain.exponentialRampToValueAtTime(vol * 0.3, t + len * 0.7);
    g.gain.linearRampToValueAtTime(0, t + len);
    o.connect(g); g.connect(out);
    o.start(t); o.stop(t + len + 0.02);
  }
  schedule() {
    while (this.at < this.ac.currentTime + 0.25) {
      const i = this.step % LEAD.length, bar = Math.floor(i / BAR), k = i % BAR, t = this.at, half = k >= 3 ? 1 : 0;
      this.note('square', LEAD[i], t, EIGHTH * 0.85, 0.2);
      const root = Array.isArray(ROOTS[bar]) ? ROOTS[bar][half] : ROOTS[bar];
      if (k === 0 || (Array.isArray(ROOTS[bar]) && k === 3)) this.note('triangle', root, t, EIGHTH * 2.8, 0.55);
      else if (k === 2 || k === 4) this.note('triangle', root + 12, t, EIGHTH * 0.9, 0.35);
      const ch = Array.isArray(CHORDS[bar][0]) ? CHORDS[bar][half] : CHORDS[bar];
      this.note('triangle', ch[k % 3] + 12, t, EIGHTH * 0.5, 0.08);
      this.step++; this.at += EIGHTH;
    }
  }
}

// "Hel-lo": a fifth falling to the tonic, softly, on start.
export function hello(ac, volume = 3) {
  if (!ac || !volume) return;
  const m = new Music(ac), out = ac.createGain(), t = ac.currentTime + 0.05;
  out.gain.value = 0.03 * volume; out.connect(ac.destination);
  m.note('square', 79, t, 0.22, 0.5, out); m.note('triangle', 67, t, 0.22, 0.6, out);
  m.note('square', 72, t + 0.24, 0.6, 0.5, out); m.note('triangle', 60, t + 0.24, 0.6, 0.6, out); m.note('triangle', 64, t + 0.24, 0.6, 0.4, out);
  setTimeout(() => out.disconnect(), 1500);
}
