// S-1 acceptance: colour conversion, font table, schema validation, save/load and migration.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { hexToRgb565, rgb565ToRgb, quantizeHex, invert565, isHexColor } from '../../../src/studio/project/color.mjs';
import { RAW_GLYPHS, measureText, FIRST_CHAR, LAST_CHAR } from '../../../src/studio/render/font5x8.mjs';
import { createProject, createComponent, validateProject, migrate, TYPE_NAMES, SCHEMA_VERSION } from '../../../src/studio/project/schema.mjs';
import { serializeProject, parseProject, ProjectError, encodeRgb565, decodeRgb565 } from '../../../src/studio/project/serialize.mjs';
import { blankProject, rgbDemoProject } from '../../../tools/studio/make-examples.mjs';

const read = f => readFileSync(new URL(`../../../examples/${f}`, import.meta.url), 'utf8');

// #region RGB565
test('RGB565: primaries, extremes and mid-grey match a hand-computed table', () => {
  const table = { '#000000': 0x0000, '#ffffff': 0xFFFF, '#ff0000': 0xF800, '#00ff00': 0x07E0, '#0000ff': 0x001F, '#808080': 0x8410, '#7f7f7f': 0x7BEF };
  for (const [hex, v] of Object.entries(table)) assert.equal(hexToRgb565(hex), v, hex);
  assert.equal(invert565(0x0000), 0xFFFF);
  assert.equal(invert565(0xF800), 0x07FF);
  assert.throws(() => hexToRgb565('red'), TypeError);
  assert.equal(isHexColor('#12ab9F'), true);
  assert.equal(isHexColor('#12ab9'), false);
});

test('RGB565: round-trip error is at most one quantisation step per channel', () => {
  for (let v = 0; v < 256; v += 5) {
    const hex = '#' + [v, 255 - v, (v * 7) & 255].map(x => x.toString(16).padStart(2, '0')).join('');
    const { r, g, b } = rgb565ToRgb(hexToRgb565(hex));
    const src = [v, 255 - v, (v * 7) & 255];
    assert.ok(Math.abs(r - src[0]) <= 8 && Math.abs(g - src[1]) <= 4 && Math.abs(b - src[2]) <= 8, hex);
    assert.equal(quantizeHex(quantizeHex(hex)), quantizeHex(hex)); // idempotent
  }
});
// #endregion

// #region Font
test('font: 95 glyphs, each 7 rows of 5 pixels; measureText follows the 6-px pitch', () => {
  assert.equal(Object.keys(RAW_GLYPHS).length, LAST_CHAR - FIRST_CHAR + 1);
  for (const [ch, s] of Object.entries(RAW_GLYPHS)) {
    const rows = s.split('/');
    assert.equal(rows.length, 7, ch);
    for (const r of rows) assert.match(r, /^[#.]{5}$/, ch);
  }
  assert.deepEqual(measureText('A'), { w: 5, h: 7 });
  assert.deepEqual(measureText('AB', 2), { w: 22, h: 14 });
  assert.deepEqual(measureText(''), { w: 0, h: 7 });
});
// #endregion

// #region Validation
test('reference projects validate and match their generators byte for byte', () => {
  for (const [file, make] of [['blank.embedlab.json', blankProject], ['rgb-mixer-demo.embedlab.json', rgbDemoProject]]) {
    const p = parseProject(read(file));
    assert.deepEqual(validateProject(p), []);
    assert.equal(serializeProject(make()), read(file), `${file} is stale: run node tools/studio/make-examples.mjs`);
  }
});

test('validator rejects bad colours, duplicate ids, unknown assets and bad bindings', () => {
  const p = createProject();
  const c = createComponent(p, 'rect', 1, 1);
  p.pages[0].components.push(c, { ...structuredClone(c) });
  p.pages[0].components[0].props.fill = 'blue';
  p.pages[0].components.push(createComponent(p, 'image', 0, 0, { props: { asset: 'asset-404' } }));
  p.bindings.push({ id: 'b1', kind: 'setValue', input: 'S1', prop: 'value', target: 'nope' });
  const errs = validateProject(p).join('\n');
  assert.match(errs, /fill: must be #rrggbb/);
  assert.match(errs, /duplicate id/);
  assert.match(errs, /unknown asset "asset-404"/);
  assert.match(errs, /input: one of POT/);
  assert.match(errs, /unknown component "nope"/);
});

test('every component type is created valid at its defaults', () => {
  const p = createProject();
  for (const t of TYPE_NAMES) p.pages[0].components.push(createComponent(p, t, 10, 10));
  assert.deepEqual(validateProject(p), []);
});
// #endregion

// #region Save / load
test('save/load round-trip is exact (deep-equal and byte-equal) and preserves unknown fields', () => {
  const p = rgbDemoProject();
  p.meta.author = 'test'; // extra field the schema does not know
  const text = serializeProject(p);
  const back = parseProject(text);
  assert.deepEqual(back, JSON.parse(JSON.stringify(p)));
  assert.equal(serializeProject(back), text);
  assert.equal(back.meta.author, 'test');
});

test('invalid files are rejected with readable messages and never partially applied', () => {
  assert.throws(() => parseProject('{not json'), ProjectError);
  assert.throws(() => parseProject('{"hello":1}'), /no schemaVersion/);
  assert.throws(() => parseProject(JSON.stringify({ ...createProject(), schemaVersion: SCHEMA_VERSION + 1 })), /supports up to/);
  const bad = createProject(); bad.pages[0].background = '#zzzzzz';
  assert.throws(() => parseProject(JSON.stringify(bad)), err => err instanceof ProjectError && err.problems.length === 1);
  assert.throws(() => serializeProject(bad), /Refusing to save/);
});

test('RGB565 asset base64 round-trip', () => {
  const px = Uint16Array.from([0, 0xFFFF, 0xF800, 0x07E0, 0x001F, 0x1234]);
  assert.deepEqual([...decodeRgb565(encodeRgb565(px))], [...px]);
});
// #endregion

// #region Migration
test('migration v0 (layout prototype scene) -> v1 produces a valid project', () => {
  const v0 = { scene: [
    { id: 'title', type: 'text', x: 6, y: 6, text: 'RGB MIXER', color: '#ffffff' },
    { id: 'sliderR', type: 'slider', x: 10, y: 30, w: 76, h: 8, color: '#ff3b30', value: 0.6 },
    { id: 'swatch', type: 'rect', x: 34, y: 78, w: 28, h: 12, color: '#9a59cc' },
  ] };
  const p = migrate(v0);
  assert.equal(p.schemaVersion, 1);
  assert.deepEqual(validateProject(p), []);
  const [t, s, r] = p.pages[0].components;
  assert.equal(t.props.text, 'RGB MIXER');
  assert.equal(s.props.value, Math.round(0.6 * 1023));
  assert.equal(r.w, 28);
  assert.equal(s.name, 'sliderR');
  assert.equal(parseProject(JSON.stringify(v0)).schemaVersion, 1);
});
// #endregion
