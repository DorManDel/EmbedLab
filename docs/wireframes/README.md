# Workspace wireframes (DEH-58)

Low-fidelity layout proposals for owner choice. **They are not visual designs.** Final styling belongs to Dor and ChatGPT, and the WebForge shell is not used until a canonical revision is approved. Regenerate with `python3 -I generate_wireframes.py` (stdlib only), then screenshot.

| File | Layout |
|---|---|
| `layout-a-tabbed-studio.svg/.png` | A: owner's suggestion. Top tabs (Hardware, Logic, Display, Animation, Code, Debug/Perf, Mechanics), left library, central board, right Inspector + MCU Task Manager, collapsible bottom Timeline/Trace/Performance |
| `layout-b-workbench.svg/.png` | B: activity rail + side panel; board above the editor; pinned performance |
| `layout-c-stage-timeline.svg/.png` | C: game-engine stage; one time-aligned timeline for inputs, logic events, Draw Ops, SPI bytes and keyframes; Mechanics, Optimization Lab and v0.3 Studios open as "rooms" |
| `views-mechanics-optlab-performance.svg/.png` | Mechanics Library entry, Optimization Lab comparison and Performance Inspector; fits any layout |

Every layout keeps the existing Display Studio, Animation Studio and GIF tools reachable: as the Display/Animation tabs (A), the `v0.3` activity (B) or a room (C).

## Trade-offs

| | A Tabbed studio | B Workbench | C Stage + timeline |
|---|---|---|---|
| Board always visible on desktop | yes | yes | yes |
| Board on mobile | fixed, with drawer below | picture-in-picture only | fixed, with timeline strip |
| Discoverability for students | high (named tabs) | medium (icon rail) | medium |
| Space for the Blocks/Code editor | shares the centre with the board | dedicated area below the board | limited, opens over the stage |
| Cause and effect over time (debugging) | in the bottom panel | pinned sparklines | strongest: one time axis |
| Fit for animation/scene work | via tab | via activity | strongest |
| Implementation cost for T5 | lowest | medium | highest (timeline lanes) |

## Recommendation for the T5 decision

Start with **A** on desktop and tablet, using the bottom panel as C's time-aligned lanes in a later ticket. On mobile, keep A's fixed simulator plus bottom sheet. B's picture-in-picture hides the board, which conflicts with the approved "fixed mobile simulator" direction. Decision needed from Dor: A, B, C or a named mix.
