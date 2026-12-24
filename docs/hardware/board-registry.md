# Board registry

Status: proposal (Stage 1). Every row carries an evidence tag:
`source` (read from coursework configuration), `doc` (vendor document), `photo` (owner's private photo), `reported` (owner/spec statement), `derived` (calculated from other facts), `open` (unknown).
**No board is "supported" until a hardware-verified test exists (ADR-0006).**

## Target order

1. **PIC24FJ256GA705 + Curiosity DM240016 + MikroE OLED C click (SSD1351)**: primary.
2. ESP32 DevKit V1 (ESP-WROOM-32): candidate.
3. Raspberry Pi Pico (RP2040): candidate.
4. Arduino Uno R3 (ATmega328P): proposed; ownership unconfirmed.

## 1. `pic24fj256ga705-curiosity`

| Field | Value | Tag |
|---|---|---|
| MCU | PIC24FJ256GA705, 16-bit; 16 384 B SRAM; program space reported by XC16 as 263 424 B | source (`memoryfile.xml`) |
| Max core | 32 MHz / 16 MIPS | doc (DS30010118 front page) |
| **Coursework clock** | FRC 8 MHz, PLL off (`FNOSC = FRC`, `CLKDIV = 0x3000` → RCDIV 1:1, DOZE disabled) → Fosc 8 MHz, **Fcy 4 MHz (4 MIPS)** | source + derived |
| Toolchain | MPLAB X 6.05 (screenshot), XC16 2.10, DFP PIC24F-GA-GB 1.8.217, -O0 | source + photo |
| S1 / S2 | RA11 / RA12, read via PORTA | doc (LabC4.pdf) + source |
| LED1 / LED2 | RA8 / RA9, written via LATA | doc (LabC4.pdf) + source |
| Button polarity | **active-low**: coursework reads "pressed" as `(PORTA & mask) == 0`; internal pull-ups off (`IOCPUA = 0`), so an external pull-up is implied. Confirm on the schematic | source; schematic open |
| LED polarity | active-high (LATA bit set = on, per LabC4.pdf and code) | doc + source |
| Potentiometer | RB12 / AN8; ADC 10-bit (`MODE12 = 0`); CH0SA = 8 | doc (LabC3.pdf) + source |
| ADC timing | LabC3.pdf: ADCS 0xFF, SAMC 0x10. RGB code: ADCS 7 | source (two configurations) |
| SPI1 (PPS) | SDO1 → RP14/RB14, SCK1OUT → RP15/RB15, SDI1 ← RP13/RB13 | source |
| SPI mode | `SPI1CON1L = 0x0120` (master, CKE = 1), `SPI1BRGL = 0` | source |
| SPI clock | ≈ 2 MHz, assuming Baud = Fpb / (2·(BRG+1)) with Fpb = Fcy = 4 MHz | derived; **formula pending datasheet check** |
| OLED control | nCS RC9, D/C RC3, RST RA13, R/W RC1 | source |
| mikroBUS slot | open: not derivable from code; needs the DM240016 schematic | open |
| RGB LED (coursework) | RA0/RP26 → OC1 (R), RA1/RP27 → OC2 (G), RC7/RP23 → OC3 (B); edge PWM, period 1023 | source |
| Display | SSD1351, RGB565, 96×96 visible; column offset +16 (`setColumnAddressBounds` clamps to 95 and adds 16) | source |
| Display commands | 0x15 column, 0x75 row, 0x5C write RAM, 0xA6 normal, 0xA7 inverse | source |
| Font | 5×8 glyphs, pitch 5·sx+1, rows drawn at y+1 … y+8 | source (`oledC_shapes`) |
| Draw cost | `DrawRectangle` = column (cmd + 2 B) + row (cmd + 2 B) + write RAM + 2 B/pixel. `DrawCharacter` issues one rectangle **per lit glyph pixel** | source |
| Rendering policy | region rendering, no MCU framebuffer (ADR-0002); a full frame (18 432 B) exceeds SRAM | derived |
| Full-frame bound | 18 432 B at ≈ 2 MHz ≥ 73.7 ms of pure SPI time (≤ 13.6 fps), before any driver overhead | **Estimated**, not measured |

## 2. `esp32-devkit-v1` (candidate)

| Field | Value | Tag |
|---|---|---|
| Identification | Package label: "ESP32 ESP32S DEVKIT V1 … Micro USB Dual Core CP2102 CH340 ESP-WROOM-32 …", variant field "CH9102X" | photo |
| Module | ESP-WROOM-32 (ESP32, Xtensa LX6 dual core) | photo + doc to confirm |
| USB bridge | listing names CP2102/CH340; variant says CH9102X → **open** until the board itself is inspected | open |
| Pins / revision | open | open |
| Toolchain | ESP-IDF (CMake) or Arduino-ESP32 | doc to confirm |
| Rendering policy | can hold a full 96×96 RGB565 frame; LVGL is a candidate | derived |

## 3. `rpi-pico-rp2040` (candidate)

| Field | Value | Tag |
|---|---|---|
| Identification | Retail box "Raspberry Pi Pico" (Seeed); board silkscreen shows 3V3_EN, ADC_VREF, GP26_A0, GP28_A2, RUN, GP22 | photo |
| MCU | RP2040 (dual Cortex-M0+), assumed from "Pico" (not "Pico 2"/"Pico W" on the box) | photo; confirm on the chip marking |
| Toolchain | pico-sdk (CMake, arm-none-eabi-gcc) | doc to confirm |
| Rendering policy | full frame fits; LVGL candidate; PIO/DMA SPI possible | derived |

## 4. `arduino-uno-r3` (proposed)

ATmega328P, 2 KiB SRAM: tighter than the PIC24, so region rendering is mandatory. Ownership unconfirmed; no photo. Registry entry only.

## Profile schema (proposal)

`id, mcu{part, core, sram_bytes, flash_bytes}, clocks{source, fosc_hz, fcy_hz}, pins{name: {port, polarity, evidence}}, peripherals{spi, adc, pwm}, display{controller, w, h, offset_x, pixel_format}, toolchain{ide, compiler, pack, opt}, rendering{policy, max_region_bytes}, evidence[]`. Each value carries an evidence tag; the existing JS profile (`src/studio/boards/pic24fj256ga705-curiosity.mjs`, PR #5) is migrated to this shape in Stage 3/4.
