# The studio grows as static ES modules beside the legacy page, not by rewriting it

Status: Proposed (DEH-28).

New code lives in tested ES modules loaded by a new studio page; `index.html` (v0.3 Display and Animation Studios) stays working and only adopts shared modules when a ticket proves no behaviour change. There is no bundler or framework migration; any dependency (Blockly first) needs explicit approval. We choose this over refactoring the 126 KB single-file page in place, which has no tests, and over a rewrite, which the approved direction forbids.
