# S-1/S-2 acceptance evidence (2026-12-25)

Produced by `python3 tools/e2e/studio_acceptance.py http://127.0.0.1:8790 docs/evidence/S2-studio-2026-12-25` against branch `feature/deh-52-studio-designer`. Environment: Playwright 1.63 (Python), Chrome channel, Linux.

| File | What it shows |
|---|---|
| `results.json` | **41/41** browser checks: editing, layers, undo/redo, pages, snap, zoom, save→reopen byte equality, Run-mode simulation, touch (real CDP touch events), four viewports |
| `studio__desktop-1440x900.jpg`, `studio__tablet-768x1024.jpg`, `studio__mobile-384x832.jpg`, `studio__landscape-832x384.jpg` | the four acceptance viewports with the RGB mixer demo open |
| `demo-create-from-scratch.gif`, `demo-0*.jpg` | building an interface from a blank project, then Run mode |
| `acceptance-ui.embedlab.json` | the project saved during the test; reopen it with **Open** |

All Run-mode behaviour is simulated. No hardware behaviour or performance is claimed.
