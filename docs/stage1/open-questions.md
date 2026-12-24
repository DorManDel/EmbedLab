# Stage 1 — Open questions (new only; approved decisions are not repeated)

| # | Question | Why it matters | Blocks |
|---|---|---|---|
| Q-S1 | Can you supply the **completed LabC4 counter `main.c`** (or its build `.map`/`memoryfile.xml`)? None of the six archives contains it. `LabC4/main.c` is the RGB editor. | Counter type, wrap and the threshold/averaging values in the C4 fixtures (DEH-51) can only be confirmed from it | DEH-51 "Done" |
| ~~Q-S2~~ answered 2026-12-25: OLED C in socket A, Accel in B (schematic + photos) | Which **mikroBUS slot** holds the OLED C click on your DM240016, and can you share the board schematic (or a photo of the board with the click fitted)? | Pin map evidence for the board profile; confirms nCS/DC/RST routing | Board profile "source+sch" tier |
| Q-S3 (deferred by owner) | Is the ESP32's USB bridge **CH9102X** (variant on the label) or CP2102/CH340? A close photo of the chip near the USB socket is enough. | Driver instructions and the board profile | ESP32 profile only |
| ~~Q-S4~~ answered: no Uno | Do you own an **Arduino Uno R3**? | Keep it as "proposed" or drop it from the registry | Nothing in Stage 3 |
| ~~Q-S5~~ approved: clean-room driver | Approve a **clean-room** SDK display/SPI layer (written from the SSD1351 and PIC24 datasheets) instead of shipping the Microchip `oledC` driver, whose licence limits use to Microchip products? | Licence constraints for a public portable SDK | SDK implementation (Stage 4) |
| Q-S6 | Should generated MPLAB export reference the user's **own** MCC/driver copy rather than bundling the vendor files? | Export Gate design | MPLAB export ticket |
