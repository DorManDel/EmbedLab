# Architecture review & UI-first slice (review gate, 2026-12-25)

Status: **proposal for owner review**. Nothing here is implemented except the design prototype ([`docs/prototypes/ui-first-slice.html`](../prototypes/ui-first-slice.html)) and the DEH-51 evidence fix on PR #5.
Owner decisions of 2026-12-25 are recorded in [`docs/handoffs/DEH-28-owner-decisions-2026-12-25.md`](../handoffs/DEH-28-owner-decisions-2026-12-25.md).

## 1. Review of the nine proposals

Verdicts: ✅ keep · ✂️ keep, but smaller than proposed · ⏸ defer until a named trigger.

| # | Proposal | Verdict | Objection / smallest version | Trigger to grow |
|---|---|---|---|---|
| 1 | Shared versioned project model | ✅ ✂️ | One JSON document: `{schemaVersion, board, pages[{id, components[]}], assets{}, bindings[]}`. Integer version plus pure `migrate(v→v+1)` functions. **No** event sourcing, CRDT or plugin schema. The PR #5 node graph stays a separate optional `behaviour` section, not merged into the UI model now. | Collaboration or undo-across-sessions (not planned) |
| 2 | Reuse GIF-to-C pipeline / Asset Encoder | ✅ | Studio imports `src/asset-encoder.mjs` (PR #4, output-preserving, golden-tested). The legacy GIF decoder is extracted the same way (vm golden test against `index.html`). `index.html` itself is **not** touched. An image component references `assets[id]` holding the encoded form, not raw pixels. | – |
| 3 | Common rendering representation | ✅ **core** | A **draw list**: `fillRect`, `hline/vline` (for Line), `text` (5×8 font), `blit` (asset + encoding), already clipped to 96×96 with RGB565 colours. The simulator rasterises it; the C generator prints it. This is the single abstraction that pays for itself immediately. PR #5 already emits draw ops; align the names. | – |
| 4 | Board-aware rendering strategies | ✂️ | Two behaviours only: **page draw** (direct to SSD1351 GDDRAM, no MCU framebuffer) and **dirty redraw** of bound components (redraw that component's rect). A `renderPolicy` field in the profile with one value: `regions`. Partial band buffers (e.g. 8 rows = 1 536 B) and full framebuffers are not built. | Overlapping animated components (band buffer); ESP32/RP2040 (full framebuffer) |
| 5 | Portable SDK + board adapters | ✂️ | For the slice: `el_gfx.h` (5 functions: `el_fill_rect`, `el_hline`, `el_vline`, `el_text`, `el_blit`) + `el_display.h` (window, stream, inverse) + `board_pic24.c` (buttons, LEDs, ADC). **Two display backends behind `el_display.h`:** (a) a thin adapter that calls the `oledC_*` functions already in the user's own MPLAB project (names only; no Microchip code copied or shipped), giving hardware results fastest; (b) the clean-room SSD1351 driver from the datasheet (approved), developed after the UI workflow works. | Second board |
| 6 | LVGL and libraries as optional backends | ✅ ⏸ | Agreed, but not in the slice at all. The only constraint now: the model stores colours as `#rrggbb` and geometry in display pixels, so nothing PIC24-specific leaks into the model. | ESP32/RP2040 work (DEH-62) |
| 7 | Module manifests, resources, compatibility | ⏸ **objection to my own ADR-0011** | The manifest plus capability resolver has no concrete user yet: the slice needs one fixed file set. Replace it for now with (a) a static export file list, (b) a **resource estimate** per component (flash = const data + encoded assets; RAM = per-binding state), and (c) **compatibility checks** against the board profile: bounds 96×96, RGB565, pins exist, **no pin conflicts** (for example a binding on RA10 collides with the Accel click CS in socket B). ADR-0011 is amended to "Proposed, deferred: manifests arrive with the first optional module". | First optional module (Accel click, ADXL345) or second board |
| 8 | Preview/export equivalence | ✅ | Three levels. **L1 op equality:** generated C compiled with host `gcc` against a recording shim of `el_gfx.h` must emit the same op sequence as the JS draw list. **L2 pixel equality:** host raster of those ops equals the Studio raster (byte-exact RGB565). **L3 hardware:** photo/visual check on the board, recorded as *hardware-tested* by the owner. L1 and L2 run in CI (ubuntu has gcc). | – |
| 9 | Generated C ownership / regeneration | ✅ ✂️ | Generator owns `ui_generated.c/.h` entirely (banner: *generated, do not edit*). The user owns `app.c` (created once, **never overwritten**; existing files are skipped and reported). Integration only through hooks: `ui_init()`, `ui_page_show(id)`, `ui_set(binding, value)`, `ui_update()`. **No** protected regions and **no** parsing of edited C (fragile, high cost). Export writes a new folder/zip; it never writes into an MPLAB project in place. | – |

**Complexity to cut now:** manifest resolver; multi-backend `gfx`; band/full framebuffers; F1–F3 fidelity tiers (the slice is F0: static UI plus simple bindings); staged C execution; Blockly; scheduling simulation; Optimization Lab passes (show metrics only); Pinbit (after the slice). Layouts A+B+C stay because they are CSS only (see prototype).

## 2. Recommended minimal implementation (UI-first slice)

```text
studio.html                         # new page beside index.html (HTTP), legacy untouched
src/studio/project/schema.mjs       # v1 document, validate(), migrate()
src/studio/project/commands.mjs     # add/move/resize/set-prop/page ops + undo stack
src/studio/render/color.mjs         # hex <-> RGB565 (one function, shared)
src/studio/render/drawlist.mjs      # page -> draw list (clip, z-order)
src/studio/render/raster.mjs        # draw list -> Uint16Array(96*96)
src/studio/render/font5x8.mjs       # original glyph table (not the course font file)
src/studio/assets/gif.mjs           # extracted legacy decoder (golden-tested)
src/studio/export/c-pic24.mjs       # draw list + bindings -> ui_generated.c/.h, app.c template
src/studio/export/estimate.mjs      # flash/RAM/SPI-bytes estimates with stated assumptions
src/studio/behaviour/bindings.mjs   # S1/S2/POT -> component properties (simulated)
src/studio/ui/*.mjs                 # shell, palette, tree, inspector, board, timeline
sdk/el_gfx.h, sdk/el_display.h, sdk/el_gfx.c, sdk/board_pic24.c, sdk/adapters/el_display_oledc.c
tests/studio/*.test.mjs, tests/sdk/*.c (host gcc)
```

**Reference project: RGB Editor X** (re-created from its *behaviour*, not its code). One page "Mixer":

- title text, three sliders R/G/B, a colour swatch;
- **S1** selects the next slider; **POT** sets the selected slider's value; **S2** toggles inverse display;
- LED1/LED2 flash on press;
- a second page shows multi-page support.

The RGB LED PWM output is **not** in the slice; it is listed as the first behaviour extension.

**Static vs. behaviour export:** `ui_page_<id>_draw()` contains only draw calls. Bindings generate a separate `ui_bindings.c` with a polled `ui_update()` that redraws the dirty rects of bound components. Each part can be exported and tested on its own.

## 3. Integration sequence (verified dependencies)

Facts checked on 2026-12-25:

- All open PRs touch **disjoint files**, and pairwise `git merge-tree` is clean.
- dev/v0.4's workflow runs only `tests/*.test.mjs` and has no `pull_request` trigger for `dev/**`. **PR #5's tests live in `tests/studio/` and would not run in CI until PR #3 is merged.**
- PR #7 is stacked on PR #2's branch.

| Step | PR | Why here | After merge |
|---|---|---|---|
| 1 | **#3 CI** | CI-first: gives every later PR checks, including subfolder tests | Re-run CI on #4, #5, #6 (push or close/reopen) |
| 2 | **#2 docs** | ADRs referenced by everything else | GitHub retargets #7 to dev/v0.4 when #2's branch is deleted; otherwise retarget manually |
| 3 | **#7 Stage 1 + this review** | Evidence and decisions | – |
| 4 | **#5 tracer** (now 23/23, DEH-51 fixes) | Draw-op vocabulary that the slice aligns with | – |
| 5 | **#4 encoder** | Needed by GIF import in the slice | – |
| 6 | **#6 Pinbit assets** | Must precede any publish (DEH-57) | – |
| 7 | **#1** (into `main`) | Merging publishes Pages | Owner decision, separately |

Then the slice comes as **stacked draft PRs off dev/v0.4**, each small and reviewable:

1. S-1: model + commands + colour + draw list + raster (no UI), unit tests.
2. S-2: Studio shell with board preview, palette, tree, inspector, pages, save/load.
3. S-3: GIF/image import through the encoder.
4. S-4: C export + host-gcc equivalence tests (L1/L2).
5. S-5: bindings + RGB Editor example + LabC4 regression.

**Preview plan:** each slice PR attaches Playwright screenshots at the four viewports. A preview build is served locally (`python -m http.server`). **No Pages deploy** before the owner approves a merge to `main`.

## 4. Acceptance criteria

| Area | Test (automated unless noted) |
|---|---|
| Component editing | For each of rectangle, line, text, image, button and slider: add, select, drag (pointer and arrow keys), resize via handles and via inspector, change colour/text/value. Model and draw list update; undo/redo restores the exact previous document (deep-equal). Components cannot leave 0..95 (clamped or flagged). |
| Pages | Add, rename, reorder and delete pages; switching pages keeps the per-page selection; export emits one draw function per page. |
| Save/load round-trip | `load(save(doc))` deep-equals `doc`; a v1 file loads after a schema bump through `migrate`; unknown fields are preserved; invalid files are rejected with a message, never partially applied. |
| GIF import regression | The legacy page's GIF import still produces the same C text as the golden fixture. The Studio import of the same GIF yields the same encoded rects/runs as `src/asset-encoder.mjs` golden data (PR #4). The legacy "+ Duplicate frame" passes with the fixed harness. |
| Simulator vs. generated ops | L1: host-gcc build of `ui_generated.c` with a recording shim emits the same op sequence as the JS draw list for every page of the reference project. L2: raster byte-equality. |
| RGB565 & boundaries | `to565` checked at #000000, #FFFFFF, #FF0000, #00FF00, #0000FF and mid-greys against a hand-computed table; the round-trip error is ≤ 1 quantisation step per channel. Ops are clipped at x/y 0 and 95; a 1-px rect at (95,95) is drawn and anything at 96 is not. |
| Memory estimates | Each estimate states its formula and assumptions next to it: flash = Σ const op data + encoded assets (bytes); RAM = Σ per-binding state + font table in flash (0 RAM); SPI bytes = Σ(7 + 2·w·h) per fillRect window. All labelled **Estimated**. The XC16 *Compiled* figure arrives only from a real build (DEH-55). |
| Viewports | 1440×900, 768×1024, 384×832 and 832×384: no horizontal overflow; no control outside the viewport except inside a scrollable tab strip; board/OLED visible without scrolling on load; S1/S2/POT operable by touch and keyboard. |
| Existing suites | `node --test "tests/**/*.test.mjs"` green on every PR (currently 7 base + 13 encoder + 23 tracer); the legacy page opens from `file://`. |
| Hardware (manual, owner) | Exported project builds in MPLAB X 6.05 / XC16 2.10 with the user's own driver files; the screen matches the preview photo; recorded as *hardware-tested* with date and photo (private). |

## 5. Hardware facts in this round

Full table: [`docs/hardware/board-registry.md`](../hardware/board-registry.md).

- The OLED C click is in **mikroBUS A**. Every course pin (CS RC9, D/C RC3, RST RA13, R/W RC1, SPI RB13–15) matches socket A's nets.
- The Accel click is in **mikroBUS B**.
- The target is U1 PIC24FJ256GA705; U4 PIC24FJ256GB106 is the on-board programmer.
- Buttons are active-low; LEDs are active-high.
- The 8 MHz external oscillator is not fitted, which explains the FRC clock.
- SPI clock is 2 MHz, *inferred* (family formula; device-specific citation and logic-analyser measurement still open).

## 6. Jira change proposal (not applied; needs owner approval)

| Ticket | Proposed change |
|---|---|
| DEH-52 Studio shell | Re-scope to **S-2** (shell, board preview, palette, tree, inspector, pages, save/load) with the §4 acceptance. Depends on S-1 and #3. |
| *new* S-1 | "Project model v1 + draw list + RGB565 raster" (no equivalent ticket exists). Blocks DEH-52 and DEH-53. |
| DEH-53 C generator | Re-scope from "LabC4 C generator" to **S-4**: UI C export + host-gcc L1/L2 equivalence; LabC4 becomes a regression example. Absorbs the export half of the **DEH-54** spike. |
| *new* S-3 | "Studio image/GIF import through the shared encoder" (DEH-60 stays the optimisation fixtures). Depends on DEH-50 (PR #4). |
| *new* S-5 | "Bindings (S1/S2/POT) + RGB Editor reference example". Depends on S-2 and DEH-51. |
| DEH-56 hardware verification | Depends on S-4; acceptance: owner photo and build log, class *hardware-tested*. |
| DEH-61 SDK | Amend: manifests/resolver **deferred** (trigger: first optional module); slice = `el_gfx` + `el_display` with the user-driver adapter and then the clean-room SSD1351 driver (approved). |
| DEH-62 boards | Socket/pin evidence done (A = OLED C, B = Accel). Remaining: SPI clock citation + logic-analyser measurement; red-channel RGB drive; Accel chip and jumper mode. Uno dropped; ESP32 bridge deferred. |
| DEH-58, DEH-59 | Mark "after UI slice": Mechanics/Optimization passes and staged C stay specs only. |
| DEH-48 | Remaining owner item: LabC4 counter source (Moodle search by the owner). |
| DEH-46, DEH-51 | Evidence in PR #7 / PR #5. Close only after those PRs are merged and CI is green. |
