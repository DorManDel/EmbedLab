# Stage 1 — Evidence matrix

Each claim used by EmbedLab is checked against the supplied sources. Tiers follow ADR-0006.
The columns are the sources: **PDF** (assignment), **Src** (coursework source), **Art** (build artifacts), **Photo** (owner's private photos), **Sch** (schematic/datasheet). ✔ = confirms, ✖ = contradicts, – = silent.

| # | Claim (as used before Stage 1) | PDF | Src | Art | Photo | Sch | Verdict / action |
|---|---|---|---|---|---|---|---|
| E1 | MCU PIC24FJ256GA705, 16 KiB SRAM | – | ✔ | ✔ | ✔ | – | **Confirmed** |
| E2 | Core runs at 16 MIPS | – | ✖ (FRC, no PLL) | – | – | ✔ max only | **Corrected:** coursework config = 4 MIPS; 16 MIPS is the device maximum |
| E3 | S1/S2 = RA11/RA12, LED1/LED2 = RA8/RA9 | ✔ | ✔ | – | ✔ (silkscreen) | ✔ | **Confirmed** (schematic DS50002589A); PR #5 profile updated |
| E4 | Buttons active-low, LEDs active-high | – | ✔ | – | – | ✔ | **Confirmed**: 10 kΩ pull-up, switch to GND; LEDs via 820 Ω to GND |
| E5 | POT on AN8 / RB12, 10-bit | ✔ (LabC3) | ✔ | – | – | open | Confirmed |
| E6 | S2 toggles **inverse/normal display mode** | ✔ | – (template says "background colour") | – | – | – | **PDF governs**: the inverse mode in PR #5 is correct |
| E7 | Counter is 16-bit with wrap | – | – (program missing) | – | – | – | **Unknown**: stays `assumed` |
| E8 | POT threshold 10, mean of 4 samples, 5-digit counter | – | – | – | – | – | Not in any supplied source; stays `reported` (V2 spec) |
| E9 | Glyph 5×7 | – | ✖ (5×8) | – | – | – | **Corrected** to 5×8, pitch 5·sx+1 (DEH-51) |
| E10 | SPI ≈ 8 MHz (old UI default) | – | ✖ (BRG 0 at Fpb 4 MHz) | – | – | family ref ✔ | **Corrected** to 2 MHz, *inferred*; the device-specific table citation and a logic-analyser measurement are still open |
| E11 | OLED 96×96, column offset +16 | – | ✔ | – | – | – | Confirmed |
| E12 | Text drawing costs one rectangle per lit glyph pixel | – | ✔ | – | – | – | Confirmed. This is the main optimisation target for the Mechanics demo |
| E13 | 628 B data used | – | – | ✔ (RGB build) | ✔ (screenshot of RGB code) | – | Confirmed **for the RGB editor**, not the counter |
| E14 | MPLAB X 6.05 / XC16 2.10 / DFP 1.8.217 / -O0 | – | ✔ (config) | – | ✔ | – | Confirmed (DFP 1.4.141 for LabC3) |
| E15 | OLED C click in mikroBUS **A** | – | ✔ (RC9/RC3/RA13/RC1, RB13–15) | – | ✔ | ✔ | **Confirmed**: every course pin equals socket A's net |
| E15b | Accel click in mikroBUS **B** (ADXL345, SPI/I²C by jumper) | – | – | – | ✔ (module position) | ✔ (socket nets) | Socket confirmed; chip and bus mode **inferred/open** |
| E15c | Target MCU ≠ programmer MCU | – | – | – | ✔ | ✔ | U1 PIC24FJ256GA705 is the target; U4 PIC24FJ256GB106 is the PKOB programmer |
| E16 | ESP32 = ESP-WROOM-32 DevKit V1 | – | – | – | ✔ (label) | – | Identification only; bridge chip ambiguous |
| E17 | Pico = original RP2040 | – | – | – | ✔ (box, silkscreen) | – | Identification only; chip marking not seen |
| E18 | Arduino Uno R3 owned | – | – | – | – | – | **No** (owner, 2026-12-25) |

Hardware performance figures remain **Estimated** until measured on the board (ADR-0006).
