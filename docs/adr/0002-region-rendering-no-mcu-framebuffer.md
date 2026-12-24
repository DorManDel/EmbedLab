# The PIC24 profile renders by Display Regions straight to the SSD1351, with no MCU framebuffer

Status: Accepted 2026-12-24 by Dor (Q1), with the amendment below. Record: docs/handoffs/DEH-28-owner-decisions-2026-12-24.md. Tracked in DEH-49.

A 96x96 RGB565 frame is 18,432 bytes while the PIC24FJ256GA705 has 16,384 bytes of SRAM, and the SSD1351 controller keeps the frame in its own GDDRAM with window writes. Exported code therefore sends only changed **Display Regions** (window + pixel stream), with an optional block buffer whose size comes from the **Target Budget**. The browser keeps a 96x96 shadow image only to show the result and to check Draw Ops; that shadow is a host artefact and must never be counted against, or exported to, the target.

## Consequences

- Effects that need to read back the frame (blend, full-screen invert in software) are not offered on this profile unless the controller provides them (for example SSD1351 display-mode inverse).
- Larger boards may declare a framebuffer **Capability**; the same Draw Ops then target RAM instead.

## Amendment (2026-12-24)

The rendering strategy is a Board Profile property, not a global rule: capable targets may declare a full framebuffer and use the same Draw Ops. For the PIC24 profile, dirty pixels, merged rectangles and full redraw must be compared, including window command overhead and correctness, before a default is chosen (DEH-60 fixtures, Optimization Lab).
