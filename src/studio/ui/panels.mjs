// Side panels of the Studio (S-2): palette, pages, layers, inspector, draw list,
// C preview and performance. Each render function is idempotent and cheap; the
// inspector keeps the focused field untouched so typing is never interrupted.
import { COMPONENT_TYPES, TYPE_NAMES } from '../project/schema.mjs';
import { hexToRgb565, rgb565Literal, quantizeHex, isHexColor } from '../project/color.mjs';
import { WINDOW_OVERHEAD_BYTES, SPI_HZ_INFERRED } from '../render/metrics.mjs';

// #region Small DOM helpers
export const $ = id => document.getElementById(id);
function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else if (v === true) el.setAttribute(k, '');
    else if (v !== false && v !== null && v !== undefined) el.setAttribute(k, v);
  }
  for (const kid of kids.flat()) if (kid !== null && kid !== undefined) el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  return el;
}
const ICONS = { rect: '▭', line: '╱', text: 'T', image: '▣', button: '◉', slider: '═' };
const fmt = n => n.toLocaleString('en-US');
// #endregion

// #region Palette
export function renderPalette(root, { onAdd }) {
  root.replaceChildren(...TYPE_NAMES.map(t => h('button', { 'data-add': t, onclick: () => onAdd(t), 'aria-label': `Add ${COMPONENT_TYPES[t].label}` },
    `${ICONS[t]} ${COMPONENT_TYPES[t].label}`)));
}
// #endregion

// #region Pages
export function renderPages(root, editor, { renaming, onRenameDone }) {
  root.replaceChildren(...editor.project.pages.map((pg, i) => {
    const sel = pg.id === editor.pageId;
    if (renaming === pg.id) {
      const input = h('input', { type: 'text', value: pg.name, 'aria-label': 'Page name', 'data-rename': pg.id });
      input.addEventListener('keydown', e => { if (e.key === 'Enter') onRenameDone(pg.id, input.value); if (e.key === 'Escape') onRenameDone(null); });
      input.addEventListener('blur', () => onRenameDone(pg.id, input.value));
      queueMicrotask(() => { input.focus(); input.select(); });
      return h('li', { class: 'sel' }, input);
    }
    return h('li', { class: sel ? 'sel' : '', tabindex: 0, 'data-page': pg.id, role: 'button', 'aria-current': sel ? 'page' : null,
      onclick: () => editor.setPage(pg.id), onkeydown: e => { if (e.key === 'Enter') editor.setPage(pg.id); } },
      h('span', { class: 'name' }, `${String(i + 1).padStart(2, '0')} ${pg.name}`), h('small', {}, `${pg.components.length}`));
  }));
}
// #endregion

// #region Layers (top layer first)
export function renderLayers(root, editor) {
  const comps = editor.page.components;
  if (!comps.length) { root.replaceChildren(h('li', { class: 'muted' }, 'Empty page: add a component')); return; }
  root.replaceChildren(...[...comps].reverse().map(c => h('li', {
    class: editor.selection.includes(c.id) ? 'sel' : '', tabindex: 0, role: 'button', 'data-layer': c.id,
    onclick: e => editor.select(e.shiftKey ? [...editor.selection, c.id] : [c.id]),
    onkeydown: e => { if (e.key === 'Enter') editor.select([c.id]); },
  },
  h('button', { 'aria-label': c.visible ? `Hide ${c.name}` : `Show ${c.name}`, title: 'Visibility',
    onclick: e => { e.stopPropagation(); editor.update(c.id, { visible: !c.visible }, c.visible ? 'Hide' : 'Show'); } }, c.visible ? '👁' : '–'),
  h('span', { class: 'name' }, `${ICONS[c.type]} ${c.name}`), h('small', {}, c.type))));
}
// #endregion

// #region Inspector
let inspectorKey = '';
/** Builds the inspector for the selection (or the page when nothing is selected). */
export function renderInspector(root, editor, { onImportImage }) {
  const sel = editor.selection.length === 1 ? editor.component(editor.selection[0]) : null;
  const key = sel ? `c:${sel.id}:${sel.type}:${Object.keys(editor.project.assets).length}` : `p:${editor.pageId}:${editor.page.name}:${editor.page.background}:${editor.selection.length}`;
  if (key === inspectorKey && root.childElementCount) { syncValues(root, editor, sel); return; }
  inspectorKey = key;
  if (editor.selection.length > 1) { root.replaceChildren(h('p', { class: 'muted' }, `${editor.selection.length} components selected: move with drag or arrow keys, Duplicate or Delete.`)); return; }
  if (!sel) { root.replaceChildren(...pageFields(editor)); return; }
  const spec = COMPONENT_TYPES[sel.type];
  const resizable = spec.size !== null && sel.type !== 'image';
  const num = (label, field, disabled) => h('label', {}, label, h('input', { type: 'number', step: 1, 'data-f': field, disabled, 'aria-label': label }));
  const geom = sel.type === 'line'
    ? h('div', { class: 'grid2' }, num('x1', 'x'), num('y1', 'y'), num('x2', 'props.x2'), num('y2', 'props.y2'))
    : h('div', { class: 'grid2' }, num('X', 'x'), num('Y', 'y'), num('W', 'w', !resizable), num('H', 'h', !resizable));
  const nodes = [
    field('Name', h('input', { type: 'text', 'data-f': 'name', 'aria-label': 'Name' })),
    field('Type', h('span', {}, `${spec.label} `, h('span', { class: 'muted' }, sel.id))),
    geom,
    resizable || sel.type === 'line' ? null : h('p', { class: 'note' }, sel.type === 'text' ? 'Text size follows the text and scale.' : 'Image size follows the image.'),
    field('Visible', h('input', { type: 'checkbox', 'data-f': 'visible', 'aria-label': 'Visible' })),
  ];
  for (const [prop, def] of Object.entries(spec.props)) {
    if (prop === 'x2' || prop === 'y2') continue;
    nodes.push(propField(prop, def, editor, sel, onImportImage));
  }
  root.replaceChildren(...nodes);
  bindInputs(root, editor);
  syncValues(root, editor, sel);
}

function field(label, ...input) { return h('div', { class: 'field' }, h('span', { class: 'muted' }, label), ...input); }

function propField(prop, [kind, , a, b], editor, sel, onImportImage) {
  const f = `props.${prop}`;
  const label = prop.replace(/([A-Z])/g, ' $1').replace(/^./, c => c.toUpperCase());
  if (kind === 'color' || kind === 'color?') {
    const pair = h('div', { class: 'pair' },
      h('input', { type: 'color', 'data-f': f, 'aria-label': `${label} colour` }),
      h('input', { type: 'text', 'data-f': f, 'data-hex': 1, spellcheck: 'false', 'aria-label': `${label} hex`, placeholder: kind === 'color?' ? 'none' : '' }),
      h('span', { class: 'tag', 'data-565': f, title: 'RGB565 value the OLED receives' }));
    return field(label, pair);
  }
  if (kind === 'int' && prop === 'value') return field(label, h('div', { class: 'pair' },
    h('input', { type: 'range', min: a, max: b, 'data-f': f, 'aria-label': label }), h('input', { type: 'number', min: a, max: b, 'data-f': f, style: 'width:70px', 'aria-label': `${label} number` })));
  if (kind === 'int') return field(label, h('input', { type: 'number', min: a, max: b, step: 1, 'data-f': f, 'aria-label': label }));
  if (kind === 'string') return field(label, h('input', { type: 'text', maxlength: b, 'data-f': f, 'aria-label': label }));
  if (kind === 'bool') return field(label, h('input', { type: 'checkbox', 'data-f': f, 'aria-label': label }));
  if (kind === 'enum') return field(label, h('select', { 'data-f': f, 'aria-label': label }, ...a.map(v => h('option', { value: v }, v))));
  if (kind === 'asset') {
    const assets = Object.entries(editor.project.assets);
    return field('Image', h('div', { class: 'pair' },
      h('select', { 'data-f': f, 'aria-label': 'Image asset' }, h('option', { value: '' }, '— none —'), ...assets.map(([id, as]) => h('option', { value: id }, `${as.name} (${as.width}×${as.height})`))),
      h('button', { onclick: () => onImportImage(sel.id) }, 'Import…')));
  }
  return null;
}

function pageFields(editor) {
  const pg = editor.page;
  const nodes = [
    h('p', { class: 'muted', style: 'margin:0 0 6px' }, 'No component selected: page properties.'),
    field('Page', h('span', {}, pg.name)),
    field('Background', h('div', { class: 'pair' },
      h('input', { type: 'color', value: pg.background, 'aria-label': 'Page background', onchange: e => editor.setPageBackground(pg.id, e.target.value) }),
      h('span', { class: 'tag' }, rgb565Literal(hexToRgb565(pg.background))))),
    h('p', { class: 'note' }, 'Shortcuts: arrows nudge (Shift = 8 px) · Del delete · Ctrl+D duplicate · Ctrl+Z / Ctrl+Shift+Z undo/redo · [ ] cycle selection · Ctrl+S save'),
  ];
  return nodes;
}

const getPath = (c, f) => f.split('.').reduce((o, k) => o?.[k], c);
function patchFor(f, value) {
  if (f.startsWith('props.')) return { props: { [f.slice(6)]: value } };
  return { [f]: value };
}

function bindInputs(root, editor) {
  for (const el of root.querySelectorAll('[data-f]')) {
    const f = el.dataset.f, id = () => editor.selection[0];
    const read = () => el.type === 'checkbox' ? el.checked : el.type === 'number' || el.type === 'range' ? Number(el.value)
      : el.tagName === 'SELECT' && f === 'props.asset' ? (el.value || null) : el.value;
    const live = el.type === 'color' || el.type === 'range' || (el.type === 'text' && !el.dataset.hex);
    if (live) {
      el.addEventListener('input', () => editor.updateLive(id(), patchFor(f, read())));
      el.addEventListener('change', () => editor.commitGesture(`Edit ${f.replace('props.', '')}`));
      el.addEventListener('blur', () => editor.commitGesture(`Edit ${f.replace('props.', '')}`));
    } else {
      el.addEventListener('change', () => {
        let v = read();
        if (el.dataset.hex) { v = v.trim(); if (v === '' ) v = null; else { if (!v.startsWith('#')) v = '#' + v; if (!isHexColor(v)) { syncValues(root, editor, editor.component(id())); return; } } }
        editor.update(id(), patchFor(f, v), `Edit ${f.replace('props.', '')}`);
      });
    }
  }
}

function syncValues(root, editor, c) {
  if (!c) return;
  for (const el of root.querySelectorAll('[data-f]')) {
    if (el === document.activeElement && el.type !== 'range') continue;
    const v = getPath(c, el.dataset.f);
    if (el.type === 'checkbox') el.checked = !!v;
    else if (el.type === 'color') el.value = v ?? '#000000';
    else if (el.tagName === 'SELECT') el.value = v ?? '';
    else el.value = v ?? '';
  }
  for (const tag of root.querySelectorAll('[data-565]')) {
    const v = getPath(c, tag.dataset['565']);
    tag.textContent = v ? rgb565Literal(hexToRgb565(v)) : '—';
    tag.title = v ? `RGB565 ${rgb565Literal(hexToRgb565(v))} → shows as ${quantizeHex(v)}` : 'transparent';
  }
}
// #endregion

// #region Draw list table and C preview
export function renderOps(root, list, project, { onHover, onPick, perOp }) {
  const nameOf = src => src === 'page' ? 'page bg' : project.pages.flatMap(p => p.components).find(c => c.id === src)?.name ?? src;
  const args = op => op.op === 'fill' ? `${op.x},${op.y} ${op.w}×${op.h} ${rgb565Literal(op.color)}`
    : op.op === 'line' ? `${op.x1},${op.y1}→${op.x2},${op.y2} ${rgb565Literal(op.color)}`
    : op.op === 'text' ? `${op.x},${op.y} "${op.text}" ×${op.scale}${op.bg === null ? '' : ' opaque'}`
    : `${op.x},${op.y} ${op.w}×${op.h} ${op.asset}`;
  const rows = list.ops.map((op, i) => h('tr', {
    onmouseenter: () => onHover(op), onmouseleave: () => onHover(null), onclick: () => onPick(op.src),
  }, h('td', {}, i), h('td', {}, op.op), h('td', {}, nameOf(op.src)), h('td', {}, args(op)), h('td', {}, `${perOp[i].payload} B`)));
  root.replaceChildren(h('table', { class: 'ops' },
    h('thead', {}, h('tr', {}, h('th', {}, '#'), h('th', {}, 'op'), h('th', {}, 'component'), h('th', {}, 'args'), h('th', {}, 'bytes'))),
    h('tbody', {}, ...rows)));
}

export function cPreview(list, page) {
  const fn = `ui_page_${page.name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'page'}_draw`;
  const lines = list.ops.map(op => {
    const c = rgb565Literal(op.color ?? 0);
    if (op.op === 'fill') return `    el_fill_rect(${op.x}, ${op.y}, ${op.w}, ${op.h}, ${c});`;
    if (op.op === 'line') return `    el_line(${op.x1}, ${op.y1}, ${op.x2}, ${op.y2}, ${c});`;
    if (op.op === 'text') return `    el_text(${op.x}, ${op.y}, ${op.scale}, "${op.text.replace(/["\\]/g, '\\$&')}", ${c}${op.bg === null ? '' : `, ${rgb565Literal(op.bg)}`});`;
    return `    el_blit(${op.x}, ${op.y}, ${op.w}, ${op.h}, ${op.asset.replace('-', '_')});`;
  });
  return `/* PREVIEW ONLY: not generated or compiled yet (C export is S-4). */\n#include "el_gfx.h"\n\nvoid ${fn}(void) {\n${lines.join('\n')}\n}\n`;
}
// #endregion

// #region Performance panel
export function renderPerf(root, { metrics, memory, compare, runMode, showDirty, onToggleDirty }) {
  const m = metrics;
  const row = (k, v) => [h('span', {}, k), h('b', {}, v)];
  const nodes = [
    h('div', { class: 'metrics' },
      ...row('Draw ops', fmt(m.ops)),
      ...row('Address windows', fmt(m.windows)),
      ...row('Pixel payload', `${fmt(m.payloadBytes)} B`),
      ...row('Protocol overhead', `${fmt(m.overheadBytes)} B`),
      ...row('SPI transfer (full redraw)', `${fmt(m.spiBytes)} B`),
      ...row(`Time @ ${SPI_HZ_INFERRED / 1e6} MHz`, `≥ ${m.spiMs.toFixed(1)} ms`)),
    h('p', { class: 'note' }, `Payload = 2 B per written pixel. Overhead = ${WINDOW_OVERHEAD_BYTES} B per SSD1351 window (0x15+2, 0x75+2, 0x5C). SPI clock 2 MHz is `, h('b', {}, 'inferred'), ' from the course configuration, not measured. Times are lower bounds (CS/DC toggles and MCU time ignored).'),
    h('h3', { class: 'muted', style: 'font-size:11px;margin:10px 0 4px;text-transform:uppercase' }, 'Memory (pixel storage in SRAM)'),
    h('div', { class: 'metrics' }, ...memory.strategies.flatMap(s => row(s.label, `${fmt(s.bytes)} B`)),
      ...row('SRAM on PIC24FJ256GA705', `${fmt(memory.sramBytes)} B`),
      ...row('Flash: font table', `${fmt(memory.flash.fontTableBytes)} B`),
      ...row('Flash: image assets', `${fmt(memory.flash.assetBytes)} B`)),
    h('p', { class: 'note' }, `Direct drawing is the approved PIC24 strategy. Code size: ${memory.flash.note}.`),
  ];
  if (runMode) {
    nodes.push(h('h3', { class: 'muted', style: 'font-size:11px;margin:10px 0 4px;text-transform:uppercase' }, 'Last input: full vs changed region ', h('span', { class: 'tag sim' }, 'simulated')));
    if (compare?.changed) {
      const pct = compare.full.spiBytes ? Math.round(100 * compare.changed.spiBytes / compare.full.spiBytes) : 0;
      nodes.push(h('div', { class: 'metrics' },
        ...row('Full redraw', `${fmt(compare.full.spiBytes)} B · ${compare.full.spiMs.toFixed(1)} ms`),
        ...row('Changed regions only', `${fmt(compare.changed.spiBytes)} B · ${compare.changed.spiMs.toFixed(1)} ms`),
        ...row('Ratio', `${pct}%`),
        ...row('Changed components', compare.changedIds.join(', ') || 'none'),
        ...row('Dirty rects', String(compare.dirtyRects.length))),
        h('label', { class: 'note', style: 'display:flex;gap:6px;align-items:center' }, h('input', { type: 'checkbox', checked: showDirty, onchange: e => onToggleDirty(e.target.checked) }), 'Show dirty rects on the display'),
        h('p', { class: 'note' }, 'Comparison computed from two draw lists. Changed-region rendering is not implemented or tested on hardware.'));
    } else nodes.push(h('p', { class: 'note' }, 'Press S1/S2 or move the POT to compare a full redraw with redrawing only what changed.'));
  }
  nodes.push(h('p', { class: 'note' }, 'Next: ', h('span', { class: 'tag', title: 'Planned: explains each cost (DEH-58)' }, 'Mechanics Library (planned)'), ' → ',
    h('span', { class: 'tag', title: 'Planned: safe reversible optimisations (DEH-58)' }, 'Optimization Lab (planned)')));
  root.replaceChildren(...nodes);
}
// #endregion
