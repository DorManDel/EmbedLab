# The browser runs deterministic Behaviour Simulation; timing evidence comes from tools and hardware

Status: Accepted 2026-12-24 by Dor (Q1, Q4, Q9–Q20), with the amendment below. Record: docs/handoffs/DEH-28-owner-decisions-2026-12-24.md. Tracked in DEH-49.

The studio executes the Project Document tick by tick with injected Input Frames and fixed simulated time, and never claims PIC24 timing. Cycle and timing numbers come only from the Compiled tier (XC16 map), Simulated Cycles (MPLAB X Simulator via MDB) or Measured on the board. We choose this over a browser PIC24 emulator because no maintained open-source emulator covers this core (Renode and Wokwi do not), and because one Trace format can be checked against host C, the instruction simulator and the board.

## Amendment (2026-12-24)

The behavioural sandbox comes first; registers, peripherals and timing are modelled progressively. Instruction-level emulation or MPLAB X Simulator integration is investigated separately (ADR 0010) and must never imply cycle accuracy. One shared Trace format serves the simulator, host C and hardware.
