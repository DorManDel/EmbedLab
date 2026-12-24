# The browser runs deterministic Behaviour Simulation; timing evidence comes from tools and hardware

Status: Proposed (DEH-28).

The studio executes the Project Document tick by tick with injected Input Frames and fixed simulated time, and never claims PIC24 timing. Cycle and timing numbers come only from the Compiled tier (XC16 map), Simulated Cycles (MPLAB X Simulator via MDB) or Measured on the board. We choose this over a browser PIC24 emulator because no maintained open-source emulator covers this core (Renode and Wokwi do not), and because one Trace format can be checked against host C, the instruction simulator and the board.
