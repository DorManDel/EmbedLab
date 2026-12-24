# DEH-28: owner decisions, 2026-12-25

Recorded from the owner's brief "Owner Decisions, Architecture Review & UI-First Prototype".

## Approved

1. Adaptive Studio combining layouts A+B+C.
2. Legacy `file://` support only for the existing site (`index.html`); the Studio needs local HTTP.
3. Optional Pinbit educational assistant.
4. Integrated Mechanics Library, Performance Inspector and Optimization Lab.
5. EmbeddedLab SDK and reusable Module Library.
6. **Independent display driver from official datasheets**; restricted Microchip driver code is never copied or redistributed.
7. **MIT** for original code, **CC BY 4.0** for original assets and docs, subject to ownership and third-party licence verification. LICENSE files will be added in a separate PR after that check.
8. CI-first integration.
9. PIC24 first; ESP32 and RP2040 later.
10. No Arduino Uno owned. ESP32 USB-bridge identification deferred.
11. **UI-first priority:** a usable visual interface designer before advanced visual programming. Blockly, arbitrary C execution, complex state machines and full scheduling simulation are deferred until the UI workflow is demonstrated.

## New evidence

- Private photos of the board (both sides) with the clicks fitted.
- Quick Start Guide.
- Schematic DS50002589A rev 1.0 (2 pages).

These are summarised in `docs/hardware/board-registry.md`; the photos themselves are not committed, and the serial number is not recorded.

## Still open

- The completed LabC4 counter source is missing. The owner will look on the course Moodle (Embedded Systems). The RGB Editor source must not substitute for it.
