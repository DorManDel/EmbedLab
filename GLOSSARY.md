# EmbedLab

A visual development studio for small embedded targets: people author behaviour, screens and assets visually, simulate them in the browser and export readable C for a real board.

## Language

### Project and editing

**Project Document**:
The single versioned, canonical description of a project: its **Board Profile** reference, behaviour, screens and **Assets**. Every editor reads and writes it.
_Avoid_: IR (in user-facing text), project state, save file

**Editor**:
A view that presents part of the **Project Document** and changes it only through **Edits**. Blocks, node graph, C code, pixel and animation editors are all Editors.
_Avoid_: tab, studio (for a single view)

**Edit**:
One validated, undoable change to the **Project Document**, tagged with the **Editor** it came from.
_Avoid_: mutation, patch

**Workspace**:
The single central board view where the simulated board and its screen are shown. **Editors** are arranged around it.
_Avoid_: Board tab, canvas page

**Asset**:
Pixel art, fonts, animation frames or other data that the **Project Document** owns and the exporter encodes for the target.

### Targets

**Board Profile**:
A data description of one physical board: MCU, memory sizes, pins and active levels, peripherals, display controller and its **Capabilities**.
_Avoid_: board config, target settings

**Capability**:
A feature a **Board Profile** offers, such as ADC resolution, PWM channels or display window writes. Behaviour may use only what the profile declares.

**Adapter**:
The board-specific C layer (for the first profile, the MCC `oledC_*` driver and GPIO/ADC helpers) that exported code calls.
_Avoid_: HAL, driver wrapper

**Target Budget**:
The limits a **Board Profile** sets on exported firmware: RAM, Flash, stack, display bus bytes and loop time.

### Simulation and export

**Behaviour Simulation**:
Deterministic execution of the **Project Document**'s logic in the browser, tick by tick, without executing target instructions.
_Avoid_: emulator, firmware simulation

**Instruction Emulation**:
Execution of compiled target instructions (for example MPLAB X Simulator). Separate from **Behaviour Simulation** and not part of the browser studio.

**Tick**:
One step of **Behaviour Simulation**, driven by an **Input Frame** and a fixed simulated time step.

**Input Frame**:
The pin levels and ADC samples given to one **Tick**.

**Trace**:
The ordered record of outputs, variable values and **Draw Ops** produced by a sequence of **Ticks**. The same Trace is the expected result for host C and hardware checks.

**Draw Op**:
One display operation, such as a filled rectangle, glyph or pixel run written to a **Display Region**.

**Display Region**:
A rectangle of the display that is redrawn because its content changed.
_Avoid_: dirty rect (in docs), damage

**Export Gate**:
The check that blocks an export whose **Compiled** metrics exceed the **Target Budget** or whose code is outside the **Supported C Subset**.

**Supported C Subset**:
The part of C that the studio can generate and import back without silent loss.

**Round-trip Loss**:
Any part of imported C that the **Project Document** cannot represent. It is always reported, never dropped silently.

**Optimizer Pass**:
An automatic, measurable transformation of exported output (for example digit-level redraw or run-length encoded **Assets**) that the user can inspect and turn off.

### Evidence

**Evidence Tier**:
How a metric is known: **Estimated** (model), **Compiled** (from the XC16 map file), **Simulated Cycles** (instruction simulator), **Measured** (on the board) or **Hardware-verified** (functional check on the board).
_Avoid_: accuracy, confidence

**Lab Fixture**:
A known exercise, such as LabC4 Counter/ADC or the RGB Editor, used as an acceptance test for the studio. It is not the product.
