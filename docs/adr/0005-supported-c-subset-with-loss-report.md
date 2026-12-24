# Generated C is a Supported C Subset, parsed back by a small hand-written parser that reports Round-trip Loss

Status: Accepted 2026-12-24 by Dor (Q5), with the amendment below. Record: docs/handoffs/DEH-28-owner-decisions-2026-12-24.md. Tracked in DEH-49.

Export emits a bounded C subset (fixed-width integers, assignments, arithmetic, comparisons, if/else, bounded loops, known Adapter calls). Import uses a hand-written tokenizer and recursive-descent parser for exactly that subset and produces a candidate Edit plus a loss report; it never applies unsupported text silently and never executes source. We choose this over tree-sitter or a full C front end because the real cost is lowering C into Project Document concepts, which a general parser does not help with, and because a dependency-free parser keeps the static, no-bundler stack.

## Considered Options

- tree-sitter-c (wasm): full grammar and error recovery, but adds a wasm load and build step and still needs the same lowering.
- Regex extraction (v0.3 `Code -> canvas`): rejected, it cannot report what it skipped.

## Amendment (2026-12-24)

Generated C must be readable and idiomatic, with English names derived from templates and components (ADR 0008). Unsupported generation blocks a valid export; an explicitly labelled experimental draft with diagnostics may be downloaded but is never marked valid.
