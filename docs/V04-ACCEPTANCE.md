# V0.4 acceptance and release gate

Development only. Never merge or publish without owner approval.

## Provenance
PCM and MobiLab were inspected. The exact approved WebForge registry and versioned shell were not identified. Do not substitute a new shell. Preserve index.html and the legacy labs until the canonical integration is verified. Do not copy private PCM files into this public repository.

## Scope
- History: independent undo/redo, named snapshots, transaction grouping, editor integration.
- Creative: image/GIF import, layers, onion skin, tweening, VFX, library.
- Function inspector: parameters, affected pixels, explanation and cost.
- Code: supported C subset with round-trip pixel tests; reject unsupported code.
- Board: OLED, LED, ADC/POT, buttons, PWM; verified BSP adapter required.
- Game maker: reusable objects, rules, collision and Clawdagotchi template.
- Project management: schema validation, JSON, autosave, restore.
- Tests: unit, browser, generated C host tests, XC16 build and physical board checks.
- Development: separate preview; no production deployment.

## Current checkpoint
Pure history, RGB565, delta, tween and transfer estimate primitives plus Node tests. These are not wired to the existing editors yet. CI and browser results must be checked before approval. Hardware timings are estimates.
