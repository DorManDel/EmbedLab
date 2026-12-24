// LabC4 Trace fixtures for the headless tracer (DEH-28 / T4).
// Draw-op level only: pixel-level checks wait for the real font (T2).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRuntime, validateDocument } from '../../src/studio/runtime.mjs';
import { LABC4 } from '../../src/studio/labs/labc4.mjs';
import { PIC24_CURIOSITY_OLEDC as BOARD } from '../../src/studio/boards/pic24fj256ga705-curiosity.mjs';
import { u16, i16, divTrunc } from '../../src/studio/intmath.mjs';
import { MODULES } from '../../src/studio/modules.mjs';

// #region Helpers

const UP = 1, DOWN = 0; // active-low buttons: DOWN = pressed
const frame = ({ s1 = UP, s2 = UP, adc = [512, 512, 512, 512] } = {}) => ({ pins: { S1: s1, S2: s2 }, adc: { POT: adc } });
const run = (doc = LABC4) => createRuntime(doc, BOARD);
const glyphs = (r, node) => r.drawOps.filter(o => o.op === 'glyph' && o.node === node).map(o => o.index);

// #endregion

// #region C integer semantics

test('intmath matches 16-bit C behaviour', () => {
  assert.equal(u16(65535 + 1), 0);
  assert.equal(i16(32767 + 1), -32768);
  assert.equal(divTrunc(2006, 4), 501);
  assert.equal(divTrunc(-7, 2), -3);
});

// #endregion

// #region C4 fixtures

test('document validates against the module registry', () => {
  assert.deepEqual(validateDocument(LABC4), []);
});

test('C4-01 reset: first tick draws all digits, LEDs off, normal mode', () => {
  const r = run().step(frame());
  assert.deepEqual(glyphs(r, 'countText'), [0, 1, 2, 3, 4]);
  assert.deepEqual(glyphs(r, 'potText'), [0, 1, 2, 3]);
  assert.deepEqual(r.outputs, { LED1: 0, LED2: 0 });
  assert.equal(r.vars['inverse.on'], false);
});

test('C4-02 S1 held across ticks counts once; LED1 follows press', () => {
  const rt = run();
  rt.step(frame());
  const held = [1, 2, 3].map(() => rt.step(frame({ s1: DOWN })));
  assert.deepEqual(held.map(r => r.vars['count.value']), [1, 1, 1]);
  assert.ok(held.every(r => r.outputs.LED1 === 1));
  const released = rt.step(frame());
  assert.equal(released.outputs.LED1, 0);
  assert.equal(rt.step(frame({ s1: DOWN })).vars['count.value'], 2);
});

test('C4-03 S2 toggles inverse once per press, without redrawing digits', () => {
  const rt = run();
  rt.step(frame());
  const r = rt.step(frame({ s2: DOWN }));
  assert.equal(r.vars['inverse.on'], true);
  assert.deepEqual(r.drawOps.map(o => o.op), ['displayMode']);
  assert.equal(rt.step(frame({ s2: DOWN })).vars['inverse.on'], true);
});

test('C4-04 both pressed in one tick: document order defines draw order', () => {
  const rt = run();
  rt.step(frame());
  const r = rt.step(frame({ s1: DOWN, s2: DOWN }));
  assert.deepEqual(r.outputs, { LED1: 1, LED2: 1 });
  assert.deepEqual(r.drawOps.map(o => o.node), ['countText', 'mode']);
});

test('C4-05 ADC mean of 4 truncates: 500,501,502,503 -> 501', () => {
  const r = run().step(frame({ adc: [500, 501, 502, 503] }));
  assert.equal(r.vars['potMean.value'], 501);
});

test('C4-06 deadband 10: 500 shown, 509 not redrawn, 510 redrawn', () => {
  const rt = run();
  rt.step(frame({ adc: [500, 500, 500, 500] }));
  const a = rt.step(frame({ adc: [509, 509, 509, 509] }));
  assert.equal(a.vars['potShown.shown'], 500);
  assert.deepEqual(glyphs(a, 'potText'), []);
  const b = rt.step(frame({ adc: [510, 510, 510, 510] }));
  assert.equal(b.vars['potShown.shown'], 510);
  assert.deepEqual(glyphs(b, 'potText'), [2]); // 0500 -> 0510
});

test('C4-07 endpoints 0 and 1023 are always reached', () => {
  const rt = run();
  rt.step(frame({ adc: [1015, 1015, 1015, 1015] }));
  assert.equal(rt.step(frame({ adc: [1023, 1023, 1023, 1023] })).vars['potShown.shown'], 1023);
  rt.step(frame({ adc: [5, 5, 5, 5] }));
  assert.equal(rt.step(frame({ adc: [0, 0, 0, 0] })).vars['potShown.shown'], 0);
});

test('C4-08 00009 -> 00010 redraws only the two changed digits', () => {
  const rt = run();
  rt.step(frame());
  for (let i = 0; i < 9; i++) { rt.step(frame({ s1: DOWN })); rt.step(frame()); }
  const r = rt.step(frame({ s1: DOWN }));
  assert.equal(r.vars['count.value'], 10);
  assert.deepEqual(glyphs(r, 'countText'), [3, 4]);
  assert.ok(r.busBytesEstimated < 18432, 'region update is far below a full frame');
});

test('C4-09 double inverse returns to normal mode with no pixel writes', () => {
  const rt = run();
  rt.step(frame());
  const modes = [];
  for (const s2 of [DOWN, UP, DOWN, UP]) for (const o of rt.step(frame({ s2 })).drawOps) modes.push(o.op === 'displayMode' ? o.mode : o.op);
  assert.deepEqual(modes, ['inverse', 'normal']);
});

test('C4-10 Reset and replay give an identical Trace', () => {
  const inputs = [frame(), frame({ s1: DOWN }), frame({ s2: DOWN, adc: [300, 301, 302, 303] }), frame()];
  const rt = run();
  const a = inputs.map(f => rt.step(f));
  rt.reset();
  const b = inputs.map(f => rt.step(f));
  assert.deepEqual(a, b);
});

test('C4-11 changing POT_THRESHOLD 10 -> 20 changes behaviour', () => {
  const doc = { ...LABC4, params: { ...LABC4.params, POT_THRESHOLD: 20 } };
  const rt = run(doc);
  rt.step(frame({ adc: [500, 500, 500, 500] }));
  assert.equal(rt.step(frame({ adc: [515, 515, 515, 515] })).vars['potShown.shown'], 500);
  assert.equal(rt.step(frame({ adc: [520, 520, 520, 520] })).vars['potShown.shown'], 520);
});

test('counter module wraps as uint16_t (assumption until T2)', () => {
  const state = { value: 65535 };
  assert.deepEqual(MODULES['logic.counter@1'].step({}, { inc: true }, { bits: 16 }, state), { value: 0 });
});

test('invalid documents are rejected with reasons', () => {
  const bad = { ...LABC4, nodes: [{ id: 'x', module: 'nope@1' }, { id: 'y', module: 'io.led@1', params: { pin: 'LED1' }, inputs: { on: 'node:z.out' } }] };
  const errs = validateDocument(bad);
  assert.equal(errs.length, 2);
  assert.throws(() => run(bad), /invalid Project Document/);
});

// #endregion

// #region Stage 1 evidence (PR #7): font metrics and pin polarity
test('C4-12 glyph is 5x8 (course font) and buttons are active-low, LEDs active-high', () => {
  const digits = LABC4.nodes.filter(n => n.module === 'display.digits@1');
  assert.ok(digits.length >= 2);
  for (const n of digits) assert.deepEqual({ w: n.params.glyph.w, h: n.params.glyph.h }, { w: 5, h: 8 });
  assert.equal(BOARD.pins.S1.activeLow, true);
  assert.equal(BOARD.pins.S2.activeLow, true);
  assert.equal(BOARD.pins.LED1.activeHigh, true);
  assert.equal(BOARD.pins.LED2.activeHigh, true);
  for (const k of ['S1', 'S2', 'LED1', 'LED2']) assert.match(BOARD.pins[k].evidence, /documented/);
});
// #endregion
