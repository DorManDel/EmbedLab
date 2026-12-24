# Board registry

Status: proposal (Stage 1). Every row carries an evidence tag:
`source` (read from coursework configuration), `doc` (vendor document), `photo` (owner's private photo), `reported` (owner/spec statement), `derived` (calculated from other facts), `open` (unknown).
**No board is "supported" until a hardware-verified test exists (ADR-0006).**

## Target order

1. **PIC24FJ256GA705 + Curiosity DM240016 + MikroE OLED C click (SSD1351)**: primary.
2. ESP32 DevKit V1 (ESP-WROOM-32): candidate.
3. Raspberry Pi Pico (RP2040): candidate.
4. ~~Arduino Uno R3~~: owner does not own one (2026-12-25); kept as a schema example only.

## 1. `pic24fj256ga705-curiosity`

Evidence classes (owner decision 2026-12-25): **observed** (owner photos), **documented** (vendor schematic/datasheet: DS50002589A rev 1.0 schematic, DS30010118 datasheet, Quick Start Guide), **inferred** (derived by calculation or by reading course source), **compiled** (XC16 build artifacts), **hardware-tested** (measured on the board; none yet).
Photos are private and are not committed. The board's serial number is deliberately not recorded.

| Field | Value | Class |
|---|---|---|
| Board | DM240016 PIC24FJ256GA7 Curiosity, assembly 02-10673-R1, PCB rev 1.0 | observed + documented |
| **Target MCU** | U1 = PIC24FJ256GA705-I/PT (TQFP-48) | documented (schematic p.1) + observed |
| Programmer MCU (**not the target**) | U4 = PIC24FJ256GB106 "PICkit On-Board" (PKOB) with 12 MHz crystal, 25LC256 EEPROM | documented (schematic p.2) |
| SRAM / program | 16 384 B / 263 424 B (XC16 report) | compiled |
| Max core | 32 MHz / 16 MIPS | documented (DS30010118) |
| Clock in coursework | FRC 8 MHz, no PLL, so Fcy 4 MHz | inferred (source `FNOSC=FRC`, `CLKDIV=0x3000`) |
| Oscillators on board | X1 8 MHz DSC6011 is **DNP**; X2 32.768 kHz SOSC on RA4/RB4 | documented: this explains why the course uses FRC |
| S1 / S2 | RA11 / RA12; 10 kΩ pull-up to 3V3, 470 Ω series, switch to GND, so **active-low** | documented + inferred (source agrees) |
| LED1 / LED2 | RA8 / RA9 through 820 Ω to GND, so **active-high** | documented + observed (silkscreen) |
| Potentiometer | R10 10 kΩ via 330 Ω to RB12 = AN8 | documented + observed (silkscreen "RB12 AN8") |
| RGB LED (LED3) | RA0 red, RA1 green, RC7 blue; common anode at 5 V; green/blue switched by MMBT3904 NPN transistors | documented; red channel drive and polarity need a close reading (**open**) |
| MCLR | S3 | documented |
| Regulator | MIC5528 3.3 V from USB 5 V | documented (QSG + schematic) |
| **mikroBUS A** (J3) | AN RC1, RST RA13, CS RC9, SCK RB15, MISO RB13, MOSI RB14, PWM RC3, INT RC8, RX RB1, TX RB0, SCL RB3, SDA RB2 | documented (schematic) + observed (rear silkscreen) |
| **mikroBUS B** (J10) | AN RC0, RST RA14, CS RA10, SCK RC6, MISO RB9, MOSI RC2, PWM RC4 (1 kΩ), INT RC5 (1 kΩ), RX RB8, TX RB7, SCL RB6, SDA RB5 | documented + observed |
| I²C pull-ups on board | R12/R13/R16/R17 **DNP** (the click provides them) | documented |
| **OLED C click** | in **socket A** (photo: the module next to the programmer area). Click pins: R/W = AN = RC1, RST = RA13, CS = RC9, SCK/SDI/SDO = RB15/RB14/RB13, D/C = PWM = **RC3**, EN = INT = RC8 | observed + documented; **matches the course source exactly** (nCS RC9, D/C RC3, RST RA13, R/W RC1, SPI1 PPS RB13/14/15) |
| SPI1 | PPS: SDO1 to RP14/RB14, SCK1 to RP15/RB15, SDI1 from RP13/RB13; `SPI1CON1L = 0x0120`, `SPI1BRGL = 0` | inferred (source) |
| SPI clock | FSCK = FPB / (2·(BRG+1)) = 4 MHz / 2 = **2 MHz** | inferred. The formula matches Microchip's SPI family reference; the PIC24FJ256GA705-specific table is still to be cited. Confirm with a logic analyser (hardware-tested) |
| **Accel click** | in **socket B**. MikroE Accel click is an ADXL345 board with SPI/I²C selected by jumpers J1–J3 (SEL COMM) and I²C address by J4. I²C uses SDA RB5 / SCL RB6; SPI uses CS RA10 / SCK RC6 / MISO RB9 / MOSI RC2; INT RC5 | observed (module in B) + documented (schematic); accelerometer part and jumper setting are **inferred / open** (chip marking unreadable in the photos) |
| Display | SSD1351, RGB565, 96×96 visible, column offset +16 | inferred (source) |
| Display commands | 0x15 column, 0x75 row, 0x5C write RAM, 0xA6 normal, 0xA7 inverse | inferred (source); SSD1351 datasheet citation for the SDK |
| Font (course driver) | 5×8 glyphs, pitch 5·sx+1 | inferred (source) |
| Draw cost (course driver) | one SPI window per lit glyph pixel | inferred (source) |
| Rendering policy | regions, no MCU framebuffer (ADR-0002) | design decision |
| Full-frame lower bound | 18 432 B at 2 MHz is at least 73.7 ms of SPI time (≤ 13.6 fps) before overhead | inferred estimate, **not measured** |
| Out-of-box demo | factory firmware is an RGB colour-mixing demo (POT sets intensity, buttons select channel) | documented (QSG): same idea as the RGB Editor reference project |

## 2. `esp32-devkit-v1` (candidate)

| Field | Value | Tag |
|---|---|---|
| Identification | Package label: "ESP32 ESP32S DEVKIT V1 … Micro USB Dual Core CP2102 CH340 ESP-WROOM-32 …", variant field "CH9102X" | photo |
| Module | ESP-WROOM-32 (ESP32, Xtensa LX6 dual core) | photo + doc to confirm |
| USB bridge | listing names CP2102/CH340; variant says CH9102X → **deferred** by the owner (2026-12-25) | open |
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

## 4. `arduino-uno-r3` (not owned)

The owner does not own an Uno (2026-12-25). Not a target; no work planned.

## Profile schema (proposal)

`id, mcu{part, core, sram_bytes, flash_bytes}, clocks{source, fosc_hz, fcy_hz}, pins{name: {port, polarity, evidence}}, peripherals{spi, adc, pwm}, display{controller, w, h, offset_x, pixel_format}, toolchain{ide, compiler, pack, opt}, rendering{policy, max_region_bytes}, evidence[]`. Each value carries an evidence tag; the existing JS profile (`src/studio/boards/pic24fj256ga705-curiosity.mjs`, PR #5) is migrated to this shape in Stage 3/4.
