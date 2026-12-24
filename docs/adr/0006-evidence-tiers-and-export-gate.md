# Every metric carries an Evidence Tier, and only Compiled or better can block an export

Status: Accepted 2026-12-24 by Dor (Q5, Q6, Q7), with the amendment below. Record: docs/handoffs/DEH-28-owner-decisions-2026-12-24.md. Tracked in DEH-49.

Resource feedback during editing is Estimated and may only warn. The Export Gate blocks an export when Compiled metrics (XC16 map: RAM, Flash, stack reserve) exceed the Target Budget, or when the code leaves the Supported C Subset. We choose this so that a rough browser estimate can never block a valid export or approve an invalid one, and so that optimisation claims are always tied to how they were measured.

## Amendment (2026-12-24)

Estimated metrics warn. Verified incompatibility (Compiled or better) and unsupported generation block a valid export; an experimental draft download with diagnostics remains available and is never marked valid. Budgets in the report section 5 are provisional and are revised after evidence; static buffers are counted once, and a stack *reserve* is kept separate from a measured *high-water mark*. Floating point is opt-in, shown with measured cost and covered by precision and overflow tests (Q6); integers and fixed point are the default.
