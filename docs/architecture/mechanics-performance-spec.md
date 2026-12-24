# Mechanics Library and Performance Inspector: demo spec (DEH-58)

Status: proposal for owner review. Nothing here is implemented. Glossary terms: **Mechanics Library**, **Performance Inspector**, **MCU Task Manager**, **Evidence Tier**.

## Rules for every Mechanics entry

1. An entry shows a mechanism that exists in code, or it is visibly marked `spec` or `planned`.
2. Each entry links to its ADR, its source module and its tests.
3. Every number carries its origin: **Computed** (arithmetic from documented sizes), **Estimated** (model), **Compiled**, **Measured** or **Hardware-verified**. Illustrative or synthetic data is labelled "illustrative" on the chart itself.
4. Entries replay recorded Traces from the runtime; they never run a second, separate simulation.

## First entries

| Entry | What it shows | Data source and tier | Depends on |
|---|---|---|---|
| Memory comparison | 16,384 B SRAM vs 18,432 B full RGB565 frame vs 4,608 B 4-bit palette frame vs 1,536 B 8-row block buffer | Computed from data-sheet sizes; links ADR 0002 | none (static) |
| Dirty redraw | Replays a LabC4 Trace; highlights the changed digit regions per tick; shows bus bytes per tick | Estimated (Draw Ops from `src/studio`, placeholder glyphs until DEH-48) | DEH-51 |
| Resource allocation | Static RAM split: program state, display buffer, stack reserve; buffers counted once; reserve shown apart from a measured high-water mark | Estimated now; Compiled after DEH-55 | DEH-51, DEH-55 |
| Optimization profiles | The same fixture under Memory vs Speed vs Readability profiles; which passes apply and what they cost | Estimated; links ADR 0009 | DEH-60 |

## Performance Inspector

- **Lanes:** RAM (static + stack reserve), Flash, Draw Ops per tick, SPI bytes per tick, tick work time, peripheral activity (GPIO edges, ADC conversions).
- **Controls:** Pause, Step, Reset, all driving the same runtime as the Workspace; a tier filter.
- **Labels:** each value shows a tier badge E, C, M or H. Tick work time stays **unavailable** in F0 (behaviour simulation). It is filled only from MDB (F2) or the board (F3), never from browser timing.
- **Host panel:** browser frame time and simulation speed, in a separate panel titled "Host (browser)". These values are never shown as MCU values.
- **MCU Task Manager:** a compact summary (current RAM, SPI bytes and tick estimate), always visible in layout A.
- **Calibration:** Dor's other MCUs are added later as Board Profiles. Each needs an exact model and a fixture before any comparison.

## Acceptance for a first demo (inside T5 or a follow-up)

The memory comparison renders from constants with its "Computed" label. The dirty-redraw replay of C4-08 shows exactly two digit regions changing. The Performance Inspector shows E badges only, and an empty "tick work time" lane that explains why.
