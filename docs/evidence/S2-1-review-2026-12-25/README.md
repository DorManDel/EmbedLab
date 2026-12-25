# S-2.1 review evidence (2026-12-25)

| File | Shows |
|---|---|
| `dirty-region-check.mjs` + `.out.txt` | 10 mutation scenarios: optimised (prev + changed ops) vs full redraw. 9 pixel-identical; **layer reorder missed (150 px)**. Run on the S-1/S-2 branch. |
| `inspector-null-defect.jpg` | literal "null" in the inspector (rect/line/button/slider) |
| `proto__*.jpg` | S-2.1 design prototype at 1440×900, 768×1024, 384×832, 832×384, plus the Dirty-regions state and the Logic/Debug workspaces |

The prototype is static illustration except the workspace tabs, the view switch, the panel splitters and collapse, and the Full/Dirty toggle.
