# Board Profiles are data, and exported C calls one Adapter per profile

Status: Accepted 2026-12-24 by Dor (Q3), with the amendment below. Record: docs/handoffs/DEH-28-owner-decisions-2026-12-24.md. Tracked in DEH-49.

Pins, active levels, memory sizes, display controller and Capabilities live in a versioned Board Profile; target-specific C lives only in its Adapter. For the first profile the Adapter contract is the MCC-generated `oledC_*` driver and GPIO/ADC helpers from Dor's lab project, not the v0.3 generic `EL_Rect`/`EL_Pixel` functions, so exported code builds against the BSP students already use. Course or vendor BSP sources are referenced, never committed to this public repository.

## Amendment (2026-12-24)

Exported code targets a **generic Board Adapter contract**; the MCC `oledC_*` driver is its first implementation, adopted only after T2 (DEH-48) verifies the signatures. Users compose high-level operations without driver code; writing an Adapter still requires engineering. Board Profiles and Adapters are extensible to Dor's other MCUs.
