# Asset & code licence proposal: NOT ADOPTED

Status: **approved in principle by the owner (2026-12-25)**: MIT for code, CC BY 4.0 for assets and docs, subject to ownership and third-party verification. LICENSE files are added in a separate PR after that check.

| Asset class | Proposed licence | Notes |
|---|---|---|
| Studio code (`src/`, `tests/`, `tools/`) | MIT | Matches the main reused libraries (LVGL, TinyUSB, FreeRTOS are MIT) |
| SDK C modules (`sdk/`) | MIT | Simple for students and generated projects; generated user code carries no EmbedLab licence obligation beyond the notice in SDK files |
| Pinbit mascot and other original art (`assets/`) | CC BY 4.0 | Attribution "Pinbit by EmbedLab contributors"; `ASSETS.md` stays the record |
| Docs (`docs/`) | CC BY 4.0 | |
| Third-party references | their own licences | Listed in `sdk/third_party/README.md` with pinned tags; U8g2 fonts need per-font checks |
| Excluded from the repo | – | Microchip `oledC`/MCC code (restricted licence), coursework sources, PDFs, photos, anything with personal data |

Owner decisions needed: approve or replace MIT/CC BY 4.0; confirm the copyright holder line (repository owner and EmbedLab contributors?).
