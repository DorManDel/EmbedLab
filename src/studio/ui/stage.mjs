// Display canvas: draws the rasterised page and handles direct manipulation (S-2).
// One pointer-event code path serves mouse, pen and touch. All geometry is in
// integer display pixels; zoom only changes how big a display pixel is on screen.
import { COMPONENT_TYPES, componentBounds } from '../project/schema.mjs';
import { applyPatch, moveComp } from '../project/editor.mjs';
import { rgb565ToRgb, invert565 } from '../project/color.mjs';

// #region Constants
export const ZOOMS = [1, 2, 3, 4, 5, 6, 8, 10, 12];
const HANDLE_PX = 7;                  // drawn handle size in CSS px
const HIT_MOUSE = 8, HIT_TOUCH = 18;  // handle hit radius in CSS px
const BOX_HANDLES = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];
// #endregion

export class Stage {
  // #region Setup
  constructor(canvas, editor, { isDesign, onCursor, onStatus }) {
    this.canvas = canvas; this.editor = editor;
    this.isDesign = isDesign; this.onCursor = onCursor; this.onStatus = onStatus;
    this.zoom = 4; this.grid = false; this.snap = 1;
    this.view = null;            // { pixels, inverse, highlight, dirtyRects }
    this.drag = null;            // active gesture description
    this.pointers = new Map();   // for pinch zoom
    this.hover = null;
    this.off = document.createElement('canvas');
    this.off.width = 96; this.off.height = 96;
    this.offCtx = this.off.getContext('2d');
    this.img = this.offCtx.createImageData(96, 96);
    for (const ev of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'pointerleave'])
      canvas.addEventListener(ev, e => this.handle(ev, e));
    canvas.addEventListener('wheel', e => this.onWheel(e), { passive: false });
    this.applyZoom();
  }
  // #endregion

  // #region Zoom
  setZoom(z) {
    const clamped = ZOOMS.reduce((best, v) => Math.abs(v - z) < Math.abs(best - z) ? v : best, ZOOMS[0]);
    if (clamped !== this.zoom) { this.zoom = clamped; this.applyZoom(); }
    return this.zoom;
  }
  stepZoom(dir) {
    const i = ZOOMS.indexOf(this.zoom);
    return this.setZoom(ZOOMS[Math.max(0, Math.min(ZOOMS.length - 1, i + dir))]);
  }
  /** Largest zoom whose canvas fits inside `w` x `h` CSS pixels. */
  fit(w, h) {
    const fitting = ZOOMS.filter(z => z * 96 <= w && z * 96 <= h);
    return this.setZoom(fitting.length ? fitting.at(-1) : ZOOMS[0]);
  }
  applyZoom() {
    const css = 96 * this.zoom, dpr = Math.max(1, Math.min(3, window.devicePixelRatio || 1));
    this.dpr = dpr;
    this.canvas.style.width = `${css}px`; this.canvas.style.height = `${css}px`;
    this.canvas.width = Math.round(css * dpr); this.canvas.height = Math.round(css * dpr);
    this.draw();
  }
  onWheel(e) {
    if (!(e.ctrlKey || e.metaKey)) return;
    e.preventDefault();
    this.stepZoom(e.deltaY < 0 ? 1 : -1);
    this.onStatus?.(`Zoom ${this.zoom}×`);
  }
  // #endregion

  // #region Drawing
  /** view = { pixels: Uint16Array, inverse, highlight: rect|null, dirtyRects: rect[] } */
  render(view) { this.view = view; this.draw(); }

  draw() {
    const ctx = this.canvas.getContext('2d');
    const s = this.zoom * this.dpr;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    if (!this.view) return;
    const d = this.img.data, inv = this.view.inverse;
    this.view.pixels.forEach((v, i) => {
      const { r, g, b } = rgb565ToRgb(inv ? invert565(v) : v);
      d[i * 4] = r; d[i * 4 + 1] = g; d[i * 4 + 2] = b; d[i * 4 + 3] = 255;
    });
    this.offCtx.putImageData(this.img, 0, 0);
    ctx.drawImage(this.off, 0, 0, 96 * s, 96 * s);
    if (this.grid && this.zoom >= 4) this.drawGrid(ctx, s);
    for (const r of this.view.dirtyRects ?? []) this.outline(ctx, r, s, '#fbbf24', [4, 3]);
    if (this.view.highlight) this.outline(ctx, this.view.highlight, s, '#f472b6', [3, 3]);
    if (!this.isDesign()) return;
    if (this.hover && !this.editor.selection.includes(this.hover)) {
      const c = this.editor.component(this.hover); if (c) this.outline(ctx, componentBounds(c), s, '#7c6cf088', []);
    }
    for (const id of this.editor.selection) {
      const c = this.editor.component(id); if (!c) continue;
      this.outline(ctx, componentBounds(c), s, '#000000cc', [], 3);   // dark halo for contrast on any colour
      this.outline(ctx, componentBounds(c), s, '#b5a1ff', [], 1.5);
      if (this.editor.selection.length === 1) for (const h of this.handlesFor(c)) {
        const k = HANDLE_PX * this.dpr;
        ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#7c6cf0'; ctx.lineWidth = this.dpr;
        ctx.fillRect(h.cx * this.dpr - k / 2, h.cy * this.dpr - k / 2, k, k);
        ctx.strokeRect(h.cx * this.dpr - k / 2, h.cy * this.dpr - k / 2, k, k);
      }
    }
  }
  drawGrid(ctx, s) {
    ctx.strokeStyle = '#ffffff14'; ctx.lineWidth = 1; ctx.beginPath();
    for (let i = 1; i < 96; i++) { ctx.moveTo(i * s + .5, 0); ctx.lineTo(i * s + .5, 96 * s); ctx.moveTo(0, i * s + .5); ctx.lineTo(96 * s, i * s + .5); }
    ctx.stroke();
  }
  outline(ctx, r, s, color, dash, width = 1) {
    ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = Math.max(1, width * this.dpr); ctx.setLineDash(dash.map(v => v * this.dpr));
    ctx.strokeRect(r.x * s + .5, r.y * s + .5, r.w * s - 1, r.h * s - 1); ctx.restore();
  }
  // #endregion

  // #region Geometry helpers
  /** Pointer event -> display pixel coordinates (float) */
  toDisplay(e) {
    const rect = this.canvas.getBoundingClientRect();
    return { x: (e.clientX - rect.left) / this.zoom, y: (e.clientY - rect.top) / this.zoom };
  }
  /** Handle centres in CSS px for a component. */
  handlesFor(c) {
    const z = this.zoom;
    if (c.type === 'line') return [{ id: 'p1', cx: (c.x + .5) * z, cy: (c.y + .5) * z }, { id: 'p2', cx: (c.props.x2 + .5) * z, cy: (c.props.y2 + .5) * z }];
    if (!isResizable(c)) return [];
    const b = componentBounds(c), x0 = b.x * z, y0 = b.y * z, x1 = (b.x + b.w) * z, y1 = (b.y + b.h) * z, xm = (x0 + x1) / 2, ym = (y0 + y1) / 2;
    const pos = { nw: [x0, y0], n: [xm, y0], ne: [x1, y0], e: [x1, ym], se: [x1, y1], s: [xm, y1], sw: [x0, y1], w: [x0, ym] };
    return BOX_HANDLES.map(id => ({ id, cx: pos[id][0], cy: pos[id][1] }));
  }
  /** Top-most component under a display point (lines use distance to the segment). */
  hitTest(p) {
    const comps = this.editor.page.components;
    for (let i = comps.length - 1; i >= 0; i--) {
      const c = comps[i]; if (!c.visible) continue;
      if (c.type === 'line') { if (segDist(p, c) <= Math.max(1.5, 6 / this.zoom)) return c.id; continue; }
      const b = componentBounds(c);
      if (p.x >= b.x && p.y >= b.y && p.x < b.x + b.w && p.y < b.y + b.h) return c.id;
    }
    return null;
  }
  snapTo(v) { return this.snap > 1 ? Math.round(v / this.snap) * this.snap : Math.round(v); }
  // #endregion

  // #region Pointer handling
  handle(type, e) {
    if (type === 'pointerdown') return this.down(e);
    if (type === 'pointermove') return this.move(e);
    if (type === 'pointerup') return this.up(e, false);
    if (type === 'pointercancel') return this.up(e, true);
    if (type === 'pointerleave') { this.hover = null; this.onCursor?.(null); if (!this.drag) this.draw(); }
  }

  down(e) {
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.pointers.size === 2) { // pinch begins: abandon any drag
      if (this.drag) { this.editor.cancelGesture(); this.drag = null; }
      const [a, b] = [...this.pointers.values()];
      this.pinch = { dist: Math.hypot(a.x - b.x, a.y - b.y), zoom: this.zoom };
      return;
    }
    if (!this.isDesign()) { this.onStatus?.('Run mode: use the board controls; switch to Design to edit'); return; }
    this.canvas.focus({ preventScroll: true });
    this.canvas.setPointerCapture?.(e.pointerId);
    const p = this.toDisplay(e), rect = this.canvas.getBoundingClientRect();
    const css = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    const radius = e.pointerType === 'touch' ? HIT_TOUCH : HIT_MOUSE;
    // 1) a handle of the single selected component
    if (this.editor.selection.length === 1) {
      const c = this.editor.component(this.editor.selection[0]);
      // Touch slop only extends OUTWARD: inside the body the small radius applies, so a
      // finger on a small component still drags it instead of grabbing a corner handle.
      const b = c && componentBounds(c);
      const inside = b && p.x >= b.x && p.y >= b.y && p.x < b.x + b.w && p.y < b.y + b.h;
      const r = inside ? HIT_MOUSE : radius;
      const h = c && this.handlesFor(c).find(h => Math.abs(h.cx - css.x) <= r && Math.abs(h.cy - css.y) <= r);
      if (h) { this.startGesture('resize', e, p, { handle: h.id, id: c.id, orig: structuredClone(c) }); return; }
    }
    // 2) a component body
    const id = this.hitTest(p);
    if (id) {
      if (e.shiftKey) this.editor.select(this.editor.selection.includes(id) ? this.editor.selection.filter(x => x !== id) : [...this.editor.selection, id]);
      else if (!this.editor.selection.includes(id)) this.editor.select([id]);
      const origs = this.editor.selection.map(sid => structuredClone(this.editor.component(sid)));
      this.startGesture('move', e, p, { origs });
      return;
    }
    // 3) empty display area
    this.editor.select([]);
  }

  startGesture(kind, e, p, extra) {
    this.drag = { kind, start: p, moved: false, pointerId: e.pointerId, ...extra };
    this.editor.beginGesture();
  }

  move(e) {
    if (this.pointers.has(e.pointerId)) this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.pinch && this.pointers.size === 2) {
      const [a, b] = [...this.pointers.values()];
      const ratio = Math.hypot(a.x - b.x, a.y - b.y) / this.pinch.dist;
      this.setZoom(this.pinch.zoom * ratio);
      return;
    }
    const p = this.toDisplay(e);
    const ix = Math.floor(p.x), iy = Math.floor(p.y);
    this.onCursor?.(ix >= 0 && iy >= 0 && ix < 96 && iy < 96 ? { x: ix, y: iy } : null);
    if (!this.drag) {
      if (this.isDesign()) { const h = this.hitTest(p); if (h !== this.hover) { this.hover = h; this.draw(); } }
      return;
    }
    if (e.pointerId !== this.drag.pointerId) return;
    const dx = p.x - this.drag.start.x, dy = p.y - this.drag.start.y;
    if (!this.drag.moved && Math.hypot(dx, dy) * this.zoom < 3) return; // ignore jitter / taps
    this.drag.moved = true;
    if (this.drag.kind === 'move') this.dragMove(dx, dy);
    else this.dragResize(p);
  }

  dragMove(dx, dy) {
    const lead = this.drag.origs[0];
    const tx = this.snapTo(lead.x + dx), ty = this.snapTo(lead.y + dy);
    const ddx = tx - lead.x, ddy = ty - lead.y;
    this.editor.updateGesture(d => {
      for (const o of this.drag.origs) {
        const c = findIn(d, o.id); if (!c) continue;
        Object.assign(c, structuredClone(o));
        moveComp(c, ddx, ddy);
      }
    });
    this.onStatus?.(`Move ${lead.name}: x ${tx}, y ${ty}`);
  }

  dragResize(p) {
    const { handle, id, orig } = this.drag;
    const ix = this.snapTo(p.x - (handle === 'p1' || handle === 'p2' ? .5 : 0)), iy = this.snapTo(p.y - (handle === 'p1' || handle === 'p2' ? .5 : 0));
    let patch;
    if (orig.type === 'line') {
      patch = handle === 'p1' ? { x: ix, y: iy } : { props: { x2: ix, y2: iy } };
    } else {
      let l = orig.x, t = orig.y, r = orig.x + orig.w, b = orig.y + orig.h;
      if (handle.includes('w')) l = Math.min(ix, r - 1);
      if (handle.includes('e')) r = Math.max(ix, l + 1);
      if (handle.includes('n')) t = Math.min(iy, b - 1);
      if (handle.includes('s')) b = Math.max(iy, t + 1);
      patch = { x: l, y: t, w: r - l, h: b - t };
    }
    this.editor.updateGesture(d => { const c = findIn(d, id); if (c) { Object.assign(c, structuredClone(orig)); applyPatch(d, id, patch); } });
    const c = this.editor.component(id);
    this.onStatus?.(c.type === 'line' ? `Line ${c.x},${c.y} → ${c.props.x2},${c.props.y2}` : `Resize ${c.name}: ${c.w}×${c.h} at ${c.x},${c.y}`);
  }

  up(e, cancelled) {
    this.pointers.delete(e.pointerId);
    if (this.pointers.size < 2) this.pinch = null;
    if (!this.drag || e.pointerId !== this.drag.pointerId) return;
    const { kind, moved } = this.drag;
    this.drag = null;
    if (cancelled || !moved) this.editor.cancelGesture();
    else this.editor.commitGesture(kind === 'move' ? 'Move' : 'Resize');
  }
  // #endregion
}

// #region Module helpers
function isResizable(c) { return COMPONENT_TYPES[c.type].size !== null && c.type !== 'image'; }
function findIn(d, id) { for (const p of d.pages) for (const c of p.components) if (c.id === id) return c; return null; }
function segDist(p, c) {
  const ax = c.x + .5, ay = c.y + .5, bx = c.props.x2 + .5, by = c.props.y2 + .5;
  const vx = bx - ax, vy = by - ay, len2 = vx * vx + vy * vy;
  const t = len2 ? Math.max(0, Math.min(1, ((p.x - ax) * vx + (p.y - ay) * vy) / len2)) : 0;
  return Math.hypot(p.x - (ax + t * vx), p.y - (ay + t * vy));
}
// #endregion
