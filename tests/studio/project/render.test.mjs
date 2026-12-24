// S-1 acceptance: deterministic draw list, display boundaries, raster, metrics, simulation.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createProject, createComponent } from '../../../src/studio/project/schema.mjs';
import { encodeRgb565 } from '../../../src/studio/project/serialize.mjs';
import { buildDrawList } from '../../../src/studio/render/drawlist.mjs';
import { rasterize } from '../../../src/studio/render/raster.mjs';
import { frameMetrics, opCost, compareRedraw, memoryModel, WINDOW_OVERHEAD_BYTES } from '../../../src/studio/render/metrics.mjs';
import { createSimulation, simInput, simOverrides } from '../../../src/studio/project/simulate.mjs';
import { rgbDemoProject } from '../../../tools/studio/make-examples.mjs';

const withComps = (...specs) => {
  const p = createProject();
  for (const [t, x, y, o] of specs) p.pages[0].components.push(createComponent(p, t, x, y, o));
  return p;
};

// #region Determinism
test('draw list is deterministic and its golden hash is stable for the RGB demo', () => {
  const p = rgbDemoProject();
  const a = buildDrawList(p, p.pages[0].id), b = buildDrawList(structuredClone(p), p.pages[0].id);
  assert.deepEqual(a, b);
  const hash = createHash('sha256').update(JSON.stringify(a)).digest('hex').slice(0, 16);
  assert.equal(a.ops.length, 29);
  assert.equal(hash, GOLDEN_DEMO_HASH, 'draw list changed: update GOLDEN_DEMO_HASH only if intended');
});
const GOLDEN_DEMO_HASH = process.env.EMBEDLAB_GOLDEN ?? '7d1b39fe8bd6e2fc';

test('layer order is component order; hidden components emit nothing', () => {
  const p = withComps(['rect', 0, 0, { top: { w: 10, h: 10 } }], ['rect', 5, 5, { top: { w: 10, h: 10 }, props: { fill: '#ff0000' } }]);
  const px = rasterize(buildDrawList(p, 'page-1'), p).pixels;
  assert.equal(px[6 * 96 + 6], 0xF800); // top layer wins in the overlap
  p.pages[0].components[1].visible = false;
  assert.equal(buildDrawList(p, 'page-1').ops.length, 2); // background + first rect
});
// #endregion

// #region Boundaries
test('display boundaries: (95,95) is drawn, x/y = 96 is not, negatives are clipped', () => {
  const p = withComps(
    ['rect', 95, 95, { top: { w: 1, h: 1 }, props: { fill: '#ffffff' } }],
    ['rect', 96, 10, { top: { w: 5, h: 5 } }],
    ['rect', -4, -4, { top: { w: 8, h: 8 }, props: { fill: '#00ff00' } }],
  );
  const list = buildDrawList(p, 'page-1');
  const fills = list.ops.filter(o => o.src !== 'page');
  assert.equal(fills.length, 2);
  assert.deepEqual(fills.map(o => [o.x, o.y, o.w, o.h]), [[95, 95, 1, 1], [0, 0, 4, 4]]);
  const { pixels, written } = rasterize(list, p);
  assert.equal(pixels[95 * 96 + 95], 0xFFFF);
  assert.equal(pixels[3 * 96 + 3], 0x07E0);
  assert.deepEqual(written, [9216, 1, 16]);
});

test('lines, text and images rasterise inside the clip only', () => {
  const p = createProject();
  p.assets['asset-9'] = { name: 't', width: 2, height: 2, format: 'rgb565-base64', data: encodeRgb565(Uint16Array.from([1, 2, 3, 4])) };
  for (const [t, x, y, o] of [
    ['line', 90, 0, { props: { x2: 100, y2: 0, color: '#ffffff' } }],
    ['text', 0, 0, { props: { text: 'I', color: '#ffffff' } }],
    ['image', 94, 94, { props: { asset: 'asset-9' }, top: { w: 2, h: 2 } }],
  ]) p.pages[0].components.push(createComponent(p, t, x, y, o));
  const { pixels, written } = rasterize(buildDrawList(p, 'page-1'), p);
  assert.equal(written[1], 6);                   // line x 90..95 visible
  assert.equal(pixels[1], 0xFFFF);              // 'I' row 0 = .###.  -> x=1 lit
  assert.equal(pixels[0], 0x0000);
  assert.deepEqual([pixels[94 * 96 + 94], pixels[95 * 96 + 95]], [1, 4]);
});
// #endregion

// #region Metrics
test('metrics formulas: payload vs overhead, lines, opaque vs transparent text, SPI time', () => {
  assert.deepEqual(opCost({ op: 'fill', x: 0, y: 0, w: 10, h: 10 }), { windows: 1, payload: 200 });
  assert.deepEqual(opCost({ op: 'line', x1: 0, y1: 0, x2: 4, y2: 4, clip: { x: 0, y: 0, w: 5, h: 5 } }), { windows: 5, payload: 10 });
  assert.deepEqual(opCost({ op: 'line', x1: 0, y1: 2, x2: 9, y2: 2, clip: { x: 0, y: 2, w: 10, h: 1 } }), { windows: 1, payload: 20 });
  const textOp = { op: 'text', x: 0, y: 0, text: 'I', scale: 1, color: 1, bg: null, clip: { x: 0, y: 0, w: 5, h: 7 } };
  assert.deepEqual(opCost(textOp), { windows: 7, payload: 22 });           // 'I': 3+1+1+1+1+1+3 lit, 7 runs
  assert.deepEqual(opCost({ ...textOp, bg: 0 }), { windows: 1, payload: 70 });
  const p = createProject();
  const m = frameMetrics(buildDrawList(p, 'page-1'));
  assert.equal(m.payloadBytes, 96 * 96 * 2);
  assert.equal(m.overheadBytes, WINDOW_OVERHEAD_BYTES);
  assert.equal(m.spiBytes, 18432 + 7);
  assert.ok(Math.abs(m.spiMs - (18439 * 8 / 2e6) * 1000) < 1e-9);
  assert.equal(m.tier, 'estimated');
  const mem = memoryModel(p);
  assert.deepEqual(mem.strategies.map(s => s.bytes), [0, 1536, 18432]);
});

test('changed-region comparison: one slider change costs less than a full redraw', () => {
  const p = rgbDemoProject();
  const page = p.pages[0].id;
  let s = createSimulation(p);
  const before = buildDrawList(p, page, { overrides: simOverrides(p, s) });
  s = simInput(p, s, 'POT', 100);
  const after = buildDrawList(p, page, { overrides: simOverrides(p, s) });
  const cmp = compareRedraw(before, after);
  assert.deepEqual(cmp.changedIds.sort(), [p.pages[0].components.find(c => c.name === 'red').id, p.pages[0].components.find(c => c.name === 'swatch').id].sort());
  assert.ok(cmp.changed.spiBytes < cmp.full.spiBytes / 2, `${cmp.changed.spiBytes} vs ${cmp.full.spiBytes}`);
});
// #endregion

// #region Simulation
test('simulation: S1 cycles focus on press only, POT sets the focused slider, S2 inverts, LEDs follow', () => {
  const p = rgbDemoProject();
  const [red, green] = ['red', 'green'].map(n => p.pages[0].components.find(c => c.name === n).id);
  let s = createSimulation(p);
  assert.equal(simOverrides(p, s)[red].focused, true);
  s = simInput(p, s, 'S1', true);
  assert.equal(s.leds.LED1, true);
  assert.equal(simOverrides(p, s)[green].focused, true);
  s = simInput(p, s, 'S1', true);               // still held: no second step
  assert.equal(simOverrides(p, s)[green].focused, true);
  s = simInput(p, s, 'S1', false);
  assert.equal(s.leds.LED1, false);
  s = simInput(p, s, 'POT', 1023);
  assert.equal(s.values[green].value, 1023);
  assert.equal(s.rgb.g, 255);
  s = simInput(p, s, 'S2', true); s = simInput(p, s, 'S2', false);
  assert.equal(s.inverse, true);
  assert.equal(p.pages[0].components.find(c => c.id === green).props.value, 358); // design untouched
});
// #endregion
