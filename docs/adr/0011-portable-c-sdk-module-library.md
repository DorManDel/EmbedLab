# ADR-0011: Portable C SDK and Module Library

Status: **Proposed** (Stage 1, 2026-12-25). Direction approved by the owner (SDK, clean-room driver, optional LVGL). **Amendment (review gate 2026-12-25): manifests and the capability resolver are deferred until the first optional module or second board; see docs/architecture/ui-first-review.md §1 row 7.** Builds on ADR-0002, 0004, 0006 and 0008.

## Context

EmbedLab generates readable C (ADR-0008) for several boards (board registry). The coursework shows one vendor driver lineage (`oledC`, Microchip-licensed for Microchip products only). Its text path issues one SPI rectangle per lit glyph pixel. The primary target has 16 KiB of SRAM, so a framebuffer is impossible (ADR-0002). Capable targets (ESP32, RP2040) can afford LVGL. The owner approved a direction: small core, HAL/board adapters, optional modules, dependency/capability resolution, and no giant common header.

## Decision

1. The SDK is a set of **modules**. Each module is one `.h` + one or more `.c` files, written in C99 with no dynamic allocation. Each declares a manifest entry: `id`, `version`, `provides`, `requires` (modules), `needs` (board capabilities), `targets`, `ram_static_bytes` / `flash_bytes` (Estimated until compiled), `licence`, `origin`.
2. **Layers:**
   - `core` (types, fixed-point, assert, ring buffer);
   - `hal.*` interfaces (gpio, spi, adc, pwm, time) implemented per board in `board.<id>`;
   - `display.<controller>` (for example `display.ssd1351`);
   - feature modules: `gfx`, `gfx.font5x8`, `anim`, `ui`, `input`, `physics`, `game`, `time`, `connectivity`, `diagnostics`.
3. **Resolution:** the Studio's resolver takes the Project Document plus the Board Profile and selects the minimal closure of modules whose `needs` are satisfied. Missing capabilities are reported, not stubbed. The generated project includes **only** the selected files. Each module includes only the headers it requires; there is no `embedlab.h` umbrella.
4. **Backends:** `gfx` is a facade with backends: `gfx.backend.region` (default; streams regions, no framebuffer) and `gfx.backend.lvgl` (optional, capable targets only, LVGL referenced at a pinned tag).
5. **Provenance:** SDK code is original (clean-room from datasheets) or comes from a library with a compatible licence pinned by tag. Vendor or coursework code is never vendored. Every module records `origin` and `licence`.
6. **Evidence:** each module's size and timing figures carry ADR-0006 tiers (Estimated → Compiled → Measured → Hardware-verified). Host browser metrics are reported separately.

## Consequences

- PIC24 output stays small and readable; capable targets gain LVGL without forcing it on the PIC24.
- A host build (`board.host`) lets the same C run in tests and in the Studio's staged-C path (ADR-0010 S2/S3).
- Cost: we maintain our own SSD1351/SPI/font code and a manifest schema; the resolver needs tests.

## Alternatives rejected

- **Ship the Microchip `oledC` driver:** licence restricts use to Microchip products, and its per-pixel text cost is high.
- **LVGL everywhere:** its minimal RAM (≈ 32 kB) exceeds the PIC24's 16 KiB.
- **One umbrella header with `#ifdef` features:** hides dependencies and bloats builds.
