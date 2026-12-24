# Asset provenance

Every image bundled in EmbedLab must be listed here with its author, method and licence before publication (DEH-57).

| Asset | Files | Author and date | Method | Licence |
|---|---|---|---|---|
| Pinbit mascot: idle, blink, happy (96x96) | `assets/mascot/pinbit-*.png`, embedded as `ASSETS` in `index.html` | Generated for EmbedLab on 2026-12-24 by Claude (Anthropic) at Dor's request | Deterministic Pillow drawing in `tools/mascot/generate_mascot.py`; original design (a microcontroller chip with pin legs and an LED antenna); no reference artwork copied or traced | Same licence as this repository; owner to confirm |

## Removed on 2026-12-24

The three previously embedded images were removed from `index.html` because their rights were restricted or undocumented:

- `clawd` (1200x1200 JPEG): its metadata names Icons8 with "All rights reserved"
- `G2C8pCLaMAAy2P1 (1)` (800x600 JPEG): no recorded source
- `21558714_proof` (600x312 PNG): no recorded source

## Still open

Both studios also draw an existing mascot character procedurally ("New Clawd", "Clawd bounce", the Animation Studio default). That is code rather than a bundled file; whether to replace it with Pinbit is an owner decision recorded in DEH-57.
