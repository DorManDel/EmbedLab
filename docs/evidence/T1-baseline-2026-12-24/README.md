# T1 baseline browser acceptance (DEH-46), 2026-12-24

Tool: Playwright 1.63 (Python) with Google Chrome, local static server. Script: `baseline.py`; raw results: `baseline.json`. Screenshots are downscaled JPEGs at 384x832, 832x384, 768x1024 and 1440x900 for each ref.

| Ref | SHA | Page errors | Horizontal overflow | Notes |
|---|---|---|---|---|
| `main` | `c6e267f` | 0 | none | one 404 resource on first load (likely favicon) |
| `fix/animation-first` (PR #1) | `0b559b6` | 0 | none | opens Animation Studio first, as intended |
| `dev/v0.4` | `7413e30` | 0 | none | same page as PR #1 |

Paths exercised on desktop (each ref): S1, S2, Invert, Generate C, Code to canvas (Display Studio); New Clawd, + Layer, Generate in-betweens, Import display frames, Send to Display Studio, Generate C, Play, Pause (Animation Studio). All 14 clicks succeed in all three refs, including **"+ Duplicate frame"** (frames 1 → 2). *Correction (2026-12-25, DEH-46):* the original run reported a timeout on that button. The cause was the harness, not the app: a `startsWith('a')` test routed `addframe` to the Animation tab, which hides the Display Studio layout. `baseline.py` now uses an explicit tab map; re-run results are in `baseline.json`. Display C output is 786 characters and Animation C output 1,618 characters in all three refs.

GIF importer (`dev/v0.4`): a synthetic 2-frame 48x48 GIF went from 1 frame to 2 frames after "Import & generate".

Not covered: manual visual review, touch gestures, file:// opening, performance. No hardware involved.
