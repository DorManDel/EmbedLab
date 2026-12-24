# Owner acceptance checklist: S-1 + S-2 (EmbedLab Studio UI designer)

Setup: `git checkout feature/deh-52-studio-designer && python3 -m http.server 8000`, then open <http://localhost:8000/studio.html> (desktop) and the same URL on a phone on your LAN (`http://<your-pc-ip>:8000/studio.html`).

## Create from scratch (Design mode)
- [ ] **New** gives an empty page.
- [ ] Add each component (Rectangle, Line, Text, Image, Button, Slider) from the palette. Each appears centred and selected.
- [ ] **Drag a component:** it moves in whole pixels, and the status bar shows x/y.
- [ ] Resize a rectangle, button or slider with the corner and edge handles.
- [ ] Drag the two endpoint handles of a line.
- [ ] Change colour, text, scale, slider value and stroke in the Inspector. The RGB565 value is shown next to each colour.
- [ ] Set **Snap** to 4 px and drag: positions land on multiples of 4.
- [ ] Use zoom **+ / − / Fit**, Ctrl+wheel, and pinch on a phone.
- [ ] Layers: select by clicking, use ⤒ ▲ ▼ ⤓, and toggle visibility (👁).
- [ ] Duplicate (Ctrl+D) and Delete (Del); **Undo/Redo** (Ctrl+Z / Ctrl+Shift+Z) reverses each step.
- [ ] Pages: + Page, Rename, Duplicate, Delete (the last page cannot be deleted).
- [ ] **Save** downloads `*.embedlab.json`; **Open** the same file and get the identical project.
- [ ] **Examples → RGB mixer demo** opens the reference project.

## Run mode (simulated)
- [ ] **S1** moves the focus marker R → G → B; LED1 is lit while held.
- [ ] **POT** sets the focused slider; the swatch and the simulated RGB LED follow.
- [ ] **S2** toggles inverse display; LED2 is lit while held.
- [ ] The **SIMULATED** label is visible; the design itself is not changed by Run mode.
- [ ] **Performance:** shows payload vs overhead, SPI bytes and time @ 2 MHz (inferred), memory per strategy, and "full vs changed regions" after an input (dirty rects outlined).

## Layout
- [ ] Desktop: three columns, all panels collapsible.
- [ ] Tablet: left column plus Inspect / Draw list / Perf drawer.
- [ ] Phone: board pinned on top; bottom tab bar (Add, Layers, Pages, Inspect, Draw list, Perf).
- [ ] Landscape phone: board beside its controls; nothing clipped.

## Regression
- [ ] `index.html` (legacy GIF Studio) still works, including from `file://`, GIF import and "+ Duplicate frame".
- [ ] `node --test "tests/**/*.test.mjs"` is green (56/56).

## Decide
- [ ] Accept S-1 (PR #8) and S-2 (PR #9) for merge into dev/v0.4, or list changes.
- [ ] Choose the next slice: S-3 (GIF/animation import), S-4 (C export + equivalence) or S-5 (binding export).
