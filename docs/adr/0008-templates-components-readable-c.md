# Reusable named templates and components with typed ports generate readable C

Status: Accepted 2026-12-24 by Dor (Q9–Q20). Record: docs/handoffs/DEH-28-owner-decisions-2026-12-24.md. Tracked in DEH-49.

UI and function templates are named, versioned parts of the Project Document with typed inputs and outputs, composed by drag and drop (Blocks first, Nodes later). Each instance lowers to idiomatic C with English identifiers taken from the template and instance names, so exported code reads like hand-written lab code. Pages/Scenes (PowerPoint-like), shapes, lines, text, sliders, events, state machines and bindings are all templates or components of this kind; none gets a private model. We choose this over per-feature editors because one component contract serves the editors, the simulator, the C generator and the Optimization Lab.
