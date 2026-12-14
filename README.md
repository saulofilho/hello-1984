# Hello 1984

**An ode to the desk of 1984, built from scratch for the browser.**
One menu bar at the top of the screen, windows that lie on top of each other like paper,
a Finder with disks and a Trash, eight desk accessories, a paint program and a word
processor — all in one bit, black and white, on a 512 × 342 screen. Around the screen, the
same icons are pressed into the wall as an embossed, tone-on-tone relief, one tint at a time.

**Open it:** <https://saulofilho.github.io/hello-1984/>

![The boot: a sprout grows on a little screen, then the desk says hello](media/boot.gif)

It is not an emulator and not a copy. Every letter, icon, picture, word and note was made
for this project. It is the sibling of [Back to 1985](https://github.com/saulofilho/back-to-1985),
an ode to the tiled windows of 1985; this one honours the year windows began to overlap.

| ![Folder windows by icon and as a list, over the System disk](media/finder.png) | ![A letter in Write: a large bold title, italic, underline, justified paragraphs](media/write.png) | ![Alarm Clock, Calculator, Puzzle, Scrapbook and Note Pad, all open at once](media/accessories.png) |
|---|---|---|

---

## Two layers, two looks

| Layer | Look |
|---|---|
| **Inside the screen** — 1984 | Pure black and white at 512 × 342. Grey is always an 8 × 8 pattern, never a colour. A proportional bitmap font, struck twice for bold. |
| **Around the screen** — 2024 | The system's own 16 × 16 icons rebuilt as raised pixel tiles, light from the top left, in a single hue: chartreuse, blue, orange, rust, pink, purple, yellow, grey, teal or rainbow. It drifts very slowly. |

The relief is not a picture: it is generated in the page from the same bitmaps the system
draws with, so both worlds share one icon set. The **Wallpaper** desk accessory changes it.

![Changing the tint of the room from the Wallpaper accessory](media/wallpaper.gif)

---

## What is inside (version 1.0)

### The Finder

![Opening the Desk disk, moving a window by its outline, opening a folder](media/finder.gif)

- **Two disks and a Trash on the desktop.** *System* is built into the program and locked;
  *Desk* is yours and lives in your browser (`localStorage`). Each holds a little under a
  floppy's worth: 400K and 800K.
- **Folder windows** by icon or as a list — by name, date, size or kind (View menu). Each
  window shows how many items it holds, how much of the disk is used and how much is free.
- **Drag and drop.** Drag an icon into a folder or another open window to move it; drag it
  onto another disk to copy it (anything taken from the locked System disk is copied).
  Drag it to the Trash to throw it away. Icons you place stay where you put them.
- **The Trash** remembers where things came from: *Put Back* returns them;
  *Special ▸ Empty Trash* makes it final.
- **File menu:** Open, Duplicate, Get Info, Put Back, New Folder, Rename, Close.
  **Special:** Clean Up, Empty Trash, Erase Desk, Restart, Shut Down.
- Names are up to 31 characters, anything but a colon.

### Programs

| Program | What it does |
|---|---|
| **Paint** | A 1-bit drawing program: selection, hand, text, spray, pencil, brush, eraser, paint bucket, line, polygon, rectangles and ovals (empty and filled), 16 patterns, 5 line widths. **FatBits** zooms to 4× for pixel work. Text in plain, bold, italic, underline, small or large. Invert, flip. *Print* saves a PNG. |
| **Write** | A word processor: bold, italic, underline and large, character by character; align left, centre, right or justify from the ruler or the Format menu; pictures pasted from Paint or the Scrapbook sit in the text. Opens plain text documents too, and saves them back as text while they stay plain. |
| **Tour** | An automatic demonstration that drives the real desk on its own, with captions and music. Any click or key leaves it; **M** turns the music off or on. |

![Paint: a filled oval, a brick rectangle, an outline, spray; then select and Copy](media/paint.gif)

![Write: a bold greeting, a line of text, then Paste brings the picture over](media/write.gif)

### Desk accessories

All in the sprout menu at the far left of the menu bar. They open over whatever you are
doing and share the Clipboard with every program.

| Accessory | What it does |
|---|---|
| **Alarm Clock** | The time and date; one alarm that beeps (and flashes) when its minute comes. |
| **Calculator** | Four functions, clicked or typed; Copy takes the display, Paste puts a number in. |
| **Control Panel** | Edit the desktop pattern pixel by pixel or step through ready ones; speaker volume (at 0 the menu bar blinks instead); double-click speed. |
| **Key Caps** | A keyboard that shows what you press, and a line of what you type. |
| **Note Pad** | Eight pages of plain text that keep themselves. Click the turned-up corner to turn the page. |
| **Puzzle** | Fifteen tiles and a gap. Put them in order and the board shows a sprout. |
| **Scrapbook** | Pages of saved text and pictures. Copy takes a page, Cut removes it, Paste adds the Clipboard as a new page. |
| **Wallpaper** | The tint of the relief around the screen, and whether it drifts. |

![A desk accessory over the Finder: 1984 + 40 = 2024 on the Calculator](media/accessory.gif)

### On the disks

- **System:** *System Folder* (System, Finder, Note Pad File, Scrapbook File), *Paint*,
  *Write*, *Tour*, *Read Me*, and *Samples* — *Letter to 1984* (Write), *Shopping List*
  (text) and *Sprout Poster* (a picture drawn by script, in Paint's own format).
- **Desk:** *Letters* (with *Welcome*) and *Pictures*, ready for your work.

---

## How to use it

- **Point and click.** Press on a menu title, slide down, let go on a command — or click a
  title to keep the menu open and click again on the command.
- **Double-click** a disk or folder to open it; double-click a document to open it in its
  program.
- **Move a window** by dragging its striped title bar: a dotted outline follows, and the
  window moves when you let go. **Grow it** from the box at the bottom right. **Close it**
  with the little box at the left of the title bar. Click a window behind to bring it forward.
- **Save** puts your document on the Desk disk. The System disk is locked, so documents
  opened from it are saved as new ones on Desk.
- **Pictures travel:** select part of a picture in Paint, Copy, then Paste in Write or the
  Scrapbook. Text copies to and from your real clipboard as well.

### Keys

| Keys | Does |
|---|---|
| ⌘ or Ctrl + C / X / V | Copy, Cut, Paste (through the browser's own clipboard) |
| ⌘ or Ctrl + Z | Undo |
| ⌘ or Ctrl + A | Select All (Paint, Write) |
| ⌘ or Ctrl + S | Save |
| ⌘ or Ctrl + O | Open… |
| ⌘ or Ctrl + B / U / P | Bold, Underline, Plain Text (Write) |
| ⌘ or Ctrl + D / I / E | Duplicate, Get Info, Rename… (Finder) |
| Enter / Esc / ⌘ . | Default button / Cancel, in any dialog |
| Arrows, Home, End, Shift | Move the caret and select (Write, Note Pad) |
| Arrows | Nudge a selection (Paint); turn pages (Scrapbook) |
| M | Music off or on, during the Tour |

Browsers keep ⌘W, ⌘N and ⌘Q for themselves, so no command here uses them: Close, New and
Quit are in the File menus.

### Where your work lives

Everything you make stays in this browser, under `localStorage` keys that start with
`hello1984.` (the Desk disk, Note Pad pages, Scrapbook pages, desktop icon places and
preferences). *Special ▸ Erase Desk* empties the Desk disk and the Trash; clearing the
site's data in the browser resets everything.

---

## Run it yourself

No build, no dependencies — an `index.html` and ES modules. Any static server will do:

```bash
python3 -m http.server 8000
```

Then open <http://localhost:8000/>. Add `?noboot` to the address to skip the boot.

## Rules it never breaks

1. **512 × 342**, scaled by whole numbers only (2×, 3×…) with no smoothing. Screens smaller
   than that, such as phones, shrink it to fit.
2. **One bit inside the screen.** No colour, ever; grey is a pattern.
3. **Stack, don't tile.** One window in front; any window may overlap any other.
4. **All ours.** Font, icons, the sprout, the boot face, texts, samples and music were made
   for this project. No Apple logo or name in the system; no traced icons; no copied font.
5. **The relief comes from the system's own bitmaps** — one icon set for both worlds.
6. **Offline, no dependencies, no build.**

## Layout

```
index.html           the page: the room, the machine, the screen
favicon.svg          the sprout
src/main.js          start-up, preferences, scaling, input, the desk's environment
src/wm.js            window manager: stacking, menu bar, scroll bars, dragging, drawing
src/dialogs.js       alerts, a question with a text field, a list to open from
src/gfx.js           1-bit drawing: patterns, XOR outlines, rounded buttons, styled text
src/font.js          the proportional bitmap font (bold is struck twice)
src/icons.js         the 16 × 16 icons and their silhouettes
src/relief.js        the embossed wallpaper around the screen
src/fs.js            the System and Desk disks and the Trash
src/finder.js        desktop icons, folder windows, drag and drop, Finder menus
src/editor.js        the styled text engine (Write, Note Pad)
src/doc.js           what document programs share: Open, Save, Save As, Quit
src/bitmap.js        1-bit pictures: patterns, lines, shapes, fill, text
src/samples.js       the documents on the System disk
src/screens.js       the boot and the credits
src/tour.js          the Tour: a scripted pointer that drives the real desk
src/music.js         the Tour's waltz and the start-up "hel-lo", in Web Audio
src/apps/            Paint, Write, the desk accessories, About, Clipboard
media/               the pictures in this README, recorded from the canvas
moodboard/           the visual direction
PLAN.md              phases, rules and decisions
```

### File formats

- **Paint** documents: a header line `HELLO84 PAINT`, the size (`400 300`), then the picture
  at one bit per pixel in base64.
- **Write** documents: a header line `HELLO84 WRITE`, then JSON — paragraphs with an
  alignment and runs of text with styles (`b`, `i`, `u`, `L`) or pictures.
- **Text** documents are plain text.

## Credits

Made for this project from scratch: the font, the icons, the sprout, the boot face, the
programs, the texts and the waltz. The raster tools in Paint and the bitmap font's glyphs
began in [Back to 1985](https://github.com/saulofilho/back-to-1985).

With thanks to the first Macintosh (1984) and the people who designed it, and to
[Basic Apple Guy](https://basicappleguy.com/haberdashery/macintoshwallpapers), whose
collection of the 2024 Macintosh wallpapers gave the room around the screen its relief.

Hello 1984 is not made by, with or for Apple. Macintosh is a trademark of Apple Inc.
