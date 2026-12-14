// The documents that ship on the disks: texts written for this project and
// one picture drawn here by script (it proves Paint's own file format).
import { Bitmap, patBit } from './bitmap.js';
import { ICONS } from './icons.js';

export const PAINT_HEADER = 'HELLO84 PAINT', WRITE_HEADER = 'HELLO84 WRITE';
export const PW = 400, PH = 300;

const readme = `Hello.

This is Hello 1984, an ode to the first desk you could point at: one menu bar at the top of the screen, windows that sit on top of each other like paper, and a pointer that goes where your hand goes.

Try this:
• Double-click the Desk disk to open it. Folders open into windows of their own.
• Drag an icon into a folder, or onto another disk to copy it. Drag it to the Trash to throw it away; Special ▸ Empty Trash makes it final.
• Drag a window by its striped title bar. It moves when you let go, as it did then.
• Drag the box at the bottom right to grow a window. Click the small box at the left of the title bar to close it.
• Press on a menu title and slide down; let go on a command.
• The sprout menu at the far left holds the desk accessories. They float over whatever you are doing.
• Open Paint, draw something, select it and Copy. Then open Write and Paste: pictures travel between programs through the Clipboard.
• Wallpaper, in the sprout menu, changes the room around this screen.

Inside the screen there is no colour, only black, white and patterns of the two. Outside it, the same icons are pressed into the wall, one tint at a time.

The System disk is locked. Everything you make is kept on the Desk disk, in this browser.

Nothing here is copied from the machine it honours: the letters, the pictures and these words were all made for this project.`;

const welcome = `Welcome to your Desk.

This disk is yours. Folders, letters and pictures you make are kept here, in this browser, until you throw them away.

Make a new folder with File ▸ New Folder. Rename anything with File ▸ Rename. Get Info tells you how big a thing is and when it was last changed.`;

const list = `Things to buy, January 1984

• A ream of paper
• Two ribbons for the printer
• Ten blank disks
• Coffee (a lot)
• A mouse pad, if anyone sells such a thing`;

// A Write document: paragraphs of styled runs. Styles: b bold, i italic,
// u underline, L large. Paragraph align: left, center, right, justify.
const letter = WRITE_HEADER + '\n' + JSON.stringify({
  paras: [
    { align: 'center', runs: [{ t: 'A Letter to 1984', s: 'bL' }] },
    { align: 'center', runs: [{ t: 'written on a desk that remembers you', s: 'i' }] },
    { align: 'left', runs: [{ t: '' }] },
    { align: 'left', runs: [{ t: 'Dear 1984,' }] },
    { align: 'left', runs: [{ t: '' }] },
    { align: 'justify', runs: [
      { t: 'You put a ' }, { t: 'picture', s: 'b' }, { t: ' of a desk on a screen and asked us to believe in it. We did. We dragged paper into folders that were never paper, and we threw things into a ' },
      { t: 'trash can', s: 'i' }, { t: ' that never smelled. It worked because every pixel agreed with every other one.' },
    ] },
    { align: 'left', runs: [{ t: '' }] },
    { align: 'justify', runs: [
      { t: 'This letter is set in a font drawn one dot at a time, with ' }, { t: 'bold', s: 'b' }, { t: ', ' }, { t: 'italic', s: 'i' },
      { t: ' and ' }, { t: 'underline', s: 'u' }, { t: ' made the way you made them: by striking twice, by leaning, by drawing a line.' },
    ] },
    { align: 'left', runs: [{ t: '' }] },
    { align: 'right', runs: [{ t: 'Yours, from forty years on,' }] },
    { align: 'right', runs: [{ t: 'Hello 1984', s: 'b' }] },
  ],
});

// The poster: a sprout in a frame of patterns, drawn by script.
function poster() {
  const b = new Bitmap(PW, PH), ink = p => (x, y) => patBit(p, x, y);
  b.rect(10, 10, PW - 11, PH - 11, 2);
  b.box(14, 14, PW - 28, 22, ink(2)); b.box(14, PH - 36, PW - 28, 22, ink(2));
  b.box(14, 36, 22, PH - 72, ink(11)); b.box(PW - 36, 36, 22, PH - 72, ink(11));
  b.ellipse(120, 60, 280, 230, 2, ink(3));
  ICONS.sprout.forEach((r, y) => [...r].forEach((c, x) => { if (c === '#') b.box(136 + x * 8, 66 + y * 8, 8, 8, () => 1); }));
  const t = 'HELLO 1984', w = [...t].length * 14;
  b.box(PW / 2 - w / 2 - 8, 236, w + 16, 30, () => 0);
  b.text(t, PW / 2 - w / 2 + 4, 236, { scale: 2, bold: true });
  for (const [x, y] of [[60, 60], [330, 70], [70, 210], [320, 200]])
    ICONS.star.forEach((r, j) => [...r].forEach((c, i) => { if (c === '#') b.set(x + i, y + j, 1); }));
  return `${PAINT_HEADER}\n${PW} ${PH}\n${b.pack()}`;
}

export const SAMPLES = { readme, welcome, list, letter, poster };
