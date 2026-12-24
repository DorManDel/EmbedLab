# Board Profiles are data, and exported C calls one Adapter per profile

Status: Proposed (DEH-28).

Pins, active levels, memory sizes, display controller and Capabilities live in a versioned Board Profile; target-specific C lives only in its Adapter. For the first profile the Adapter contract is the MCC-generated `oledC_*` driver and GPIO/ADC helpers from Dor's lab project, not the v0.3 generic `EL_Rect`/`EL_Pixel` functions, so exported code builds against the BSP students already use. Course or vendor BSP sources are referenced, never committed to this public repository.
