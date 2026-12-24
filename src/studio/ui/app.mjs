// EmbedLab Studio app wiring (S-2, DEH-52).
// Owns the Editor (project + undo), the Run-mode simulation state and the UI
// state (mode, zoom, open sheet). Every change schedules one render on the next
// animation frame: draw list -> raster -> canvas + panels.
import { Editor } from '../project/editor.mjs';
import { createProject } from '../project/schema.mjs';
import { serializeProject, parseProject, encodeRgb565 } from '../project/serialize.mjs';
import { rgb565 } from '../../core.mjs';
import { createSimulation, simInput, simOverrides } from '../project/simulate.mjs';
import { buildDrawList } from '../render/drawlist.mjs';
import { rasterize } from '../render/raster.mjs';
import { frameMetrics, memoryModel, compareRedraw } from '../render/metrics.mjs';
import { Stage } from './stage.mjs';
import { $, renderPalette, renderPages, renderLayers, renderInspector, renderOps, cPreview, renderPerf } from './panels.mjs';

// #region State
const AUTOSAVE_KEY = 'embedlab.studio.autosave.v1';
const ui = { mode: 'design', renaming: null, highlight: null, showDirty: true, tab: 'ops', compare: null, imageTarget: null };
let sim = null;
const editor = new Editor(loadAutosave() ?? createProject('My first UI'));
window.__studio = { editor, ui, get sim() { return sim; } }; // handle for tests and debugging
// #endregion

// #region Persistence
function loadAutosave() {
  try {
    const text = localStorage.getItem(AUTOSAVE_KEY);
    return text ? parseProject(text) : null;
  } catch { return null; }
}
function hasAutosave() { try { return !!localStorage.getItem(AUTOSAVE_KEY); } catch { return false; } }
function autosave() {
  try { localStorage.setItem(AUTOSAVE_KEY, serializeProject(editor.project)); } catch { /* storage unavailable: ignore */ }
}
function slug(name) { return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'project'; }

/** Save: download a canonical .embedlab.json file. */
function saveFile() {
  let text;
  try { text = serializeProject(editor.project); } catch (e) { return status(e.message, 'err'); }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  a.download = `${slug(editor.project.meta.name)}.embedlab.json`;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  status(`Saved ${a.download} (${text.length.toLocaleString()} bytes)`, 'ok');
}
/** Open: parse, migrate and validate before replacing anything. */
function openText(text, label) {
  try {
    const project = parseProject(text);
    setMode('design');
    editor.replaceProject(project, label);
    status(`Opened ${label}`, 'ok');
  } catch (e) { status(`Could not open ${label}: ${e.message.split('\n')[0]}`, 'err'); console.warn(e); }
}
// #endregion

// #region Status bar
function status(text, kind = '') { const m = $('msg'); m.textContent = text; m.className = kind; }
// #endregion

// #region Stage
const stage = new Stage($('screen'), editor, {
  isDesign: () => ui.mode === 'design',
  onCursor: p => { $('cursor').textContent = p ? `x ${p.x}, y ${p.y}` : ''; },
  onStatus: t => status(t),
});
window.__studio.stage = stage;
function fitZoom() {
  const main = document.querySelector('main.stage');
  const small = window.innerWidth < 700;
  const w = main.clientWidth - (small ? 40 : 60), hgt = main.clientHeight - (small ? 120 : 140);
  stage.fit(w, Math.max(hgt, 192));
  $('zoomLabel').textContent = `${stage.zoom}×`;
}
// #endregion

// #region Render
let frame = 0;
function scheduleRender() { if (!frame) frame = requestAnimationFrame(render); }
function render() {
  frame = 0;
  const project = editor.project, page = editor.page;
  const run = ui.mode === 'run';
  const list = buildDrawList(project, page.id, { overrides: run ? simOverrides(project, sim) : {} });
  const { pixels } = rasterize(list, project);
  const metrics = frameMetrics(list);
  stage.render({ pixels, inverse: run && sim.inverse, highlight: ui.highlight, dirtyRects: run && ui.showDirty ? ui.compare?.dirtyRects ?? [] : [] });

  // toolbar
  if (document.activeElement !== $('projectName')) $('projectName').value = project.meta.name;
  $('undo').disabled = !editor.canUndo; $('redo').disabled = !editor.canRedo;
  $('undo').title = editor.canUndo ? `Undo ${editor.historyLabels[editor.historyCursor]} (Ctrl+Z)` : 'Nothing to undo';
  $('zoomLabel').textContent = `${stage.zoom}×`;
  for (const b of ['lyTop', 'lyUp', 'lyDown', 'lyBottom']) $(b).disabled = editor.selection.length !== 1 || run;
  $('dupBtn').disabled = $('delBtn').disabled = !editor.selection.length || run;
  $('pageDel').disabled = project.pages.length <= 1 || run;
  for (const b of document.querySelectorAll('#palette button')) b.disabled = run;

  // panels
  renderPages($('pages'), editor, { renaming: ui.renaming, onRenameDone });
  renderLayers($('layers'), editor);
  renderInspector($('inspector'), editor, { onImportImage: id => { ui.imageTarget = id; $('imageFile').click(); } });
  renderOps($('opsView'), list, project, { perOp: metrics.perOp, onHover: op => { ui.highlight = op ? (op.op === 'fill' ? op : op.clip) : null; scheduleRender(); }, onPick: src => { if (src !== 'page' && !run) editor.select([src]); } });
  $('cCode').textContent = cPreview(list, page);
  renderPerf($('perf'), { metrics, memory: memoryModel(project), compare: ui.compare, runMode: run, showDirty: ui.showDirty, onToggleDirty: v => { ui.showDirty = v; scheduleRender(); } });

  // board outputs
  $('led1').classList.toggle('on', run && sim.leds.LED1);
  $('led2').classList.toggle('on', run && sim.leds.LED2);
  $('rgbLed').style.background = run && sim.rgb ? `rgb(${sim.rgb.r},${sim.rgb.g},${sim.rgb.b})` : '#222';
  $('rgbLed').title = run && sim.rgb ? `Simulated RGB LED: ${sim.rgb.r}, ${sim.rgb.g}, ${sim.rgb.b}` : 'RGB LED (simulated in Run mode)';
  const sel = editor.selection.map(id => editor.component(id)).filter(Boolean);
  $('selInfo').textContent = sel.length === 1 ? `${sel[0].name} · ${sel[0].x},${sel[0].y} · ${sel[0].w}×${sel[0].h}` : sel.length ? `${sel.length} selected` : `${page.name} · ${page.components.length} components`;
}
editor.onChange(reason => {
  if (reason !== 'gesture' && reason !== 'select') autosave();
  if (reason === 'page' && ui.mode === 'run') { ui.compare = null; }
  scheduleRender();
});
// #endregion

// #region Modes
function setMode(mode) {
  ui.mode = mode;
  document.body.classList.toggle('mode-run', mode === 'run');
  document.body.classList.toggle('mode-design', mode === 'design');
  $('modeDesign').setAttribute('aria-pressed', String(mode === 'design'));
  $('modeRun').setAttribute('aria-pressed', String(mode === 'run'));
  $('modeHint').innerHTML = mode === 'run'
    ? '<span class="tag sim">SIMULATED</span> Run mode: S1 / S2 / POT drive the bindings; not hardware-verified'
    : 'Design mode · switch to <b>Run</b> to use S1 / S2 / POT';
  if (mode === 'run') { editor.cancelGesture(); editor.select([]); sim = createSimulation(editor.project); syncPot(); ui.compare = null; }
  scheduleRender();
}
function syncPot() { $('pot').value = sim?.inputs.POT ?? 512; $('potVal').textContent = $('pot').value; }
/** One simulated board input; records the before/after comparison for the Performance panel. */
function boardInput(input, value) {
  if (ui.mode !== 'run') { status('Switch to Run mode to use the board inputs'); return; }
  if (sim.inputs[input] === value) return; // no level change (e.g. pointerup after cancel)
  const before = buildDrawList(editor.project, editor.pageId, { overrides: simOverrides(editor.project, sim) });
  sim = simInput(editor.project, sim, input, value);
  const after = buildDrawList(editor.project, editor.pageId, { overrides: simOverrides(editor.project, sim) });
  const cmp = compareRedraw(before, after);
  if (cmp.changedIds.length || input !== 'POT') ui.compare = cmp;
  scheduleRender();
}
// #endregion

// #region Wiring: toolbar
$('modeDesign').onclick = () => setMode('design');
$('modeRun').onclick = () => setMode('run');
$('undo').onclick = () => editor.undo();
$('redo').onclick = () => editor.redo();
$('zoomIn').onclick = () => { stage.stepZoom(1); scheduleRender(); };
$('zoomOut').onclick = () => { stage.stepZoom(-1); scheduleRender(); };
$('zoomFit').onclick = () => { fitZoom(); scheduleRender(); };
$('gridToggle').onclick = e => { stage.grid = !stage.grid; e.currentTarget.setAttribute('aria-pressed', String(stage.grid)); stage.draw(); };
$('snap').onchange = e => { stage.snap = Number(e.target.value); status(`Snap ${stage.snap} px`); };
$('projectName').onchange = e => { const name = e.target.value.trim().slice(0, 60); if (name) editor.commit('Rename project', d => { d.meta.name = name; }); };
$('saveBtn').onclick = saveFile;
$('openBtn').onclick = () => $('openFile').click();
$('openFile').onchange = async e => { const f = e.target.files[0]; if (f) openText(await f.text(), f.name); e.target.value = ''; };
$('newBtn').onclick = () => { setMode('design'); editor.replaceProject(createProject('Untitled'), 'New project'); status('New blank project (Undo restores the previous one)'); };
$('examples').onchange = async e => {
  const url = e.target.value; e.target.value = '';
  if (!url) return;
  try { const res = await fetch(url); if (!res.ok) throw new Error(res.statusText); openText(await res.text(), url.split('/').pop()); }
  catch (err) { status(`Example not available (${err.message}). Serve the repo over HTTP.`, 'err'); }
};
// #endregion

// #region Wiring: palette, pages, layers
renderPalette($('palette'), { onAdd: type => {
  if (ui.mode !== 'design') return;
  if (type === 'image') { ui.imageTarget = null; $('imageFile').click(); return; }
  editor.add(type); status(`Added ${type}`);
  if (window.innerWidth < 700) setSheet(null);
} });
$('pageAdd').onclick = () => editor.addPage();
$('pageDup').onclick = () => editor.duplicatePage(editor.pageId);
$('pageDel').onclick = () => { if (editor.deletePage(editor.pageId)) status('Page deleted (Undo restores it)'); };
$('pageRename').onclick = () => { ui.renaming = editor.pageId; scheduleRender(); };
function onRenameDone(pageId, name) {
  if (ui.renaming === null) return;
  ui.renaming = null;
  if (pageId && name && name.trim() !== editor.project.pages.find(p => p.id === pageId)?.name) editor.renamePage(pageId, name);
  scheduleRender();
}
const reorder = where => { if (editor.selection.length === 1) editor.reorder(editor.selection[0], where); };
$('lyTop').onclick = () => reorder('top'); $('lyUp').onclick = () => reorder('up');
$('lyDown').onclick = () => reorder('down'); $('lyBottom').onclick = () => reorder('bottom');
$('dupBtn').onclick = () => editor.duplicate();
$('delBtn').onclick = () => editor.remove();
// #endregion

// #region Wiring: right panels (tabs, collapse, sheets)
$('tabOps').onclick = () => { $('tabOps').classList.add('on'); $('tabC').classList.remove('on'); $('opsView').hidden = false; $('cView').hidden = true; };
$('tabC').onclick = () => { $('tabC').classList.add('on'); $('tabOps').classList.remove('on'); $('opsView').hidden = true; $('cView').hidden = false; };
for (const b of document.querySelectorAll('button.collapse')) b.onclick = () => {
  const panel = b.closest('.panel'); panel.classList.toggle('collapsed');
  b.setAttribute('aria-expanded', String(!panel.classList.contains('collapsed'))); b.textContent = panel.classList.contains('collapsed') ? '▸' : '▾';
};
function setSheet(name) {
  const current = document.body.dataset.sheet;
  if (name && current === name) name = null;
  if (name) document.body.dataset.sheet = name; else delete document.body.dataset.sheet;
  for (const b of document.querySelectorAll('[data-sheet-btn]')) b.classList.toggle('on', b.dataset.sheetBtn === name);
}
for (const b of document.querySelectorAll('[data-sheet-btn]')) b.onclick = () => setSheet(b.dataset.sheetBtn);
// #endregion

// #region Wiring: image import (minimal static path; GIF/animation is S-3)
$('imageFile').onchange = async e => {
  const file = e.target.files[0]; e.target.value = '';
  if (!file) return;
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, 96 / bmp.width, 96 / bmp.height);
    const w = Math.max(1, Math.round(bmp.width * scale)), hgt = Math.max(1, Math.round(bmp.height * scale));
    const cv = new OffscreenCanvas(w, hgt), ctx = cv.getContext('2d');
    ctx.drawImage(bmp, 0, 0, w, hgt);
    const data = ctx.getImageData(0, 0, w, hgt).data;
    const px = new Uint16Array(w * hgt);
    for (let i = 0; i < px.length; i++) px[i] = rgb565(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]);
    const assetId = editor.addAsset(file.name, w, hgt, encodeRgb565(px));
    if (ui.imageTarget) editor.update(ui.imageTarget, { props: { asset: assetId } }, 'Set image');
    else editor.add('image', Math.round((96 - w) / 2), Math.round((96 - hgt) / 2), { props: { asset: assetId }, top: { w, h: hgt } });
    status(`Imported ${file.name} as ${w}×${hgt} RGB565 (${(w * hgt * 2).toLocaleString()} B)`, 'ok');
  } catch (err) { status(`Image import failed: ${err.message}`, 'err'); }
};
// #endregion

// #region Wiring: board inputs (pointer = mouse + touch; Space/Enter on focus)
for (const [btn, input] of [['hwS1', 'S1'], ['hwS2', 'S2']]) {
  const el = $(btn);
  const press = v => { el.classList.toggle('down', v && ui.mode === 'run'); boardInput(input, v); };
  el.addEventListener('pointerdown', e => { e.preventDefault(); el.setPointerCapture?.(e.pointerId); press(true); });
  el.addEventListener('pointerup', () => press(false));
  el.addEventListener('pointercancel', () => press(false));
  el.addEventListener('keydown', e => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); press(true); } });
  el.addEventListener('keyup', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); press(false); } });
}
$('pot').addEventListener('input', e => { $('potVal').textContent = e.target.value; boardInput('POT', Number(e.target.value)); });
// #endregion

// #region Keyboard shortcuts
document.addEventListener('keydown', e => {
  const typing = /^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement?.tagName) && document.activeElement.type !== 'range';
  const mod = e.ctrlKey || e.metaKey;
  if (mod && e.key.toLowerCase() === 's') { e.preventDefault(); saveFile(); return; }
  if (typing) return;
  if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? editor.redo() : editor.undo(); return; }
  if (mod && e.key.toLowerCase() === 'y') { e.preventDefault(); editor.redo(); return; }
  if (ui.mode !== 'design') return;
  if (mod && e.key.toLowerCase() === 'd') { e.preventDefault(); editor.duplicate(); return; }
  if (e.key === 'Delete' || e.key === 'Backspace') { if (editor.selection.length) { e.preventDefault(); editor.remove(); } return; }
  if (e.key === 'Escape') { editor.select([]); return; }
  if (e.key === '+' || e.key === '=') { stage.stepZoom(1); scheduleRender(); return; }
  if (e.key === '-') { stage.stepZoom(-1); scheduleRender(); return; }
  if (e.key === '0') { fitZoom(); scheduleRender(); return; }
  if (e.key === '[' || e.key === ']') {
    const comps = editor.page.components; if (!comps.length) return;
    const i = comps.findIndex(c => c.id === editor.selection[0]);
    const j = i < 0 ? (e.key === ']' ? 0 : comps.length - 1) : (i + (e.key === ']' ? 1 : -1) + comps.length) % comps.length;
    editor.select([comps[j].id]); return;
  }
  const arrows = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  if (arrows[e.key] && editor.selection.length) {
    e.preventDefault();
    const step = e.shiftKey ? 8 : Math.max(1, stage.snap);
    editor.move(editor.selection, arrows[e.key][0] * step, arrows[e.key][1] * step, 'Nudge');
  }
});
// #endregion

// #region Boot
window.addEventListener('resize', () => { fitZoom(); scheduleRender(); });
fitZoom();
setMode('design');
status(hasAutosave() ? 'Restored your last session (autosave). Use Examples or New to start over.' : 'Blank project. Add components from the palette, or open Examples → RGB mixer demo.');
// #endregion
