# Simulation fidelity is tiered, and user-authored C runs only isolated, bounded and staged

Status: Accepted direction 2026-12-24 by Dor (Q9–Q20, Performance Inspector requirement); stages beyond S1 need a spike result (DEH-59). Tracked in DEH-49.

Fidelity tiers, each labelled in the UI: **F0 behaviour** (Project Document semantics, today), **F1 peripheral model** (registers, ADC/SPI/PWM timing modelled from data sheets, still Estimated), **F2 instruction simulation** (MPLAB X Simulator via MDB, outside the browser, Simulated Cycles), **F3 hardware** (Measured / Hardware-verified). No tier claims cycle accuracy it does not have.

User-authored C stages: **S1** Supported-C-Subset interpreter in the browser (no host access, step and memory limits); **S2** C compiled to WebAssembly and run in a dedicated Worker with fuel/time limits, a fixed linear memory and only an imported Board Adapter (no DOM, network or storage); **S3** XC16 build for F2/F3. A static site rules out server-side execution of untrusted code.
