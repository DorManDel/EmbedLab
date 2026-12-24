# DEH-28 first pass: baseline, target architecture, budgets and proposed tickets

Date: 2026-12-24. Author: Claude, for review by Dor and ChatGPT. Status: **proposal; nothing here is approved or implemented.**
Inputs: [handoff](../handoffs/DEH-28-architecture.md), [research note](../research/2026-12-24-targets-and-reuse.md), [glossary](../../GLOSSARY.md), [proposed ADRs](../adr/), PCM audit `9dfece4` (private).
Workflow: Matt Pocock skills at `mattpocock/skills@688f28b` (MIT), followed manually without installation: `improve-codebase-architecture`, `grilling` + `domain-modeling` (as `grill-with-docs`), `research`, `to-spec`, `to-tickets`. Tickets target Jira DEH, not GitHub issues.

## 1. Headline findings

1. **The target cannot hold a frame.** 96x96 RGB565 = 18,432 B; the PIC24FJ256GA705 has 16,384 B SRAM. The SSD1351 on the OLED C click has its own GDDRAM with window writes. Rendering must be region-based straight to the controller (ADR 0002). This is the single most important optimisation constraint and it removes the "1 or 2 full framebuffers" options from the table for this board.
2. **No open-source PIC24 emulator fits.** Renode and Wokwi do not support PIC24. Browser simulation stays behavioural; cycle evidence comes from MPLAB X Simulator (MDB) or the board (ADR 0003).
3. **Most candidate libraries are inspiration, not dependencies.** LVGL is formally possible on a 16-bit MCU but costs a large share of 16 KiB and hides readable C; U8g2 is monochrome; Ucglib supports SSD1351 but has been unmaintained since 2020; TouchGFX is STM32-only. Blockly (Apache-2.0) is the one strong reuse candidate, for the Blocks view only.
4. **The existing code has one clear deepening opportunity** (section 3): two pixel-run encoders, two history stacks and two RGB565 packers live in `index.html`, beside a tested but unused `src/core.mjs`.
5. **Process gaps:** every merge to `main` publishes the site (Pages + CNAME); CI runs on pushes to `dev/**` and PRs to `main` only, so PRs into a `dev/**` integration branch are not tested.

## 2. Verified baseline

| Ref | SHA | Content | Tests |
|---|---|---|---|
| `main` | `c6e267f` | v0.3 single `index.html` (126 KB with embedded images), Pages deploy, CNAME `embedlab.dormandel.com` | none |
| `fix/animation-first` (PR #1, draft) | `0b559b6` | 3-line change to `index.html`: open Animation Studio first, v0.3.1, Clawd idle/blink timing | none |
| `dev/v0.4` | `7413e30` | PR #1 plus `src/core.mjs` (History, rgb565, delta, tween, transferMs), 7 tests, CI | 7/7 pass on Node 22 (rerun today) |
| `docs/deh-28-architecture-handoff` (PR #2, draft) | `911fd67` | handoff doc only | 7/7 pass |

Behaviour, from source: Display Studio (raster editing, image/GIF import, live POT/S1/S2 text, invert via CSS filter, rectangle C export and regex import) and layered Animation Studio (onion skin, tweened layer positions, library in `localStorage`, smart full/delta/bitmap C export). `index.html` does not import `src/core.mjs`. Buttons are click counters, not press/release; no LED, edge or tick model. Not yet re-run in a browser in this pass (ticket T1).

## 3. Architecture review (improve-codebase-architecture)

Hot spot: all product behaviour sits in `index.html`; recent history is PR #1 (that file) and `src/core.mjs` (unused).

**Candidate A: Asset Encoder module. Strong.** `rects()` (Display Studio) and `runs()`/`plan()` (Animation Studio) both turn RGB565 pixels into rectangle tables, with separate size estimates and separate C emitters; `pack()` duplicates `core.rgb565`. A single deep Asset Encoder module (pixels in; full, delta, bitmap or run-length encodings plus byte counts out) would give one place for the optimiser, the export size report and tests. Deletion test: removing it re-spreads the same logic to both studios and the C exporter, so it earns its keep. This is the prefactor for the Asset pipeline and the Optimizer Passes.

**Candidate B: one History for both studios. Worth exploring.** Display Studio keeps a 30-entry snapshot array; Animation Studio clears its undo stack on every structural edit (`structural()`). `core.History` already supports redo, snapshots and limits. Adopting it is low risk, but it is a UI change to the legacy page, so it follows T1 baseline evidence.

**Candidate C: Board/Input model. Speculative for the legacy page.** The v0.3 buttons only count clicks. Rather than deepen the legacy page, the new Behaviour Simulation replaces this for the studio, and the legacy page keeps its counters.

## 4. Current and target architecture

Current (source-verified):

```mermaid
flowchart LR
  subgraph legacy["index.html (v0.3)"]
    DS[Display Studio<br/>frames Uint16Array<br/>rects + regex C import]
    AS[Animation Studio<br/>layers Int32Array<br/>runs/plan + smart C export]
    AS -- aPull flattens layers --> DS
    DS -- aPush --> AS
  end
  CORE[src/core.mjs<br/>History, rgb565, delta, tween]:::unused
  classDef unused stroke-dasharray: 5 5
```

Target (proposed):

```mermaid
flowchart TB
  E1[Blocks Editor<br/>Blockly view] --> ED
  E2[Graph Editor<br/>read-only first] --> ED
  E3[C Editor<br/>draft + parser] -- candidate Edit + loss report --> ED
  E4[Pixel/Animation Editors] --> ED
  ED[Edits + History] --> PD[(Project Document v1)]
  BP[(Board Profile<br/>PIC24FJ256GA705 + SSD1351)] --> SIM
  PD --> SIM[Behaviour Simulation<br/>tick, Input Frame, Trace]
  SIM --> WS[Workspace<br/>board view + 96x96 shadow image]
  PD --> ENC[Asset Encoder + Optimizer Passes]
  ENC --> GEN[C Generator<br/>Supported C Subset]
  BP --> GEN
  GEN --> HOST[host C build + mock Adapter<br/>Trace parity]
  GEN --> XC[XC16 build<br/>map file -> Compiled tier]
  XC --> GATE{Export Gate}
  BP --> EST[Budget Estimator<br/>Estimated tier] --> WS
  XC --> HW[Board: Measured / Hardware-verified]
```

Host UI performance (browser frame time, editor latency) and target firmware performance (RAM, Flash, bus bytes, loop time) are tracked separately; no browser timing is reported as a target number.

### Integration alternatives

| Option | Description | Verdict |
|---|---|---|
| A. New studio page + shared modules | `studio.html` uses new ES modules; `index.html` unchanged except proven-safe module adoption (Candidate A/B) | **Recommended** (ADR 0007) |
| B. Strangle `index.html` in place | extract modules from the single page step by step, studio grows inside it | Higher regression risk: no tests on the page today |
| C. Rewrite | new app replacing v0.3 | Rejected by approved direction |

## 5. Target budgets and benchmark plan

Proposed budget for the PIC24FJ256GA705 + OLED C click profile, for Dor's review. Every figure is **Estimated** until the T7 XC16 build provides Compiled values.

| Resource | Hard limit (documented) | Proposed budget for generated app | How it is measured |
|---|---|---|---|
| SRAM | 16,384 B | static data <= 8 KiB; stack reserve >= 1 KiB; display block buffer <= 1.5 KiB (96 x 8 rows x 2 B) | XC16 map file (Compiled) |
| Flash | 256 KiB | app + Assets <= 128 KiB, leaving the rest for BSP and growth | XC16 map file |
| Display bus per tick | 20 MHz SPI max on the controller side | <= 2 KiB per 20 ms tick for LabC4 (five digits + POT value) | Trace Draw Ops (Estimated), logic analyser (Measured) |
| Loop time | course reference: 20 ms polling delay | work per tick << 20 ms | GPIO toggle + timer (Measured), MDB stopwatch (Simulated Cycles) |
| ADC | 10/12-bit | LabC4 uses 10-bit, mean of 4 | Trace vs board |

Benchmarks to run once T2 sources exist (methodology: same Trace fixture, record XC16 version, flags `-O1` and `-O2`, DFP version; equivalence = identical Trace and Draw Ops):

1. Full-screen redraw vs Display Region redraw vs per-digit redraw for the LabC4 counter.
2. Asset encodings: raw RGB565 vs rectangle tables vs run-length vs 1-, 2-, 4-bit palette indexes; Flash bytes vs decode cycles.
3. Fixed point vs `float` for ADC mapping (code size and cycles on a 16-bit core with no FPU).
4. Keyframes + interpolation in firmware vs pre-baked frames (Flash vs cycles).
5. Static allocation only (no `malloc`) as the default policy.

## 6. Tracer bullet: LabC4 Counter/ADC

One narrow path through every layer before widening any editor.

**Input -> behaviour -> screen -> C -> compile -> board.** S1/S2 press and release (active-low) and POT samples drive a LabC4 Project Document in Behaviour Simulation. Ticks produce a Trace (LED1/LED2 levels, counter, inverse mode, smoothed and displayed ADC) and Draw Ops for changed digits. The Workspace shows the same Trace. The C Generator emits `main.c` against the MCC `oledC_*` Adapter. A host build with a mock Adapter must reproduce the Trace. XC16 then compiles it (Compiled tier) and Dor runs it on the board (Hardware-verified).

Behaviour covered: falling-edge detection (counter and inverse toggle once per press), LEDs follow press state, mean of 4 samples with integer truncation, threshold 10 with endpoint redraw at 0 and 1023, per-digit redraw with cache reset after clear. Debounce exists as an optional Optimizer-visible setting that is off by default, so the reference behaviour is preserved.

Acceptance fixtures (C4-xx, carried over from the 2026-12-11 planning round): reset state; S1 held across ticks counts once per press; S2 inverse toggles once per press; both pressed in one tick; ADC 500/501/502/503 gives 501; displayed 500 then 509 no redraw, 510 redraw; endpoint redraw at 0 and 1023; 00009 -> 00010 redraws only changed digits; double inverse restores pixels; Play/Step/Reset determinism; threshold edit from any Editor; invalid C keeps the draft; IR->C->IR equivalence; save/restore; XC16 build plus board smoke test; no regression in `index.html`. Done means the JS Trace and the host-C Trace match on every fixture, the XC16 map is within budget, and the board smoke test is recorded by Dor or marked pending.

Second bullet after this one: RGB Editor (three PWM channels, preserved channel values, soft pickup, master intensity). Later examples (PSP clock, accelerometer hourglass, Clawdagotchi) wait until both bullets pass.

## 7. Proposed Jira tickets (to-tickets, not yet created)

Searched: only DEH-28 carries `proj-embedlab`. These are drafts for review; after approval each becomes a DEH ticket under DEH-28 with label `proj-embedlab` and native "is blocked by" links. DEH-28 stays the coordination anchor and is not closed by this work.

| # | Title | Blocked by | Delivers / acceptance |
|---|---|---|---|
| T1 | Baseline browser acceptance of v0.3, PR #1 and dev/v0.4 | none | Screenshots and console logs at 384x832, 832x384, 768x1024 and 1440x900; list of working and broken paths; no code change |
| T2 | Obtain and pin LabC4 + MCC BSP facts (Dor) | none | Working `main.c`, `oledC_*` signatures, SPI clock, font metrics, OLED slot/PPS, XC16 + DFP versions recorded in PCM (not committed publicly) |
| T3 | Decision gate: ADR 0001-0007 and grilling round 1 | none | Each ADR accepted, changed or rejected in Jira; glossary updated |
| T4 | Tracer A: Project Document v1 + PIC24 Board Profile + LabC4 Behaviour Simulation (headless) | T3 | `node --test` passes the LabC4 Trace fixtures; Budget Estimator v0 reports Estimated RAM, Flash and bus bytes; CI also runs on PRs to `dev/**` |
| T5 | Tracer B: Workspace in `studio.html` drives the same simulation | T4 | One runtime across views; Play/Pause/Step/Reset; touch, keyboard and pointer-cancel safe; Playwright at the four viewports; `index.html` untouched |
| T6 | Tracer C: C Generator for LabC4 + host-C Trace parity | T4, T2 | Generated `main.c` uses the real Adapter signatures; gcc host build with a mock Adapter matches every fixture; loss report empty for the fixture |
| T7 | Compiled tier: XC16 build, map-file parser, Export Gate | T6 | RAM/Flash/stack from the map shown in the Workspace with tier labels; over-budget export is blocked; flags and versions recorded |
| T8 | Hardware verification of LabC4 (Dor) | T7 | Board smoke test for S1/S2/POT/LEDs/OLED; measured loop time and per-tick bus bytes |
| T9 | Prefactor: Asset Encoder module shared by both studios | T1 | Both studios use it; C output byte-identical to before for recorded fixtures; tests added |
| T10 | Blocks Editor (Blockly) projecting LabC4 threshold and counter | T5, decision Q4 | Changing `POT_THRESHOLD` 10 -> 20 in Blocks updates Trace, Workspace and generated C |
| T11 | C import of the Supported C Subset with loss report | T6 | Valid edits round-trip; invalid or unsupported text keeps the draft and the last good document |
| T12 | Project save/restore (file + local storage, versioned) | T4 | Save, reload and restore give an identical Project Document; corrupt input rejected |
| T13 | Tracer 2: RGB Editor with PWM | T7 | RGB fixtures pass in simulation and host C; board check by Dor |

Frontier now: T1, T2, T3. T9 can run in parallel with T4 once T1 exists.

## 8. Grilling round 1: decisions for Dor (and ChatGPT)

Each answer "yes" accepts the recommendation.

**Q1. Region rendering on PIC24.** Accept ADR 0002: no MCU framebuffer on this profile, Display Regions straight to SSD1351 GDDRAM, optional block buffer within budget? -> **Yes.** Alternative: a 4-bit palette framebuffer (4,608 B, 28% of SRAM) if full-screen effects matter more than RAM.

**Q2. Integration path.** Build the studio as `studio.html` plus shared modules and leave `index.html` working (option A)? -> **Yes.**

**Q3. Adapter contract.** Make the MCC `oledC_*` driver from the lab project the Adapter for exported C, and retire the v0.3 generic `EL_*` functions for this profile? -> **Yes**, once T2 provides the signatures.

**Q4. Editor order.** Ship Blocks (Blockly) first, and the node graph first as a read-only dataflow view of the same document, editable later? This narrows "Node Graph + Blocks" in v1 without dropping it. -> **Yes.** Alternative: build both editable in v1 (roughly doubles editor work before the first hardware evidence).

**Q5. Export Gate strictness.** Estimated metrics only warn; only Compiled metrics and Supported-C-Subset violations block export (ADR 0006)? -> **Yes.**

**Q6. Numeric policy.** Generated code uses integers and fixed point by default; `float` only when the user opts in and its cost is shown? -> **Yes.**

**Q7. Budgets.** Adopt the section 5 budget as the starting Target Budget, to be replaced by Compiled numbers after T7? -> **Yes.**

**Q8. PR #1.** Leave PR #1 open as historical review of the v0.3.1 change, since `dev/v0.4` already contains it, and do not merge it to `main` before T1? -> **Yes.**

## 9. Blockers

- T2 facts (LabC4 source, BSP signatures, SPI clock, font) are required before C generation and before any pixel-accurate claim.
- XC16 and a board are not available in this cloud session; Compiled and hardware tiers depend on Dor's machine or a self-hosted runner.
- Approved WebForge shell components are still unresolved (PCM `docs/webforge-canonical-rules` lists candidates only). T5 uses the existing v0.3 styling until a canonical revision is named.
- Public-repo assets: the embedded "clawd" image carries Icons8 "All rights reserved" metadata and two images have no recorded source; decide before the next publish.
