# Automatic optimisation applies only proven-safe, reversible transformations; everything else is a comparison in the Optimization Lab

Status: Accepted 2026-12-24 by Dor (Q9–Q20). Record: docs/handoffs/DEH-28-owner-decisions-2026-12-24.md. Tracked in DEH-49.

An Optimizer Pass may run automatically only when it is reversible, has an equivalence check (identical Trace and Draw Ops on reproducible fixtures) and shows a before/after explanation. Other candidates (alternative encodings, refresh strategies, fixed point vs float, keyframes vs baked frames) appear in the Optimization Lab as side-by-side implementations with graphs and code diffs, labelled by Evidence Tier, with undo. A selectable Optimization Profile (memory, speed, quality, readability, power) changes which passes and defaults apply; a profile never hides a cost.
