# Research: target facts and reusable projects (DEH-28 first pass)

Date: 2026-12-24. Evidence tiers used here: **documented** (a primary or vendor source says so), **source-verified** (read in a repository), **unverified** (needs a primary document or a measurement). Nothing in this note has been measured on hardware.

## 1. Target facts

| Fact | Value | Tier | Source |
|---|---|---|---|
| MCU | PIC24FJ256GA705, 16-bit, up to 32 MHz / 16 MIPS (device maximum; coursework runs FRC 8 MHz without PLL = 4 MIPS, see docs/hardware/board-registry.md) | documented | PIC24FJ256GA705 family data sheet DS30010118 (front page) |
| SRAM | **16 KiB (16,384 bytes)** | documented | DS30010118 Table 1; Microchip parametrics |
| Flash | 256 KiB ECC (88,064 instruction words of 24 bits) | documented | DS30010118 Table 1 |
| ADC | 10/12-bit, 14 channels | documented | DS30010118 Table 1 |
| SPI | 3 modules, 8x16-bit FIFO, DMA (6 channels) | documented | DS30010118 features |
| Board | PIC24FJ256GA7 Curiosity (DM240016): 10k pot, two buttons, RGB LED + two LEDs, two mikroBUS sockets, on-board debugger | documented | DM240016 quick start guide |
| Display | MikroE OLED C click: 96x96 PSP27801 panel, **SSD1351** controller, 4-wire SPI | documented | MikroE product page; Zephyr shield doc |
| Display memory | SSD1351 has its own 128x128x18-bit GDDRAM; window writes via Set Column (15h), Set Row (75h), Write RAM (5Ch) | documented | SSD1351 datasheet rev 1.3 |
| Display bus | 4-wire SPI clock cycle >= 50 ns (<= 20 MHz) | documented (module datasheet) | DM-OLEDC13 module datasheet, table 7.1; confirm in SSD1351 rev 1.3 |
| Actual SPI clock in the lab project | unknown | unverified | needs the MCC/lab project |
| XC16 optimisation levels | Free: -O0, -O1, -O2. PRO: adds -O3, -Os, -mpa | documented | XC16 User's Guide, "Optimizations" |
| XC16 licensing | Microchip states that previously paid XC PRO compilers are now free; the page does not name XC16 explicitly | documented, scope unverified | microchip.com MPLAB XC compilers page |
| Cycle measurement without hardware | MPLAB X Simulator stopwatch (instruction cycles), scriptable through MDB | documented | MPLAB X Simulator Help 2.4; MDB User's Guide DS50002102 |

### Consequence that changes the design

A full 96x96 RGB565 frame is 18,432 bytes, **more than the whole 16,384-byte SRAM**. A full MCU framebuffer, let alone two, is impossible on this target. The SSD1351 already holds the frame in its own GDDRAM. Rendering must therefore write **regions** straight to the controller (window and pixel stream). Optional small line or block buffers are allowed. This matches the LabC4 per-digit redraw. It also invalidates any design that assumes a full framebuffer on this board profile.

Bus-only estimates (estimated tier, from the formula bytes x 8 / f_SCK, with command overhead excluded):

| Update | Bytes | 8 MHz | 16 MHz |
|---|---|---|---|
| Full screen 96x96 RGB565 | 18,432 | 18.4 ms | 9.2 ms |
| One scale-2 digit, 10x14 px (glyph size to be measured) | 280 + ~7 command | 0.29 ms | 0.15 ms |
| Five counter digits | ~1,435 | 1.4 ms | 0.7 ms |

## 2. Reuse candidates

Verdicts: **reuse** = candidate dependency (needs approval before it is added), **inspiration** = study the technique, copy no code, **reject** = does not fit this target or goal.

| Project | Pinned revision | Licence | Fits PIC24 + SSD1351? | Cost (documented) | Verdict |
|---|---|---|---|---|---|
| [LVGL](https://github.com/lvgl/lvgl) | v9.6.1 (`a57f5f6`) | MIT | Formally yes: 16-bit MCUs are allowed | > 64 kB flash, about 2 kB static, > 2 kB stack, > 2 kB heap, draw buffer >= one row (requirements page) | **Inspiration** for invalidation areas and draw-buffer modes. Rejected as generated-firmware runtime for v1: the documented minimums already total about 6 KB of the 16 KiB SRAM, the recommended values (4 kB static, 8 kB stack, 8 kB heap) exceed it, and it would hide the readable lab-style C. Revisit for larger boards. |
| [TouchGFX partial framebuffer](https://support.touchgfx.com/docs/development/scenarios/lowering-memory-usage-with-partial-framebuffer) | doc as of 2026-12-24 | ST tool, STM32-only | No (STM32 toolchain) | A few small blocks instead of a full frame; needs a display with its own GRAM; tears on long renders | **Inspiration**: block-buffer strategy applies because SSD1351 has GRAM. |
| [Adafruit GFX](https://github.com/adafruit/Adafruit-GFX-Library) | 2.0.1 (`2f0b8df`) | BSD | Arduino C++ class hierarchy | Unmeasured on XC16 | **Inspiration**: primitive algorithms and the `GFXfont` format plus `fontconvert` tool for asset tooling. No dependency. |
| [U8g2](https://github.com/olikraus/u8g2) | 2.37.1 (`414efcd`) | BSD-2 | No: monochrome only | Page-buffer mode | **Reject** for colour. Inspiration for page-buffer "picture loop". |
| [Ucglib](https://github.com/olikraus/ucglib) | v1.00 (`4553cd3`); last commit 2020-01-22 | BSD-2 | Supports SSD1351 colour, bufferless | Unmeasured | **Inspiration**: bufferless SSD1351 path. Unmaintained, so no dependency. |
| [Renode](https://github.com/renode/renode) | v1.17.1 (`e91f823`) | MIT | No PIC24 CPU (Arm, RISC-V, SPARC, POWER, Xtensa, x86, MSP430) | n/a | **Reject** for this board; candidate for future Arm/RISC-V board profiles (M10). |
| [Wokwi](https://docs.wokwi.com/getting-started/supported-hardware) | SaaS, docs as of 2026-12-24 | Proprietary service | No PIC (documented architectures: ARM, AVR, RISC-V, Xtensa) | n/a | **Inspiration**: `diagram.json` part wiring and the Custom Chips API as a model for virtual peripherals. |
| [Blockly](https://github.com/RaspberryPiFoundation/blockly) | blockly-v13.5.1 | Apache-2.0 | Host UI only | Browser bundle; touch support | **Reuse candidate** for the Blocks view. Its serialisation must not become the canonical model (ADR 0001). |
| [Godot](https://github.com/godotengine/godot) | 4.8-stable | MIT | Host UI concept only | n/a | **Inspiration** for scene tree, nodes and components, and the Game Maker vocabulary. |
| MPLAB X Simulator + MDB | ships with MPLAB X; version to pin | Microchip | Yes, PIC24 instruction cycles | Free with MPLAB X | **Reuse as a tool** for the "simulated cycles" evidence tier. No browser integration. |
| MCC OLED C click driver (`oledC_*`) | from Dor's lab project | Microchip MCC licence | Yes | Real BSP | **Reuse as the adapter contract** for generated C; it is not redistributed in this public repo. |

## 3. Open facts to obtain (not decisions)

1. The working LabC4 `main.c` and MCC project: SPI clock, `oledC_*` signatures, font tables and glyph metrics.
2. Which mikroBUS slot carries the OLED C click, and its PPS mapping.
3. The XC16 version and licence actually used (the historical note says 2.10 and DFP 1.8.217).
4. Whether MPLAB X Simulator supports SPI and ADC peripherals for this device, or only the core (see Simulator Help 6.5, "PIC24 specific limitations").
