// Editing commands over a project, with undo/redo (S-1).
// Every user action is one named History entry (reusing History from src/core.mjs).
// Continuous gestures (drag, resize, slider scrub) preview on a transient copy and
// become a single undo step on commit. Selection and current page are UI state and
// are deliberately kept out of the undo history.
import { History } from '../../core.mjs';
import { COMPONENT_TYPES, createComponent, normalizeComponent, allocateId, componentBounds } from './schema.mjs';
import { isHexColor } from './color.mjs';

// #region Helpers
const clampInt = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.round(Number(v) || 0)));
const findPage = (p, pageId) => p.pages.find(pg => pg.id === pageId);
function findComponent(p, id) {
  for (const page of p.pages) {
    const i = page.components.findIndex(c => c.id === id);
    if (i >= 0) return { page, index: i, comp: page.components[i] };
  }
  return null;
}
/** Removes binding references to deleted components so the project stays valid. */
function pruneBindings(p, removed) {
  p.bindings = p.bindings.filter(b => {
    if (b.kind === 'cycleFocus') { b.targets = b.targets.filter(t => !removed.has(t)); return b.targets.length > 0; }
    if (b.kind === 'setValue' && b.target !== undefined) return !removed.has(b.target);
    if (b.kind === 'buttonFollows') return !removed.has(b.target);
    if (b.kind === 'rgbLed') {
      if (b.swatch !== undefined && removed.has(b.swatch)) delete b.swatch;
      return !['r', 'g', 'b'].some(k => removed.has(b[k]));
    }
    return true;
  });
  const cycles = new Set(p.bindings.filter(b => b.kind === 'cycleFocus').map(b => b.id));
  p.bindings = p.bindings.filter(b => b.kind !== 'setValue' || b.focusOf === undefined || cycles.has(b.focusOf));
}
// #endregion

// #region Editor
export class Editor {
  #history; #current; #transient = null; #listeners = new Set();
  pageId; selection = [];

  constructor(project, { historyLimit = 200 } = {}) {
    this.#history = new History(project, historyLimit);
    this.#current = this.#history.state;
    this.pageId = this.#current.pages[0].id;
  }

  // #region State access
  /** The project as currently displayed (includes an in-progress gesture). */
  get project() { return this.#transient ?? this.#current; }
  get page() { return findPage(this.project, this.pageId) ?? this.project.pages[0]; }
  get canUndo() { return this.#history.cursor > 0; }
  get canRedo() { return this.#history.cursor < this.#history.entries.length - 1; }
  get historyLabels() { return this.#history.entries; }
  get historyCursor() { return this.#history.cursor; }
  component(id) { return findComponent(this.project, id)?.comp ?? null; }
  onChange(fn) { this.#listeners.add(fn); return () => this.#listeners.delete(fn); }
  #emit(reason) { this.#fixUiState(); for (const fn of this.#listeners) fn(reason); }
  #fixUiState() {
    if (!findPage(this.project, this.pageId)) this.pageId = this.project.pages[0].id;
    const ids = new Set(this.page.components.map(c => c.id));
    this.selection = this.selection.filter(id => ids.has(id));
  }
  // #endregion

  // #region Core mutation primitive
  /** Applies `edit(draft)` as one undoable step named `label`. */
  commit(label, edit) {
    this.#transient = null;
    this.#current = this.#history.commit(label, edit);
    this.#emit(label);
    return this;
  }
  undo() { this.#transient = null; if (this.canUndo) { this.#current = this.#history.undo(); this.#emit('undo'); } return this; }
  redo() { this.#transient = null; if (this.canRedo) { this.#current = this.#history.redo(); this.#emit('redo'); } return this; }
  /** Replaces the whole document (Open file / New / Example) as an undoable step. */
  replaceProject(project, label = 'Open project') {
    this.selection = [];
    this.commit(label, d => { for (const k of Object.keys(d)) delete d[k]; Object.assign(d, structuredClone(project)); });
    this.pageId = this.project.pages[0].id;
    this.#emit('page');
    return this;
  }
  // #endregion

  // #region Gestures (drag/resize preview -> single undo entry)
  /** Starts a gesture; `apply(draft)` is re-run from the gesture start on each update. */
  beginGesture() { this.#gestureBase = structuredClone(this.#current); }
  updateGesture(apply) {
    if (!this.#gestureBase) return;
    const draft = structuredClone(this.#gestureBase);
    apply(draft);
    this.#transient = draft;
    this.#emit('gesture');
  }
  commitGesture(label) {
    if (!this.#gestureBase) return;
    const result = this.#transient; this.#gestureBase = null;
    if (!result) { this.#transient = null; return; }
    this.commit(label, d => { for (const k of Object.keys(d)) delete d[k]; Object.assign(d, result); });
  }
  cancelGesture() { this.#gestureBase = null; this.#transient = null; this.#emit('cancel'); }
  #gestureBase = null;
  // #endregion

  // #region Selection and pages (UI state, not undoable)
  select(ids) { this.selection = [...new Set(ids)]; this.#emit('select'); return this; }
  setPage(pageId) { if (findPage(this.project, pageId)) { this.pageId = pageId; this.selection = []; this.#emit('page'); } return this; }
  // #endregion

  // #region Component commands
  /** Adds a component of `type`; centred on the display when x/y are omitted. */
  add(type, x, y, overrides) {
    if (!COMPONENT_TYPES[type]) throw new TypeError(`Unknown component type: ${type}`);
    let newId;
    this.commit(`Add ${COMPONENT_TYPES[type].label}`, d => {
      const page = findPage(d, this.pageId);
      const spec = COMPONENT_TYPES[type];
      const cx = x ?? Math.round((96 - (spec.size?.w ?? 30)) / 2), cy = y ?? Math.round((96 - (spec.size?.h ?? 8)) / 2);
      const c = createComponent(d, type, cx, cy, overrides);
      page.components.push(c);
      newId = c.id;
    });
    this.select([newId]);
    return newId;
  }

  /** Patches top-level fields and/or props; values are coerced and clamped. */
  update(id, patch, label = 'Edit properties') {
    return this.commit(label, d => applyPatch(d, id, patch));
  }

  /** Live variant for continuous inputs (colour pickers, sliders): call commitGesture after. */
  updateLive(id, patch) {
    if (!this.#gestureBase) this.beginGesture();
    this.updateGesture(d => applyPatch(d, id, patch));
  }

  /** Moves components by integer deltas (keyboard nudge). */
  move(ids, dx, dy, label = 'Move') {
    if (!ids.length || (!dx && !dy)) return this;
    return this.commit(label, d => moveIn(d, ids, dx, dy));
  }

  remove(ids = this.selection) {
    if (!ids.length) return this;
    const gone = new Set(ids);
    this.commit(ids.length > 1 ? `Delete ${ids.length} components` : 'Delete component', d => {
      for (const page of d.pages) page.components = page.components.filter(c => !gone.has(c.id));
      pruneBindings(d, gone);
    });
    return this.select([]);
  }

  /** Copies components (new ids, +4/+4 offset) above their originals; selects the copies. */
  duplicate(ids = this.selection) {
    if (!ids.length) return [];
    const copies = [];
    this.commit('Duplicate', d => {
      for (const id of ids) {
        const hit = findComponent(d, id); if (!hit) continue;
        const c = structuredClone(hit.comp);
        c.id = allocateId(d, c.type);
        c.name = `${hit.comp.name} copy`;
        moveComp(c, 4, 4);
        hit.page.components.splice(hit.page.components.indexOf(hit.comp) + 1, 0, c);
        copies.push(c.id);
      }
    });
    this.select(copies);
    return copies;
  }

  /** Layer order: 'up' | 'down' | 'top' | 'bottom' (index 0 = bottom). */
  reorder(id, where) {
    return this.commit(`Layer ${where}`, d => {
      const hit = findComponent(d, id); if (!hit) return;
      const list = hit.page.components, i = hit.index;
      const j = where === 'up' ? Math.min(list.length - 1, i + 1) : where === 'down' ? Math.max(0, i - 1)
        : where === 'top' ? list.length - 1 : 0;
      list.splice(j, 0, ...list.splice(i, 1));
    });
  }
  // #endregion

  // #region Page commands
  addPage(name) {
    let id;
    this.commit('Add page', d => {
      id = allocateId(d, 'page');
      d.pages.push({ id, name: name ?? `Page ${d.pages.length + 1}`, background: '#000000', components: [] });
    });
    return this.setPage(id), id;
  }
  renamePage(pageId, name) {
    const clean = String(name).trim().slice(0, 32);
    if (!clean) return this;
    return this.commit('Rename page', d => { const pg = findPage(d, pageId); if (pg) pg.name = clean; });
  }
  setPageBackground(pageId, color) {
    if (!isHexColor(color)) return this;
    return this.commit('Page background', d => { const pg = findPage(d, pageId); if (pg) pg.background = color.toLowerCase(); });
  }
  duplicatePage(pageId) {
    let id;
    this.commit('Duplicate page', d => {
      const src = findPage(d, pageId); if (!src) return;
      const copy = structuredClone(src);
      copy.id = allocateId(d, 'page'); copy.name = `${src.name} copy`;
      for (const c of copy.components) c.id = allocateId(d, c.type);
      d.pages.splice(d.pages.indexOf(src) + 1, 0, copy);
      id = copy.id;
    });
    return this.setPage(id), id;
  }
  deletePage(pageId) {
    if (this.project.pages.length <= 1) return false;
    this.commit('Delete page', d => {
      const pg = findPage(d, pageId); if (!pg) return;
      pruneBindings(d, new Set(pg.components.map(c => c.id)));
      d.pages = d.pages.filter(x => x.id !== pageId);
    });
    return true;
  }
  // #endregion

  // #region Assets (minimal static image path for S-2)
  /** Stores an RGB565 image (base64) and returns its asset id. */
  addAsset(name, width, height, base64) {
    let id;
    this.commit('Import image', d => {
      id = allocateId(d, 'asset');
      d.assets[id] = { name: String(name).slice(0, 64), width, height, format: 'rgb565-base64', data: base64 };
    });
    return id;
  }
  // #endregion
}
// #endregion

// #region Pure edit functions (used by commands and gestures)
/** Moves a component in place (lines move both endpoints). */
export function moveComp(c, dx, dy) {
  c.x += dx; c.y += dy;
  if (c.type === 'line') { c.props.x2 += dx; c.props.y2 += dy; }
  normalizeComponent(c);
}
function moveIn(d, ids, dx, dy) {
  for (const id of ids) { const hit = findComponent(d, id); if (hit) moveComp(hit.comp, dx, dy); }
}

/** Applies a patch {x,y,w,h,name,visible, props:{...}} with coercion and clamping. */
export function applyPatch(d, id, patch) {
  const hit = findComponent(d, id); if (!hit) return;
  const c = hit.comp, spec = COMPONENT_TYPES[c.type];
  for (const k of ['x', 'y']) if (k in patch) c[k] = clampInt(patch[k], -256, 512);
  const resizable = spec.size !== null && c.type !== 'image';
  for (const k of ['w', 'h']) if (k in patch && resizable) c[k] = clampInt(patch[k], 1, 256);
  if ('name' in patch) c.name = String(patch.name).slice(0, 40) || c.id;
  if ('visible' in patch) c.visible = !!patch.visible;
  for (const [key, value] of Object.entries(patch.props ?? {})) {
    const def = spec.props[key]; if (!def) continue;
    const [kind, , a, b] = def;
    if (kind === 'color' && isHexColor(value)) c.props[key] = value.toLowerCase();
    else if (kind === 'color?') c.props[key] = value === null || value === '' ? null : isHexColor(value) ? value.toLowerCase() : c.props[key];
    else if (kind === 'int') c.props[key] = clampInt(value, a, b);
    else if (kind === 'coord') c.props[key] = clampInt(value, -256, 512);
    else if (kind === 'string') c.props[key] = String(value).slice(0, b);
    else if (kind === 'bool') c.props[key] = !!value;
    else if (kind === 'enum' && a.includes(value)) c.props[key] = value;
    else if (kind === 'asset' && (value === null || value in d.assets)) {
      c.props[key] = value;
      if (value) { c.w = d.assets[value].width; c.h = d.assets[value].height; }
    }
  }
  if (c.type === 'slider' && c.props.min >= c.props.max) c.props.max = Math.min(1023, c.props.min + 1);
  if (c.type === 'slider') c.props.value = Math.max(c.props.min, Math.min(c.props.max, c.props.value));
  normalizeComponent(c);
}

/** Resizes from a handle: rect = {x,y,w,h} for boxes; for lines pass {x,y,x2,y2}. */
export function resizePatch(c, rect) {
  if (c.type === 'line') return { x: rect.x, y: rect.y, props: { x2: rect.x2, y2: rect.y2 } };
  return { x: rect.x, y: rect.y, w: Math.max(1, rect.w), h: Math.max(1, rect.h) };
}
export { componentBounds };
// #endregion
