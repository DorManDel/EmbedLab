# S-2.1 Studio Usability & Quality: engineering review (review gate)

Status: **proposal for owner review, 2026-12-25.** Nothing in S-2.1 is implemented. PRs #8 and #9 are **not** merged.
Inputs: owner brief "S-2.1 Studio Usability & Quality"; ADR-0001…0011; `docs/architecture/studio-s1-s2.md`; PRs #8 and #9; evidence in `docs/evidence/S2-studio-2026-12-25/`.
Prototype: [`docs/prototypes/s2-1-workspace.html`](../prototypes/s2-1-workspace.html) (static design prototype, not production).

## 1. Current status (verified 2026-12-25)

| Item | State |
|---|---|
| `dev/v0.4` | `dcade80` (PRs #2–#7 integrated; CI 29/29) |
| PR #8 (S-1) | draft → dev/v0.4, `d32c4f4`, CI `core` success (54/54) |
| PR #9 (S-2) | draft → dev/v0.4, `a5bc8ca` on top of `d32c4f4`, CI `core` success (56/56) |
| #8 → #9 dependency | Simulated `merge-tree` of #8 into dev/v0.4 is clean; #9 then reduces to **exactly its own commit: 22 files, additions only**. Merge #8 first, then #9 (no rebase needed). |
| PR #1 | open, targets `main`, untouched |
| Browser tests | 41/41 locally (`tools/e2e/studio_acceptance.py`); **not in CI** |
| Jira | DEH-63 and DEH-52 In Progress; DEH-51 In Progress; DEH-53/64/65 Backlog; DEH-58/59 deferred; **no S-2.1 issues exist yet** |

## 2. Problems confirmed by inspection

| # | Severity | Problem | Evidence |
|---|---|---|---|
| P1 | **High (correctness)** | Changed-region comparison **misses layer-order changes**. No component's op list changes, so no dirty rect is produced; the optimised frame differs from the full redraw by 150 px. The other 9 scenarios (recolour under overlap, move, hide, resize, delete, text change, diagonal line, image under text, off-screen) are pixel-identical. | `docs/evidence/S2-1-review-2026-12-25/dirty-region-check.mjs` + `.out.txt` |
| P2 | Medium (visible) | The inspector shows a literal **"null"** under the geometry of rect, line, button and slider. Cause: `resizable \|\| type==='line' ? null : …` puts `null` into `replaceChildren`. | Playwright inspection of all 6 types |
| P3 | Medium | Text with a transparent background shows a **black** colour swatch (nullable colour has no "none" state in the picker). | screenshot |
| P4 | **High (UX)** | **Bindings are invisible in the UI.** Deleting a bound slider silently prunes its bindings (correct for validity, but the user is not told). Duplicating a component or page never copies bindings, and this is undocumented. | `grep bindings src/studio/ui/*` = 1 incidental reference |
| P5 | Medium | Canvas and board are one view: zoom is capped by the board frame; on a phone the display is 3× with unused space. | S-2 screenshots |
| P6 | Medium | Single selection only (Shift-click adds, but there is no marquee). No align/distribute, groups, guides or multi-object resize. | code |
| P7 | Low | Images cannot be resized; no resampling rule is defined. | code |
| P8 | Low | Snap and grid controls are hidden below 700 px (`hide-sm`), so there is no snapping on phones. | `studio.html` |
| P9 | Medium (QA) | Browser suite not in CI; `ui-syntax` is the only UI guard in CI. | workflow |
| P10 | Low | #9's base is dev/v0.4 (needed for CI), so its diff shows S-1 too. Resolved automatically once #8 merges. | §1 |
| P11 | Low | The performance panel is a column of numbers; no visual of payload vs overhead, budget or memory. | screenshot |

## 3. Research findings (sources)

| Topic | Finding | Implication for us |
|---|---|---|
| Figma alignment/distribution: <https://help.figma.com/hc/en-us/articles/360039956914> | Distribute keeps the outermost objects fixed and works on one axis at a time; Tidy up works on both axes. | Same semantics: align to selection bounds; distribute needs ≥ 3 items and keeps the ends; integer remainder spread deterministically. |
| Figma Smart selection: <https://help.figma.com/hc/en-us/articles/360040450233> | Spacing handles between evenly spaced layers. | Defer (S-2.2); guides + distribute cover the need first. |
| Unity layouts: <https://docs.unity3d.com/Manual/CustomizingYourWorkspace.html> | Tabs dock into zones; layouts are saved and restored from the toolbar. | Named workspaces with persisted panel sizes. **Free docking is not needed** on a 96×96 target. |
| Wokwi `diagram.json`: <https://docs.wokwi.com/diagram-format> | Parts + connections are a separate file from firmware. | Keep **board configuration** (profile, attached clicks, pin use) separate from **application behaviour**. Proposed: `board.attachments[]` (OLED C on mikroBUS A, Accel on B) feeding pin-conflict checks. |
| SquareLine events: <https://docs.squareline.io/docs/1.3.3/events> | Events = trigger + actions; "Call function" generates skeletons in `ui_events.c`; play mode is separate. | Matches our Design/Run split and the generated-vs-user C split. The event/action model below follows trigger → condition → actions. |
| LVGL widgets: <https://docs.lvgl.io/9.2/> | Bar, arc, switch, chart, LED, scale, spinner… | Widget roadmap order: bar/progress, switch/toggle, counter, gauge (arc), graph (chart). These are our own lightweight widgets on PIC24; LVGL only on capable boards (ADR-0011). |
| Perfetto track events: <https://perfetto.dev/docs/instrumentation/track-events> | Tracks, slices (time-bounded), counters, flows. | Trace model: tracks `input / debounce / logic / draw / spi / anim`; slices for operations; counters for bytes/µs. Future export to Chrome/Perfetto JSON. |
| Konva (MIT): <https://konvajs.org/docs/about.html>, resize snapping demo <https://konvajs.org/docs/select_and_transform/Resize_Snaps.html> | Retained scene graph, Transformer handles; object snapping is a copy-in demo. | Introduces a second, float-based renderer beside our RGB565 raster. **Not adopted.** |
| Fabric.js (MIT) groups/ActiveSelection: <https://fabricjs.com/api/classes/group/> | Hierarchical groups with transforms. | Transform hierarchies are exactly what we want to avoid. **Not adopted.** |
| Dockview (MIT, zero deps): <https://github.com/mathuo/dockview> | Tabs, groups, splitviews, floating, serialisation. | Strong library, but needs vendoring a build into a buildless repo, and adds docking our users don't need. **Not now**; keep as an option. |
| Blockly (Apache-2.0): <https://github.com/google/blockly> | Mature visual programming. | Defer. The event/action JSON is designed so Blockly could later be one editor of it. |
| Aseprite licence: <https://community.aseprite.org/faq> | Source-available EULA; no redistribution. | Inspiration only for future pixel/animation UX. No code. |
| Playwright CI: <https://playwright.dev/python/docs/ci-intro> | `python -m playwright install --with-deps` in GitHub Actions. | Add a `browser` job using bundled Chromium (the script gains `--channel`). |

## 4. Recommendations per problem (extend / library / simpler)

| Problem | (1) Extend ours | (2) Library | (3) Simpler alternative | **Recommendation** |
|---|---|---|---|---|
| Selection, marquee, transforms | ~250 lines in `stage.mjs`; integer-exact | Konva Transformer / Fabric ActiveSelection: float transforms, second renderer, ~150 KB+ | — | **(1)**. Multi-select = move, align, distribute, delete, duplicate. **Multi-object resize deferred** (integer rounding of scaled children is lossy and rarely needed at 96×96). |
| Groups | flat `group` id per component | Fabric Group (hierarchical transforms) | no groups, use multi-select | **Flat `groupId`**: one level, editor metadata only, no transforms, never in the draw list. Click selects the group; double-click enters it. |
| Smart guides / snapping | edges + centres of display and siblings within 4 screen px; overlay only | snapping plugins (Konva-only) | grid snap only (exists) | **(1)**: guides are overlay state, never in the project or draw list. |
| Panels | CSS grid + 2 splitters + collapse, sizes in localStorage (~120 lines) | Dockview | fixed panels (now) | **(1)**. Revisit Dockview if users need docking. |
| Canvas vs Board | two views of the same raster | — | — | **(1)**: segmented `Canvas \| Board \| Split`. Design defaults to Canvas, Run to Board, Split on desktop. Phone: the Canvas/Board toggle is always visible; the board is never only a mini overlay. |
| Workspaces | Design (real); **Logic = read-only bindings table (real, fixes P4)**; Debug = simulation event log (real) + "timeline: placeholder"; Learn = explanations of the current metrics (real) + "lessons: placeholder" | — | tabs that say "coming soon" | **(1) with honest partial content**, each placeholder labelled. |
| Circle/triangle | new primitives emitting **`spans` ops** (per-row runs computed in JS) | — | emit `circle`/`tri` ops and reimplement in C | **Spans**: geometry is computed once, deterministically; the C backend only streams spans, so pixel parity is structural, not hoped for. Cost: up to 1 window per row (shown in metrics). |
| Image resize | `props.fit:'nearest'`, asset untouched | — | no resize | **(1)**: `srcX = floor(dx·sw/dw)`, `srcY = floor(dy·sh/dh)` (integer math, C-identical). Export bakes the resized pixels (flash = w·h·2, shown). No smoothing filters (non-deterministic across platforms, costly on PIC24). |
| Library with previews | thumbnails rendered by **our own raster** | — | icon list (now) | **(1)**: previews show device-exact pixels. Sections: Primitives / Widgets (+ greyed planned) / Modules (placeholder). |
| Perf visuals | SVG bars + display overlays from existing metrics | chart libs | numbers (now) | **(1)**: stacked payload/overhead bar; SPI time vs frame-budget bar; SRAM bar (pixel storage 0 B, other runtime "unknown until compiled"); flash bar; tier badges; dirty heat overlay; interactive Full ↔ Dirty replay. |
| Browser tests in CI | Python script + bundled Chromium job | Playwright Test (Node) | keep local | **(1)** now (zero new runtime deps; CI-only pip install). Port to `@playwright/test` only if a `package.json` is introduced later. |
| Event/action system | ADR-0012 + converter tests | Blockly runtime | keep bindings | **Design only (ADR-0012), no engine.** See §5. |

**Dependency cost of the recommendation: zero new runtime dependencies.** CI gains `pip install playwright` + Chromium (≈ 1–2 min per run).

## 5. Architecture implications

**Model separation (unchanged principle):**
- The project holds content.
- Selection, viewport, guides, panel sizes, the active workspace and the open view are UI state in localStorage, never in the project or the draw list.
- A unit test asserts that the draw list is identical with and without editor state.

**Schema v2 (one migration step, additive):**
- `component.groupId?: string` and `project.groups{ id: {name} }`.
- New types `circle {fill, stroke, strokeWidth}` (square bbox, `w === h` enforced) and `triangle {x1,y1,x2,y2,x3,y3 in props; fill}`.
- `image.props.fit: 'nearest'` with `w`/`h` editable.
- `board.attachments[]`.
- v1 files migrate unchanged plus defaults.

**Deterministic rasterisation rules (to be tested and later mirrored by S-4):**
- **Circle:** bbox `x, y, d` (`w = h = d`). A pixel `(px, py)` is inside iff `(2px+1−2x−d)² + (2py+1−2y−d)² ≤ d²`. This is pure integer arithmetic; on PIC24 it needs 32-bit `long` for `d` up to 256. Stroke = inside(d) ∧ ¬inside(d−2s) on the same centre.
- **Triangle:** sample at pixel centres using doubled integer coordinates with edge functions and a **top-left rule**, so shared edges are drawn exactly once. Degenerate triangles produce no pixels.
- **Both** are emitted as `{op:'spans', rows:[[y, x0, x1], …], color}`. Raster tests pin exact pixel sets for d = 1, 2, 3, 8, 96 and for several triangle orientations, including clipping.
- **Image `nearest`:** the formula in §4; tests cover 2×, 0.5×, non-integer ratios and 1-px edge cases.

**Dirty regions:**
- Fix P1 by treating a component whose relative z-order changed as changed (old ∪ new box).
- Add a property test: for scripted mutations, `prev + changedOps == fullRedraw` pixel-for-pixel.
- The UI may only say "equivalent" for the cases this test covers.

**Event/action model (ADR-0012, design only):**
```json
{ "id":"r1", "on": {"source":"S1", "event":"press"},
  "if": [{"var":"mode", "eq":"edit"}],
  "do": [{"action":"cycle", "var":"focus", "over":["sliderR","sliderG","sliderB"]}] }
```
- Variables: `vars{ focus: {type:'enum'…}, … }`.
- Each current binding is a **macro** that expands to rules. For example, `cycleFocus` becomes the rule above; `setValue` becomes `on POT.change do set(target.value, map(POT, 0, 1023, min, max))`; `rgbLed` becomes `on change(r, g, b) do led.rgb = (…)`.
- S-2.1 ships only the ADR and a converter test proving the current bindings are expressible. The runtime and editors come later; reusable modules = components + vars + rules packaged together.
- **Hourglass reference project** (future, not built): exercises timers, an accelerometer event (Accel click on mikroBUS B), state transitions, animation and dirty-region optimisation. It is recorded in the roadmap only.

## 6. Proposed PRs and Jira (none created yet)

Small PRs, each off dev/v0.4 after #8 and #9 merge, each with unit + browser tests:

| PR | Package | Content | Size |
|---|---|---|---|
| S21-1 | A Engineering & QA | **Fix P1 (z-order), P2 (null), P3 (none swatch)**; dirty-region property test; binding-integrity tests (delete/duplicate component and page); stable-id tests; Playwright `browser` CI job + artifacts | S |
| S21-2 | C Workspace | Workspace tabs (Design, Logic read-only bindings, Debug event log, Learn), Canvas / Board / Split, resizable + collapsible panels, phone snap/grid, notice when bindings are pruned | M |
| S21-3 | B Interaction I | Multi-select + marquee, align (6) + distribute (2), multi-object undo | M |
| S21-4 | B Interaction II | Flat groups (group/ungroup, enter group), smart guides | M |
| S21-5 | D Library | Schema v2 migration; circle + triangle via spans; image nearest resize; library with raster previews; planned widgets greyed; Modules placeholder | M |
| S21-6 | E Performance | Visual inspector (bars, budgets, tier badges), dirty heat overlay, interactive Full ↔ Dirty replay, trace-track skeleton (Debug) | M |
| S21-7 | docs | ADR-0012 event/action model + converter test; hourglass roadmap entry | S |

**Jira proposal:**
- Create five tasks under DEH-28: **S-2.1 A–E**, label `s2-1`.
- E relates to DEH-58 (which stays deferred for the Mechanics Library / Optimization Lab).
- B and D block S-3 (DEH-64); A blocks all others.
- DEH-52 and DEH-63 move to Done only after #8/#9 are merged with owner acceptance.

## 7. Acceptance criteria (S-2.1)

- **Automated, unit:**
  - align/distribute results (incl. remainders);
  - group/ungroup and group move;
  - multi-object undo/redo exactness;
  - binding integrity after delete/duplicate of components and pages;
  - stable ids across save/load/duplicate;
  - v1 → v2 migration and invalid files;
  - circle/triangle pixel sets incl. clipping;
  - nearest resize;
  - overlap + clipping;
  - draw-list determinism and **no editor state in the draw list**;
  - dirty-region property test (incl. z-order);
  - Design/Run isolation.
- **Automated, browser (in CI):**
  - marquee and Shift selection;
  - align toolbar;
  - group via keyboard and menu;
  - guide snapping;
  - image resize handles;
  - library drag/click;
  - workspace and view switching;
  - panel resize and collapse persisted;
  - touch marquee/drag;
  - the 4 viewports;
  - the legacy GIF Studio regression (14 clicks + GIF import).
- **Manual (owner):**
  - feel of guides and selection;
  - readability of the performance visuals;
  - tablet/phone comfort;
  - placeholder labelling is honest.
- **Not verified in S-2.1:** any hardware behaviour, SPI frequency, or real dirty-region rendering on PIC24.

## 8. Owner decisions requested

1. **Multi-object resize:** defer (recommended) or include with documented rounding?
2. **Groups:** flat one-level `groupId` (recommended) or nested groups?
3. **Circle/triangle as `spans` ops** (recommended: structural C parity, more windows) or dedicated `circle`/`tri` ops (fewer bytes, needs a C re-implementation + parity tests)?
4. **Resized images baked at export** (flash cost shown), recommended, or scaled at runtime on the MCU (CPU cost)?
5. **Panels:** home-grown splitters (recommended) or Dockview now?
6. **Browser CI** with the Python script (recommended) or introduce `package.json` + `@playwright/test`?
7. **Merge order:** approve merging #8 then #9 into dev/v0.4 before S21-1, so S-2.1 PRs are small diffs.
8. **Jira:** approve creating S-2.1 A–E as proposed.
