# The studio grows as static ES modules beside the legacy page, not by rewriting it

Status: Accepted 2026-12-24 by Dor (Q2), with the amendment below. Record: docs/handoffs/DEH-28-owner-decisions-2026-12-24.md. Tracked in DEH-49.

New code lives in tested ES modules loaded by a new studio page; `index.html` (v0.3 Display and Animation Studios) stays working and only adopts shared modules when a ticket proves no behaviour change. There is no bundler or framework migration; any dependency (Blockly first) needs explicit approval. We choose this over refactoring the 126 KB single-file page in place, which has no tests, and over a rewrite, which the approved direction forbids.

## Amendment (2026-12-24)

Confirmed: `studio.html` beside the preserved `index.html`, shared modules, no rewrite. The GIF extractor and both v0.3 studios are preserved. Adopting shared modules inside `index.html` waits for a decision on `file://` support (DEH-50 step 2).
