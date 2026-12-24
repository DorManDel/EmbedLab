// EmbedLab project model, schema version 1 (S-1, DEH-28).
// One plain JSON document holds everything a Studio session edits:
//   { format, schemaVersion, meta, board, pages[], assets{}, bindings[] }
// Component order inside a page is the layer order (index 0 = bottom).
// Runtime simulation state (button levels, POT, focus) never lives here.
import { isHexColor } from './color.mjs';
import { measureText } from '../render/font5x8.mjs';

// #region Constants
export const FORMAT = 'embedlab-project';
export const SCHEMA_VERSION = 1;
export const DEFAULT_BOARD = Object.freeze({
  profile: 'pic24fj256ga705-curiosity-oledc',
  display: { width: 96, height: 96, pixelFormat: 'RGB565' },
});
/** Inputs and outputs a binding may reference (DM240016 + simulated RGB LED). */
export const BOARD_INPUTS = Object.freeze(['S1', 'S2', 'POT']);
export const BOARD_LEDS = Object.freeze(['LED1', 'LED2']);
const COORD_MIN = -256, COORD_MAX = 512, SIZE_MAX = 256;
// #endregion

// #region Component types: defaults and editable properties
// `props` lists each property with its kind; the inspector and the validator
// both read this table, so adding a property means editing one place.
export const COMPONENT_TYPES = Object.freeze({
  rect: {
    label: 'Rectangle', size: { w: 24, h: 16 },
    props: { fill: ['color', '#3a7bd5'], stroke: ['color', '#ffffff'], strokeWidth: ['int', 0, 0, 8] },
  },
  line: {
    label: 'Line', size: null, // geometry is x,y -> props.x2,props.y2
    props: { x2: ['coord', 30], y2: ['coord', 0], color: ['color', '#ffffff'] },
  },
  text: {
    label: 'Text', size: null, // size follows the text and scale
    props: { text: ['string', 'TEXT', 0, 40], color: ['color', '#ffffff'], scale: ['int', 1, 1, 4], background: ['color?', null] },
  },
  image: {
    label: 'Image', size: { w: 16, h: 16 },
    props: { asset: ['asset', null] },
  },
  button: {
    label: 'Button', size: { w: 36, h: 14 },
    props: {
      label: ['string', 'OK', 0, 16], fill: ['color', '#3b3f52'], pressedFill: ['color', '#7c6cf0'],
      textColor: ['color', '#ffffff'], stroke: ['color', '#9a9cb0'], pressed: ['bool', false],
    },
  },
  slider: {
    label: 'Slider', size: { w: 60, h: 8 },
    props: {
      value: ['int', 512, 0, 1023], min: ['int', 0, 0, 1023], max: ['int', 1023, 0, 1023],
      track: ['color', '#2b2b33'], fill: ['color', '#4ade80'], focusColor: ['color', '#ffffff'],
      orientation: ['enum', 'horizontal', ['horizontal', 'vertical']],
    },
  },
});
export const TYPE_NAMES = Object.freeze(Object.keys(COMPONENT_TYPES));
// #endregion

// #region Binding kinds (basic definitions only; S-2 simulates them, S-5 exports them)
//   cycleFocus  : input press moves focus through `targets` (component ids)
//   setValue    : POT sets `prop` of `target` (component id) or of the focus of `focusOf`
//   toggleInverse: input press toggles display inverse mode
//   ledFollows  : LED1/LED2 lit while `input` is pressed
//   buttonFollows: on-screen button component shows `input` pressed state
//   rgbLed      : simulated RGB LED colour from three slider values; optional swatch
export const BINDING_KINDS = Object.freeze(['cycleFocus', 'setValue', 'toggleInverse', 'ledFollows', 'buttonFollows', 'rgbLed']);
// #endregion

// #region Factories
/** A new, valid, empty project with one page. */
export function createProject(name = 'Untitled') {
  return {
    format: FORMAT,
    schemaVersion: SCHEMA_VERSION,
    meta: { name: String(name), nextId: 2 },
    board: structuredClone(DEFAULT_BOARD),
    pages: [{ id: 'page-1', name: 'Page 1', background: '#000000', components: [] }],
    assets: {},
    bindings: [],
  };
}

/** Next stable id ("rect-7"); ids are never reused, so they survive save/load. */
export function allocateId(project, prefix) {
  const id = `${prefix}-${project.meta.nextId}`;
  project.meta.nextId += 1;
  return id;
}

/** Component of `type` with defaults, placed at (x,y). Mutates project.meta.nextId. */
export function createComponent(project, type, x = 8, y = 8, overrides = {}) {
  const spec = COMPONENT_TYPES[type];
  if (!spec) throw new TypeError(`Unknown component type: ${type}`);
  const props = {};
  for (const [key, [, def]] of Object.entries(spec.props)) props[key] = def;
  const c = { id: allocateId(project, type), type, name: '', x, y, w: 1, h: 1, visible: true, props };
  c.name = c.id;
  if (spec.size) { c.w = spec.size.w; c.h = spec.size.h; }
  if (type === 'line') { c.props.x2 = x + 30; c.props.y2 = y; }
  Object.assign(c, overrides.top ?? {});
  Object.assign(c.props, overrides.props ?? {});
  return normalizeComponent(c);
}

/** Keeps derived geometry consistent: text size from content, line bbox from endpoints. */
export function normalizeComponent(c) {
  if (c.type === 'text') {
    const m = measureText(c.props.text, c.props.scale);
    c.w = Math.max(1, m.w); c.h = Math.max(1, m.h);
  } else if (c.type === 'line') {
    c.w = Math.abs(c.props.x2 - c.x) + 1;
    c.h = Math.abs(c.props.y2 - c.y) + 1;
  }
  return c;
}

/** Axis-aligned bounding box in display pixels (inclusive start, exclusive end). */
export function componentBounds(c) {
  if (c.type === 'line') {
    const x0 = Math.min(c.x, c.props.x2), y0 = Math.min(c.y, c.props.y2);
    return { x: x0, y: y0, w: Math.abs(c.props.x2 - c.x) + 1, h: Math.abs(c.props.y2 - c.y) + 1 };
  }
  return { x: c.x, y: c.y, w: c.w, h: c.h };
}
// #endregion

// #region Validation
const isInt = v => Number.isInteger(v);

/** Returns a list of human-readable problems; empty list = valid. Never throws. */
export function validateProject(p) {
  const errors = [];
  const err = (path, msg) => errors.push(`${path}: ${msg}`);
  if (!p || typeof p !== 'object') return ['project: not an object'];
  if (p.format !== FORMAT) err('format', `expected "${FORMAT}"`);
  if (p.schemaVersion !== SCHEMA_VERSION) err('schemaVersion', `expected ${SCHEMA_VERSION}, got ${p.schemaVersion}`);
  if (!p.meta || typeof p.meta.name !== 'string') err('meta.name', 'missing');
  if (!p.meta || !isInt(p.meta.nextId) || p.meta.nextId < 1) err('meta.nextId', 'must be a positive integer');
  const d = p.board?.display;
  if (!d || d.width !== 96 || d.height !== 96 || d.pixelFormat !== 'RGB565') err('board.display', 'only the 96x96 RGB565 OLED C profile is supported in S-1');
  if (!Array.isArray(p.pages) || p.pages.length === 0) { err('pages', 'at least one page is required'); return errors; }
  if (!p.assets || typeof p.assets !== 'object' || Array.isArray(p.assets)) err('assets', 'must be an object');
  if (!Array.isArray(p.bindings)) err('bindings', 'must be an array');

  const ids = new Set();
  const seen = (id, path) => { if (ids.has(id)) err(path, `duplicate id "${id}"`); ids.add(id); };
  p.pages.forEach((page, pi) => {
    const pp = `pages[${pi}]`;
    if (typeof page.id !== 'string' || !page.id) err(`${pp}.id`, 'missing'); else seen(page.id, `${pp}.id`);
    if (typeof page.name !== 'string') err(`${pp}.name`, 'missing');
    if (!isHexColor(page.background)) err(`${pp}.background`, 'must be #rrggbb');
    if (!Array.isArray(page.components)) { err(`${pp}.components`, 'must be an array'); return; }
    page.components.forEach((c, ci) => validateComponent(c, `${pp}.components[${ci}]`, p, err, seen));
  });
  for (const [aid, a] of Object.entries(p.assets ?? {})) {
    const ap = `assets.${aid}`;
    if (!isInt(a.width) || !isInt(a.height) || a.width < 1 || a.height < 1 || a.width > 96 || a.height > 96) err(ap, 'width/height must be 1..96');
    if (a.format !== 'rgb565-base64' || typeof a.data !== 'string') err(ap, 'format must be rgb565-base64 with string data');
    else if (base64Length(a.data) !== a.width * a.height * 2) err(ap, 'data length does not match width*height*2');
  }
  (p.bindings ?? []).forEach((b, bi) => validateBinding(b, `bindings[${bi}]`, p, err, seen));
  return errors;
}

function validateComponent(c, path, p, err, seen) {
  const spec = COMPONENT_TYPES[c?.type];
  if (!spec) { err(path, `unknown type "${c?.type}"`); return; }
  if (typeof c.id !== 'string' || !c.id) err(`${path}.id`, 'missing'); else seen(c.id, `${path}.id`);
  if (typeof c.name !== 'string') err(`${path}.name`, 'missing');
  for (const k of ['x', 'y']) if (!isInt(c[k]) || c[k] < COORD_MIN || c[k] > COORD_MAX) err(`${path}.${k}`, `integer ${COORD_MIN}..${COORD_MAX}`);
  for (const k of ['w', 'h']) if (!isInt(c[k]) || c[k] < 1 || c[k] > SIZE_MAX) err(`${path}.${k}`, `integer 1..${SIZE_MAX}`);
  if (typeof c.visible !== 'boolean') err(`${path}.visible`, 'boolean');
  if (!c.props || typeof c.props !== 'object') { err(`${path}.props`, 'missing'); return; }
  for (const [key, [kind, , a, b]] of Object.entries(spec.props)) {
    const v = c.props[key], kp = `${path}.props.${key}`;
    if (kind === 'color' && !isHexColor(v)) err(kp, 'must be #rrggbb');
    if (kind === 'color?' && v !== null && !isHexColor(v)) err(kp, 'must be #rrggbb or null');
    if (kind === 'int' && (!isInt(v) || v < a || v > b)) err(kp, `integer ${a}..${b}`);
    if (kind === 'coord' && (!isInt(v) || v < COORD_MIN || v > COORD_MAX)) err(kp, 'integer coordinate');
    if (kind === 'string' && (typeof v !== 'string' || v.length > b)) err(kp, `string up to ${b} chars`);
    if (kind === 'bool' && typeof v !== 'boolean') err(kp, 'boolean');
    if (kind === 'enum' && !a.includes(v)) err(kp, `one of ${a.join(', ')}`);
    if (kind === 'asset' && v !== null && !(p.assets && v in p.assets)) err(kp, `unknown asset "${v}"`);
  }
  if (c.type === 'slider' && c.props.min >= c.props.max) err(`${path}.props`, 'min must be < max');
}

function validateBinding(b, path, p, err, seen) {
  if (!BINDING_KINDS.includes(b?.kind)) { err(path, `unknown kind "${b?.kind}"`); return; }
  if (typeof b.id !== 'string' || !b.id) err(`${path}.id`, 'missing'); else seen(b.id, `${path}.id`);
  const comps = new Map(p.pages.flatMap(pg => (pg.components ?? []).map(c => [c.id, c])));
  const needInput = (allowed) => { if (!allowed.includes(b.input)) err(`${path}.input`, `one of ${allowed.join(', ')}`); };
  const needComp = (id, key, type) => {
    const c = comps.get(id);
    if (!c) err(`${path}.${key}`, `unknown component "${id}"`);
    else if (type && c.type !== type) err(`${path}.${key}`, `must be a ${type}`);
  };
  switch (b.kind) {
    case 'cycleFocus':
      needInput(['S1', 'S2']);
      if (!Array.isArray(b.targets) || b.targets.length === 0) err(`${path}.targets`, 'non-empty array');
      else b.targets.forEach((t, i) => needComp(t, `targets[${i}]`));
      break;
    case 'setValue':
      needInput(['POT']);
      if (typeof b.prop !== 'string') err(`${path}.prop`, 'missing');
      if (b.focusOf !== undefined) {
        if (!p.bindings.some(o => o.id === b.focusOf && o.kind === 'cycleFocus')) err(`${path}.focusOf`, 'must name a cycleFocus binding');
      } else needComp(b.target, 'target');
      break;
    case 'toggleInverse': needInput(['S1', 'S2']); break;
    case 'ledFollows':
      needInput(['S1', 'S2']);
      if (!BOARD_LEDS.includes(b.led)) err(`${path}.led`, `one of ${BOARD_LEDS.join(', ')}`);
      break;
    case 'buttonFollows': needInput(['S1', 'S2']); needComp(b.target, 'target', 'button'); break;
    case 'rgbLed':
      for (const ch of ['r', 'g', 'b']) needComp(b[ch], ch, 'slider');
      if (b.swatch !== undefined) needComp(b.swatch, 'swatch', 'rect');
      break;
  }
}

/** Decoded byte length of a base64 string without decoding it. */
function base64Length(s) {
  const pad = s.endsWith('==') ? 2 : s.endsWith('=') ? 1 : 0;
  return Math.floor(s.length / 4) * 3 - pad;
}
// #endregion

// #region Migration
// Each entry upgrades a document by exactly one version. Version 0 is the
// layout prototype's flat `scene` array (docs/prototypes/ui-first-slice.html).
const MIGRATIONS = {
  0: doc => {
    const project = createProject(doc.name ?? 'Migrated prototype');
    const page = project.pages[0];
    for (const n of doc.scene ?? []) {
      const type = n.type === 'rect' ? 'rect' : n.type === 'text' ? 'text' : n.type === 'slider' ? 'slider' : null;
      if (!type) continue;
      const props = type === 'rect' ? { fill: n.color } : type === 'text' ? { text: n.text, color: n.color }
        : { fill: n.color, value: Math.round((n.value ?? 0.5) * 1023) };
      const c = createComponent(project, type, n.x, n.y, { top: { name: n.id, ...(n.w ? { w: n.w, h: n.h } : {}) }, props });
      page.components.push(c);
    }
    return project;
  },
};

/** Detects the version of a parsed document (0 = prototype scene). */
export function detectVersion(doc) {
  if (doc && Array.isArray(doc.scene) && doc.schemaVersion === undefined) return 0;
  return doc?.schemaVersion;
}

/** Upgrades `doc` to SCHEMA_VERSION; throws for unknown or future versions. */
export function migrate(doc) {
  let v = detectVersion(doc), out = doc;
  if (!Number.isInteger(v)) throw new Error('Not an EmbedLab project (no schemaVersion)');
  if (v > SCHEMA_VERSION) throw new Error(`Project uses schema ${v}; this Studio supports up to ${SCHEMA_VERSION}`);
  while (v < SCHEMA_VERSION) {
    if (!MIGRATIONS[v]) throw new Error(`No migration from schema ${v}`);
    out = MIGRATIONS[v](out); v += 1;
  }
  return out;
}
// #endregion
