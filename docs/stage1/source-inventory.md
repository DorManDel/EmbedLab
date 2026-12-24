# Stage 1 — Source inventory (handoff 2026-12-24)

Status: evidence record. Scope: six MPLAB X archives supplied privately by the owner.
**No coursework source, build output, photo or personal data is committed.** This file holds only names, hashes, sizes and facts derived by reading.

## Provenance and handling

| Item | Value |
|---|---|
| Package | `EmbeddedLab_Claude_Handoff_2026-12-24.zip` (private) |
| Integrity | All 16 entries match the SHA-256 values in the package's `MANIFEST.md` |
| Extraction | `node-unrar-js@2` (WASM) with a path guard that rejects absolute and `..` paths; each archive in its own scratch folder; originals untouched |
| Licence of shared drivers | Microchip header: "(c) 2016 Microchip Technology Inc. … You may use this software and any derivatives exclusively with Microchip products." → **vendor code; may not be vendored into the public repo** without a separate decision |
| Personal data | `RGB_LED_Editor.X/main.c` carries a submitter header with names and student ID numbers → excluded from every artifact |

## Archives

`src` = `.c/.h` files outside build folders; `artifacts` = `build/`, `dist/`, `nbproject/private`.

| Archive | MPLAB project name | src | artifacts | PDF | DFP | What `main.c` actually is (sha256[:12]) |
|---|---|---|---|---|---|---|
| CuriosityOledBase.X | CuriosityOledBase | 22 | 53 | – | 1.8.217 | MCC-generated base (`79a6d0ecc7d3`) |
| LabC2 - debug | LabC2dbg | 22 | 49 | – | 1.8.217 | S1→LED1 / S2→LED2 follow, "Lab C4" text, ADC TODO (`a9e2971919d7`) |
| LabC3.X | LabC1 | 2 | 6 | LabC3.pdf | 1.4.141 | Microchip template with TODOs (`9ce2340e50b6`) |
| LabC4 | CuriosityOledBase | 22 | 25 | LabC4.pdf | 1.8.217 | **RGB LED Editor without the submitter header** (`9c3403863b6e`, 446 lines). Not a counter. |
| LabC4Backup | LabC1 | 2 | 6 | LabC4.pdf ×2 | 1.8.217 | Instructor template "LabC4.c", TODOs only (`2ba42608c54b`) |
| RGB_LED_Editor.X | CuriosityOledBase | 22 | 25 | – | 1.8.217 | RGB LED Editor, commented, plus `POT_CHANGE_THRESHOLD 5u` (`f27460e4d589`, 515 lines) |

All six use XC16 v2.10, PIC24FJ256GA705 and optimisation level 0 (`nbproject/configurations.xml`).

**Finding S1-1:** the completed LabC4 counter program is **not in the package**. Three archives share the project name `CuriosityOledBase` because they are copies of the base project. The counter fixture in PR #5 therefore stays `reported`; it is not replaced by the RGB editor.

## Shared driver analysis (by hash)

| File | Shared by (identical) | Variant |
|---|---|---|
| `System/{clock,delay,system,traps}.{c,h}` | Base, LabC2, LabC4, RGB | LabC3 + LabC4Backup carry a different single `system.c` (`e1943db20aaa`) |
| `oledC_colors.h`, `oledC_shapes.{c,h}`, `oledC_shapeHandler.{c,h}`, `pin_manager.{c,h}`, `spi1_driver.c`, `oledC_example.h` | Base, LabC2, LabC4, RGB | – |
| `oledC.c` | Base, LabC4, RGB (`1ee64f696e19`) | LabC2 (`372df36769d2`) |
| `oledC.h` | Base, LabC4, RGB (`37e1577aa1f4`) | LabC2 (`5c1f3432d82b`) |
| `spi1_driver.h` | Base, LabC4, RGB (`df3eaed65613`) | LabC2 (`81e58db36cfe`) |
| `oledC_example.c` | Base, LabC4, RGB (`0ac63374ce9d`) | LabC2 (`e23a353a4b32`) |

Semantic diff, LabC2 → shared version:

- **Added in the shared version:** `oledC_clearScreen`, `oledC_setBackground(uint16_t)`, `oledC_getBackground`. This is exactly the API listed in the LabC4 assignment PDF.
- **Removed / commented out:** the public `setDisplayOrientation`, `start/stopReadingDisplay`, `start/stopWritingDisplay` and the private `stopStreaming`.
- **Other changes:** `#include <xc.h>` added; `pin_manager.h` include commented out.
- `spi1_driver.h`: `#define INLINE inline` became `#define INLINE` (empty). This is consistent with building at -O0; the reason is not documented.
- **Conclusion:** one driver lineage with two versions. The shared version is the course-adapted one and is the reference for the SDK display adapter contract. The SDK will be re-implemented clean-room against the datasheet, not copied.

## Toolchain and memory facts

| Project | Data used / 16 384 B | Program used | Source |
|---|---|---|---|
| RGB_LED_Editor | 628 (free 15 756) | 16 155 | `memoryfile.xml` |
| LabC4 | 596 | 14 310 | `memoryfile.xml` |
| CuriosityOledBase | 558 | 8 388 | `memoryfile.xml` |
| LabC2 | 556 | 8 727 | `.map` |
| LabC3 / LabC4Backup | 0 | 411 | `.map` (template build) |

The owner's MPLAB X v6.05 screenshot shows "Data Used: 628 / Free 15 756". It also shows XC16 v2.10, DFP 1.8.217 and optimisation gcc 0, and its editor displays lines 497–512 of the RGB editor `main.c` (lines checked against `RGB_LED_Editor.X/main.c`). **Therefore the 628 B figure belongs to the RGB editor build, not to a counter build.** Stack usage is not established. The source↔artifact match is not rebuilt here because XC16 is unavailable; evidence tier: *Compiled (reported by artifact)*.
