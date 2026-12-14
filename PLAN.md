# Hello 1984 — plan

An ode to the first Macintosh (1984) that runs in the browser. Sibling of
[Back to 1985](../back-to-1985/): same method, opposite philosophy. Where Windows 1.0
**tiled**, the Mac **stacked** — overlapping windows, one menu bar at the top of the screen,
a desktop you could drag things across. It is not an emulator and not a copy: a new system,
written from scratch, with our own font, icons, words and pictures.

**Working name:** *Hello 1984* (folder `hello-1984`). "Hello" is the first word the
machine said on stage; the name uses no trademark. Open to change (see §6).

**Language:** English-only — UI, docs, code and site.

**References:**
- Basic Apple Guy, *Macintosh Wallpapers* (macOS Sequoia, 2024) —
  <https://basicappleguy.com/haberdashery/macintoshwallpapers>. Screen-grabs of the
  Sequoia "Macintosh" dynamic wallpaper: 1-bit icons rebuilt as **embossed pixel tiles**,
  tone on tone in a single hue (chartreuse, blue, orange, rust, pink, purple, yellow, grey,
  plus a rainbow set), soft light from the top left, gentle shadow. This is the look of
  everything *around* the 1984 screen: the page, the boot card, the site.
- The 1984 machine itself (from memory and public history, no assets copied): 512 × 342
  one-bit screen, overlapping windows, menu bar, desk accessories, a paint program and a
  word processor.

---

## 1. Two layers, two looks

| Layer | Look | Rule |
|---|---|---|
| **Inside the screen** (the system) | 1984: pure black and white, 512 × 342, 8 × 8 patterns for grey | No colour, ever |
| **Around the screen** (page, boot card, site, GIF frames) | 2024 relief: our own icons embossed tone on tone, one tint at a time | Never a flat 1-bit icon; always the extruded pixel tile |

The bridge between them is the **Wallpaper** desk accessory: it picks the tint of the relief
around the screen (9 tints + rainbow, light/dark), and in "Relief" mode the room around the
machine slowly drifts, like the Sequoia dynamic wallpaper.

## 2. What the 1984 Mac was (what we pay tribute to)

| Trait | How it enters Hello 1984 |
|---|---|
| Overlapping windows, one active | Stacking WM: click to bring to front, drag by the striped title bar, grow box bottom right, close box top left |
| One menu bar at the top | Global menu bar that changes with the front app; menus open on press, choose on release |
| Desktop with disks and trash | Icons you drag anywhere; drag to the trash to delete; double-click to open |
| Finder windows | Icon view and list view over a virtual file system (disk "System" read-only, disk "Desk" in localStorage) |
| Desk accessories in a leftmost menu | Our own symbol menu (an original glyph, not a fruit): Calculator, Note Pad, Alarm Clock, Puzzle, Scrapbook, Key Caps, Control Panel, Wallpaper |
| A paint program | **Paint** — 1-bit, patterns, pencil, brush, spray, lasso, marquee, shapes, fill, text, FatBits |
| A word processor | **Write** — fonts in our own bitmaps, styles, ruler, justification, pictures pasted from Paint |
| Happy face on boot, dialog with a bomb on crash | Our own boot face and our own "sorry" icon — drawn new, not traced |
| Modal dialogs and alerts | Double-bordered dialogs, rounded buttons, default button with a thick ring |

## 3. System rules (never break)

1. **512 × 342 logical resolution**, integer scaling only, `image-rendering: pixelated`
   (phones may shrink to fit, as in Back to 1985).
2. **Inside the screen: 1-bit.** Grey is an 8 × 8 pattern, never a colour.
3. **Stack, don't tile.** One front window; everything can overlap.
4. **All ours.** Font (a bold 12-px system face and a 9-px small face), icons, the menu
   symbol, the boot face, texts and samples are drawn and written for the project. No Apple
   logo, no "Macintosh"/"Apple" name in the UI, no traced Susan Kare icon; the inspiration is
   credited in the credits only.
5. **Relief outside, always derived from our icons.** The embossed wallpaper is generated at
   runtime from the same 1-bit icon bitmaps the system uses, so the two layers stay one set.
6. **Mouse first, keyboard too** — one button, command-key shortcuts (⌘ drawn as our own
   glyph), arrows in lists.
7. **Offline, no dependencies, no build:** `index.html` + ES modules, GitHub Pages ready.

## 4. Technique

- Same base as Back to 1985: a 512 × 342 `<canvas>` for the system, vanilla ES modules, a
  hand-drawn bitmap font in `src/font.js`, a virtual FS in `localStorage`.
- New: a **stacking WM** with clip regions (redraw only what is uncovered), dragging an XOR
  outline while moving (no live drag, like 1984), a global menu bar.
- **Relief renderer** (`src/relief.js`): a second, full-page canvas behind the screen. Each
  icon pixel becomes a small square tile; tiles get a highlight on the top-left edges and a
  shadow on the bottom-right in the same hue (HSL lightness ±), plus a soft drop shadow.
  Icons are scattered on a loose grid with random rotation-free placement; "Dynamic" mode
  drifts the field slowly. Rendered at device pixel ratio, cached as an image.
- Reuse what fits from Back to 1985 (`bitmap.js` patterns, `textedit.js`, `richedit.js`,
  `fs.js`) by copying and adapting — the projects stay separate repos.

## 5. Phases

| Phase | Deliverable | Done when |
|---|---|---|
| **0** | Plan + mood board (this file and `moodboard/`) | You approve the visual direction and the name |
| **1** ✅ | Core: canvas, scaling, system font, cursor, stacking WM (drag, grow, close, z-order), menu bar, alerts; relief wallpaper around the screen | Drag 3 overlapping windows around and the relief renders in all tints |
| **2** ✅ | **Finder**: desktop icons, disks, trash, icon/list views, virtual FS | Open a disk, drag a file into a folder, throw one away, empty the trash |
| **3** ✅ | Desk accessories: Calculator, Note Pad, Alarm Clock, Puzzle, Scrapbook, Key Caps, Control Panel, Wallpaper | Each works while overlapping another app |
| **4** ✅ | Paint and Write | Draw a picture in Paint, paste it into a Write letter, save both |
| **5** ✅ | The ode: boot (relief card → our boot face → desktop), a guided **Tour**, a small game, credits, original music | The Tour plays on its own from start to end |
| **6** ✅ | Release: GitHub Pages, README, GIFs (in relief frames) | Public link works |

## 5a. Phase 1 notes (done 2026-12-14)

- `src/font.js` — the Back to 1985 glyphs cut proportional; the system face strikes them twice (bold).
  Adds `⌘` (our own four-loop glyph), `…`, `•`, `—`, curly quotes.
- `src/gfx.js` — 512 × 342, 8 × 8 patterns, XOR dotted frames, stepped rounded rectangles.
- `src/wm.js` — stacking WM: z-order, first click only brings forward, drag/grow by outline,
  close box, vertical scroll bar (arrows repeat, page click, thumb drag), global menu bar
  (press-slide-release, or click to keep open), ⌘/Ctrl shortcuts, modal alerts with a ringed
  default button, Enter/Esc, the screen's rounded corners, wristwatch cursor hook.
- `src/relief.js` — seamless relief square per tint (10 tints), tiled behind the page, slow
  drift (off under reduced motion), bezel colours from the tint; prefs in localStorage
  `hello1984.prefs.v1`.
- Apps: About, Read Me (scrolls, grows), Wallpaper (desk accessory: tint + drift).
- Special menu: Clean Up Windows, Restart, Shut Down… (alert → black screen → click restarts).
- Browser shortcuts ⌘W/⌘N/⌘Q cannot be caught, so no menu item uses them.

## 6. Open decisions

1. ~~**Name**~~ Decided: *Hello 1984* (approved 2026-12-14).
2. ~~**Default tint**~~ Decided: chartreuse, as in the mood board.
3. ~~**Game for Phase 5**~~ Decided: the Puzzle desk accessory is the game; no second one.

## 7. Phases 2–6 notes (done 2026-12-14, version 1.0)

- **2 — Finder.** `fs.js`: System (built in, locked, 400K) and Desk (localStorage
  `hello1984.desk.v1`, 800K) plus a Trash that remembers origins (Put Back). Same-disk drags
  move, cross-disk drags copy. `finder.js`: desktop icons (`hello1984.deskicons.v1`), folder
  windows by icon/name/date/size/kind, positions saved on Desk, Get Info, Rename, Duplicate,
  New Folder, Empty Trash, Erase Desk. `dialogs.js`: alert, prompt (text field), picker (list).
  WM gained double-click, icon ghost drags, zooming rectangles, click-through for folders.
- **3 — Desk accessories** in `src/apps/`: alarm, calculator, control (desktop pattern
  editor, volume, double-click speed), keycaps, notepad (`hello1984.notepad.v1`), puzzle,
  scrapbook (`hello1984.scrapbook.v1`), wallpaper; shared `da.js` menus.
- **4 — Paint and Write.** Paint ported from Back to 1985 (FatBits added, 400 × 300, pictures
  on the shared Clipboard as `{kind:'pict'}`); Write on `editor.js` (per-character styles
  b/i/u/L, per-paragraph alignment, inline pictures). Done-when met: a Paint selection pasted
  into a Write letter, both saved on Desk.
- **5 — The ode.** `screens.js` boot (sprout on a small screen → "Hello." box; `?noboot`
  skips) and credits (About ▸ Credits, end of Tour); `music.js` original waltz in F and a
  two-note start-up chime; `tour.js` drives the real WM through an overlay (Finder,
  Calculator, Paint, Copy, Write, Paste, Wallpaper tints). Verified to run start to end.
- **6 — Release.** README, `media/` GIFs and stills recorded from the canvas inside a relief
  frame (ffmpeg, 2× nearest neighbour), `favicon.svg`, og card, `.nojekyll`.
