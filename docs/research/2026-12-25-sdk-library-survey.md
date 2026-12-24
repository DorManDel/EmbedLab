# SDK library survey (2026-12-25)

Question: what existing C libraries should the EmbedLab SDK reuse, wrap or only learn from? The rule is **no blanket adoption**: each library is judged per target.
Versions are pinned from `git ls-remote` (latest stable tag plus HEAD) and licences were read from each repo's licence file in a shallow clone on 2026-12-25.

| Library | Pinned | Licence (file) | Language / build | Footprint signal | PIC24 (16 KiB) | ESP32 / RP2040 | Tests | Maintenance |
|---|---|---|---|---|---|---|---|---|
| LVGL | v9.6.1 (HEAD 2d4f6d4377) | MIT (`LICENCE.txt`) | C99, CMake/Kconfig | Docs: minimal config **≈ 32 kB RAM + 128 kB flash** plus display buffers; typical UI ≈ 100 kB RAM | **No**: RAM exceeds the device | **Candidate** backend for capable targets | Large CI suite | Very active (commit 2026-12-24) |
| Adafruit GFX | v1.2.3 (HEAD 2f0b8dfb1a) | BSD (`license.txt`) | **C++ / Arduino** | Small | No: C++ and the Arduino API | Arduino only | Examples, few unit tests | Active |
| U8g2 | 2.37.1 (HEAD 761f68c085) | BSD-2 (code); fonts under separate licences | C | Small | No: **monochrome only**; no SSD1351 driver in `csrc` | Mono displays only | Limited | Active |
| libfixmath | no tags (HEAD 27afec42fc) | MIT (`LICENSE`) | C, Q16.16 | Small | **Candidate** for physics/animation maths; must check 32-bit multiply cost on a 16-bit core | Yes | `tests/`, `fixtest/` | Low-cadence but alive (2026-12-22) |
| FreeRTOS-Kernel | V11.3.3 (HEAD c47de1b5fa) | MIT (`LICENSE.md`) | C | Kernel a few KB; each task stack costs RAM | Port exists (`portable/MPLAB/PIC24_dsPIC`); **optional**, not in the vertical slice | Native on both (ESP-IDF ships it) | Yes | Active |
| TinyUSB | 0.21.0 (HEAD 2d09fd9ba9) | MIT (`LICENSE`) | C | Moderate | N/A: PIC24FJ256**GA**705 is not a USB part (datasheet check pending) | RP2040 yes; ESP32 classic has no native USB | Yes (CI, unit tests) | Very active |
| littlefs | v2.11.3 (HEAD 6cb4e86540) | BSD-3 (`LICENSE.md`) | C | RAM ∝ block size | Possible on external flash only; not needed now | Yes | `tests/` + runners | Maintained (2026-03) |
| CMSIS-DSP | v1.18.0 (HEAD 6c27d38bd5) | Apache-2.0 (`LICENSE`) | C, Arm-optimised | Function-level | No: Arm Cortex-M only | RP2040 (M0+) yes; ESP32 (Xtensa) no | `Testing/` | Active |

## Conclusions

1. **PIC24 gets an in-house lightweight backend:** region renderer, 5×8 font blitter with run batching, and fixed-point helpers. None of the surveyed graphics libraries fits 16 KiB with an RGB565 SSD1351.
2. **LVGL is an optional `gfx.backend.lvgl` module** for ESP32/RP2040, behind the same `gfx` facade, enabled only by the capability resolver.
3. **libfixmath:** evaluate as `math.fixed`. Vendor only after a size/cycle check on XC16, compiled and later measured.
4. **FreeRTOS, TinyUSB, littlefs, CMSIS-DSP:** stay *referenced* (target-provided) and are not vendored. They are pulled in only where the platform SDK already ships them.
5. **Adafruit GFX and U8g2:** study only (API ergonomics, font formats). U8g2 font licences differ per font, so no fonts are taken without a per-font check.
6. **Microchip `oledC`/MCC code:** not redistributable outside Microchip products. The SDK writes its own SSD1351 + SPI layer from datasheets (Q-S5).
