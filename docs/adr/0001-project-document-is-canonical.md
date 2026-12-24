# The Project Document is the only editable source; every Editor is a projection

Status: Proposed (DEH-28, needs Dor's approval).

Blocks, node graph, C code, pixel and animation **Editors** all read the versioned **Project Document** and change it only through validated **Edits**; none of them keeps its own model (Blockly's serialisation is a view cache, not a save format). We choose this over syncing editors directly with each other because each new pair of editors would otherwise need its own sync rules, and because the current v0.3 Display and Animation Studios already lose layers when they exchange frames (`aPull` flattens to one layer).

## Considered Options

- Each editor owns its model and syncs peer to peer: rejected, N-by-N sync and silent loss.
- C source as the canonical model: rejected, it would require general C parsing and would force visual authors to own C.
