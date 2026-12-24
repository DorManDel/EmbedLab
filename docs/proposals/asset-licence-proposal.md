# Asset & code licence proposal: NOT ADOPTED

Status: **proposal only**, awaiting owner approval. No licence file in the repo changes until approved.

| Asset class | Proposed licence | Notes |
|---|---|---|
| Studio code (`src/`, `tests/`, `tools/`) | MIT | Matches the main reused libraries (LVGL, TinyUSB, FreeRTOS are MIT) |
| SDK C modules (`sdk/`) | MIT | Simple for students and generated projects; generated user code carries no EmbedLab licence obligation beyond the notice in SDK files |
| Pinbit mascot and other original art (`assets/`) | CC BY 4.0 | Attribution "Pinbit by EmbedLab contributors"; `ASSETS.md` stays the record |
| Docs (`docs/`) | CC BY 4.0 | |
| Third-party references | their own licences | Listed in `sdk/third_party/README.md` with pinned tags; U8g2 fonts need per-font checks |
| Excluded from the repo | – | Microchip `oledC`/MCC code (restricted licence), coursework sources, PDFs, photos, anything with personal data |

Owner decisions needed: approve or replace MIT/CC BY 4.0; confirm the copyright holder line (repository owner and EmbedLab contributors?).
