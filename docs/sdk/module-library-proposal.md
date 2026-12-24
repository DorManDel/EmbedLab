# SDK & Module Library — proposal (Stage 1)

Decision record: [ADR-0011](../adr/0011-portable-c-sdk-module-library.md) (Proposed). Research: [library survey](../research/2026-12-25-sdk-library-survey.md). Hardware facts: [board registry](../hardware/board-registry.md).

## Proposed tree (nothing implemented yet)

```text
sdk/
  manifest.schema.json        # JSON Schema for module entries
  modules.json                # registry of all modules (see example)
  core/       el_types.h el_fixed.h/.c el_ring.h/.c el_assert.h
  hal/        el_gpio.h el_spi.h el_adc.h el_pwm.h el_time.h      # interfaces only
  boards/
    pic24fj256ga705-curiosity/  board.h board_gpio.c board_spi.c board_adc.c board_time.c
    host/                       board_host.c   # tests + Studio staged-C
  display/ssd1351/  el_ssd1351.h el_ssd1351.c  # clean-room from the datasheet
  gfx/        el_gfx.h el_gfx_region.c         # region backend (default)
  gfx/font5x8/ el_font5x8.h el_font5x8.c       # original glyph data, run-batched blit
  anim/ ui/ input/ physics/ game/ time/ connectivity/ diagnostics/   # later, one at a time
  third_party/README.md       # pinned references (LVGL v9.6.1 …), never copied blindly
tests/sdk/                    # host-built C tests (gcc) + node fixtures
```

Prefix `el_`; every public header is self-contained and lists its `requires` in a comment block that the resolver cross-checks.

## Manifest entry (example)

See [`module-manifest.example.json`](module-manifest.example.json).

## Capability resolution

1. Collect the **intents** the Project Document uses (for example `text`, `rect`, `adc.read`, `button.edge`).
2. Map each intent to its providing modules, then take the transitive closure over `requires`.
3. Check each module's `needs` against the Board Profile capabilities (`spi.master`, `adc.10bit`, `ram ≥ n`). Any failure is a **visible loss report** (ADR-0005 style), never a silent stub.
4. Emit the file list, the include graph and the summed **Estimated** RAM/flash, which the Export Gate checks against the profile budget.

## Minimal vertical slice (proposed for Stage 4, after Stage 3 approval)

Target: the LabC4 behaviour (counter + POT + inverse toggle) on the PIC24, generated from the Studio.

| Module | Why it is in the slice |
|---|---|
| `core` | types, fixed-point |
| `hal.gpio`, `hal.spi`, `hal.adc`, `hal.time` + `board.pic24fj256ga705-curiosity` | buttons, LEDs, POT, delay |
| `display.ssd1351` | address window + stream + inverse command (0xA6/0xA7) |
| `gfx` (region backend) + `gfx.font5x8` | dirty-region text redraw |
| `board.host` | the same slice runs under gcc in CI and is compared with the JS tracer (PR #5) trace |

**Acceptance:**

- host C tests reproduce the C4 trace fixtures;
- the generated MPLAB project compiles with XC16 2.10 on the owner's machine (*Compiled*);
- the owner measures on the board (*Measured*);
- no vendor or coursework files are in the output.

**Optimisation hook (Mechanics/Optimization Lab):**

- `gfx.font5x8` emits one address window per glyph row-run instead of per pixel.
- The saving is **calculated** from the byte model first, then measured.

## Later expansion order

`input` (debounce/edges) → `anim` (frame/region planner from the PR #4 encoder) → `ui` (widgets bound to ADC) → `gfx.backend.lvgl` (ESP32/RP2040) → `physics`/`game` (libfixmath evaluation) → `connectivity`/`diagnostics`.
