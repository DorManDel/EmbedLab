// Shared draw list (approved architecture, ui-first-review §1 row 3).
// buildDrawList(project, pageId) turns one page into an ordered list of primitive
// operations in display coordinates with RGB565 colours. The Studio rasteriser draws
// this list; the future C generator (S-4) prints it. Output is deterministic: the
// same project and inputs always give a deep-equal list.
import { hexToRgb565 } from '../project/color.mjs';
import { componentBounds } from '../project/schema.mjs';
import { measureText } from './font5x8.mjs';

// #region Op shapes
//   { op:'fill', src, x, y, w, h, color }                 solid rectangle (pre-clipped)
//   { op:'line', src, x1, y1, x2, y2, color, clip }       1-px line (clip = visible bbox)
//   { op:'text', src, x, y, text, scale, color, bg, clip } 5x8 font; bg null = transparent
//   { op:'blit', src, x, y, w, h, asset, clip }           RGB565 image asset
// `src` is the component id ("page" for the background) so tools can trace ops back.
// #endregion

// #region Clipping
/** Intersection of a rect with the display; null when fully outside. */
export function clipRect(r, W, H) {
  const x0 = Math.max(0, r.x), y0 = Math.max(0, r.y);
  const x1 = Math.min(W, r.x + r.w), y1 = Math.min(H, r.y + r.h);
  return x1 > x0 && y1 > y0 ? { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } : null;
}
function pushFill(ops, src, r, color, W, H) {
  const c = clipRect(r, W, H);
  if (c) ops.push({ op: 'fill', src, ...c, color });
}
// #endregion

// #region Component -> ops
function emit(ops, c, W, H, project) {
  const p = c.props, src = c.id;
  switch (c.type) {
    case 'rect': {
      pushFill(ops, src, c, hexToRgb565(p.fill), W, H);
      const s = Math.min(p.strokeWidth, Math.floor(Math.min(c.w, c.h) / 2));
      if (s > 0) {
        const k = hexToRgb565(p.stroke);
        pushFill(ops, src, { x: c.x, y: c.y, w: c.w, h: s }, k, W, H);
        pushFill(ops, src, { x: c.x, y: c.y + c.h - s, w: c.w, h: s }, k, W, H);
        pushFill(ops, src, { x: c.x, y: c.y + s, w: s, h: c.h - 2 * s }, k, W, H);
        pushFill(ops, src, { x: c.x + c.w - s, y: c.y + s, w: s, h: c.h - 2 * s }, k, W, H);
      }
      break;
    }
    case 'line': {
      const clip = clipRect(componentBounds(c), W, H);
      if (clip) ops.push({ op: 'line', src, x1: c.x, y1: c.y, x2: p.x2, y2: p.y2, color: hexToRgb565(p.color), clip });
      break;
    }
    case 'text': {
      const clip = clipRect(c, W, H);
      if (clip && p.text.length) ops.push({ op: 'text', src, x: c.x, y: c.y, text: p.text, scale: p.scale,
        color: hexToRgb565(p.color), bg: p.background ? hexToRgb565(p.background) : null, clip });
      break;
    }
    case 'image': {
      const clip = clipRect(c, W, H);
      if (!clip) break;
      if (p.asset && project.assets[p.asset]) ops.push({ op: 'blit', src, x: c.x, y: c.y, w: c.w, h: c.h, asset: p.asset, clip });
      else pushFill(ops, src, c, hexToRgb565('#444455'), W, H); // placeholder until an image is chosen
      break;
    }
    case 'button': {
      pushFill(ops, src, c, hexToRgb565(p.pressed ? p.pressedFill : p.fill), W, H);
      const k = hexToRgb565(p.stroke);
      pushFill(ops, src, { x: c.x, y: c.y, w: c.w, h: 1 }, k, W, H);
      pushFill(ops, src, { x: c.x, y: c.y + c.h - 1, w: c.w, h: 1 }, k, W, H);
      pushFill(ops, src, { x: c.x, y: c.y + 1, w: 1, h: c.h - 2 }, k, W, H);
      pushFill(ops, src, { x: c.x + c.w - 1, y: c.y + 1, w: 1, h: c.h - 2 }, k, W, H);
      if (p.label) {
        const m = measureText(p.label, 1);
        const tx = c.x + Math.floor((c.w - m.w) / 2), ty = c.y + Math.floor((c.h - m.h) / 2);
        const clip = clipRect({ x: tx, y: ty, w: m.w, h: m.h }, W, H);
        const inner = clip && clipRect({ x: c.x + 1, y: c.y + 1, w: c.w - 2, h: c.h - 2 }, W, H);
        const both = inner && intersect(clip, inner);
        if (both) ops.push({ op: 'text', src, x: tx, y: ty, text: p.label, scale: 1, color: hexToRgb565(p.textColor), bg: null, clip: both });
      }
      break;
    }
    case 'slider': {
      const span = p.max - p.min, t = span > 0 ? (p.value - p.min) / span : 0;
      pushFill(ops, src, c, hexToRgb565(p.track), W, H);
      if (p.orientation === 'vertical') {
        const fh = Math.round(c.h * t);
        if (fh > 0) pushFill(ops, src, { x: c.x, y: c.y + c.h - fh, w: c.w, h: fh }, hexToRgb565(p.fill), W, H);
      } else {
        const fw = Math.round(c.w * t);
        if (fw > 0) pushFill(ops, src, { x: c.x, y: c.y, w: fw, h: c.h }, hexToRgb565(p.fill), W, H);
      }
      if (c.focused) { // set only by the simulator overlay, never stored in the project
        const k = hexToRgb565(p.focusColor);
        pushFill(ops, src, { x: c.x - 3, y: c.y, w: 2, h: c.h }, k, W, H);
      }
      break;
    }
  }
}
function intersect(a, b) {
  const x0 = Math.max(a.x, b.x), y0 = Math.max(a.y, b.y), x1 = Math.min(a.x + a.w, b.x + b.w), y1 = Math.min(a.y + a.h, b.y + b.h);
  return x1 > x0 && y1 > y0 ? { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } : null;
}
// #endregion

// #region Public API
/**
 * Page -> { width, height, pageId, ops }.
 * `overrides` = { [componentId]: { props?, focused? } } from the simulator (Run mode only).
 */
export function buildDrawList(project, pageId, { overrides = {} } = {}) {
  const { width: W, height: H } = project.board.display;
  const page = project.pages.find(p => p.id === pageId) ?? project.pages[0];
  const ops = [{ op: 'fill', src: 'page', x: 0, y: 0, w: W, h: H, color: hexToRgb565(page.background) }];
  for (const base of page.components) {
    if (!base.visible) continue;
    const o = overrides[base.id];
    const c = o ? { ...base, focused: !!o.focused, props: { ...base.props, ...(o.props ?? {}) } } : base;
    emit(ops, c, W, H, project);
  }
  return { width: W, height: H, pageId: page.id, ops };
}
// #endregion
