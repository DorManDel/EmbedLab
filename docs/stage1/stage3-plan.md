# Stage 3 plan: DEH-52 Adaptive Studio shell (NOT STARTED; awaiting approval)

## PR dependency review (state on 2026-12-25)

| PR | Base | Tests | Depends on | Recommendation |
|---|---|---|---|---|
| #1 fix/animation-first | main | – (UI) | – | Merging publishes (Pages). Owner decision |
| #2 docs DEH-28 | dev/v0.4 | 7/7 | – | Review first; #7 stacks on it |
| #3 CI dev/** | dev/v0.4 | 7/7, CI ✔ | – | Merge first among code PRs so the others get CI |
| #4 asset encoder | dev/v0.4 | 13/13 | #3 (CI only) | Independent |
| #5 LabC4 tracer | dev/v0.4 | 22/22 | #3; apply the DEH-51 corrections (5×8, active-low, evidence tags) | Fix, then merge before #52 |
| #6 Pinbit assets | dev/v0.4 | 7/7 | – | Must land before any publish (DEH-57) |
| #7 Stage 1 docs | #2 | docs | #2 | Review with #2 |

Suggested order: #2 → #7 → #3 → #5 (with fixes) → #4 → #6. Stage 3 branches from dev/v0.4 once #3, #4 and #5 are in.

## Shell scope (one isolated draft PR)

1. **`studio.html`** with ES modules (needs local HTTP); legacy `index.html` untouched and still works from `file://`.
2. **Shared project state** (`src/studio/project.mjs`): Project Document + selection + view state; every panel subscribes. No panel-local copies.
3. **Layouts:**
   - A, tabbed (default): Hardware / Logic / Display / Animation / Code / Debug.
   - B, workbench: panels side by side at ≥ 1280 px.
   - C, collapsible timeline/debug strip, synchronised with the tracer (PR #5).
4. **Board preview** is persistent on all widths. On mobile it is pinned above the tabs (collapsible to half height, never only a floating mini-board). S1/S2 and the POT are operable by touch and keyboard.
5. **Inspector** drawer (right on desktop, bottom sheet on mobile) for components/pages.
6. **Performance timeline** with separate rows for Estimated / Compiled / Measured / Host-browser. Nothing is labelled measured unless it was measured.
7. **Mechanics demo** (labelled *calculated*):
   - full frame 18 432 B, vs. an 8-row block 1 536 B, vs. 4-bit indexed 4 608 B + palette;
   - dirty-redraw comparison linked to tracer events;
   - text cost per-pixel rectangles vs. row-run batching, using the 5×8 font model.
8. **Pinbit** as an optional assistant with a "hide" setting.

## Acceptance (Playwright, Chrome channel)

- Viewports 384×832, 768×1024, 1440×900 and 832×384 landscape: no horizontal overflow, no clipped controls (bounding-box checks), board visible.
- Keyboard: Tab order reaches every control; S1/S2 by Space/Enter; POT by arrow keys.
- Touch: tap S1/S2, drag POT.
- Drawers open and close; state is kept across tab, layout and orientation changes.
- Regression: legacy page GIF import + "+ Duplicate frame" (fixed harness) still pass.
- `node --test` stays green; the new modules have unit tests.

**Out of scope:** SDK code (DEH-61), boards beyond PIC24 (DEH-62), C generation/export (DEH-53/54/55), publishing.
