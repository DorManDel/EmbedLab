// Performance model for the Performance Inspector (S-2). EVERY number here is an
// ESTIMATE computed from the draw list. Nothing is measured on hardware.
// Formulas (also documented in docs/architecture/studio-s1-s2.md):
//   window overhead  = 7 bytes per SSD1351 address window
//                      (0x15 + 2 column bytes, 0x75 + 2 row bytes, 0x5C write-RAM)
//   pixel payload    = 2 bytes per pixel actually written (RGB565)
//   fill / blit      = 1 window, payload = visible pixels
//   line             = 1 window if horizontal/vertical, else 1 window per pixel
//   text, opaque bg  = 1 window over the visible text box, payload = box pixels
//   text, transparent= 1 window per horizontal run of lit pixels (row-run batching)
//   SPI bytes        = overhead + payload; time = SPI bytes x 8 / SPI clock
//   SPI clock        = 2 MHz, INFERRED from course config (FRC 8 MHz, Fcy 4 MHz, BRG 0); not measured
// Ignored (so times are LOWER BOUNDS): CS/DC toggling, MCU loop cost, inter-byte gaps.
import { linePoints, textPixels } from './raster.mjs';
import { clipRect } from './drawlist.mjs';

// #region Constants
export const WINDOW_OVERHEAD_BYTES = 7;
export const BYTES_PER_PIXEL = 2;
export const SPI_HZ_INFERRED = 2_000_000;
export const FONT_TABLE_BYTES = 95 * 7; // EmbedLab font: 95 glyphs x 7 row bytes
// #endregion

// #region Per-op cost
/** { windows, payload } for one op (payload in bytes, visible pixels only). */
export function opCost(op) {
  switch (op.op) {
    case 'fill': return { windows: 1, payload: op.w * op.h * BYTES_PER_PIXEL };
    case 'blit': return { windows: 1, payload: op.clip.w * op.clip.h * BYTES_PER_PIXEL };
    case 'line': {
      const pts = linePoints(op.x1, op.y1, op.x2, op.y2).filter(([x, y]) => x >= op.clip.x && y >= op.clip.y && x < op.clip.x + op.clip.w && y < op.clip.y + op.clip.h);
      const straight = op.x1 === op.x2 || op.y1 === op.y2;
      return { windows: straight ? (pts.length ? 1 : 0) : pts.length, payload: pts.length * BYTES_PER_PIXEL };
    }
    case 'text': {
      if (op.bg !== null) return { windows: 1, payload: op.clip.w * op.clip.h * BYTES_PER_PIXEL };
      const lit = new Set();
      textPixels(op, (x, y, on) => { if (on && x >= op.clip.x && y >= op.clip.y && x < op.clip.x + op.clip.w && y < op.clip.y + op.clip.h) lit.add(y * 4096 + x); });
      let runs = 0;
      for (const k of lit) if (!lit.has(k - 1)) runs++; // a run starts where the left neighbour is unlit
      return { windows: runs, payload: lit.size * BYTES_PER_PIXEL };
    }
  }
  return { windows: 0, payload: 0 };
}
// #endregion

// #region Frame metrics
/** Totals for a full redraw of `list`. */
export function frameMetrics(list, { spiHz = SPI_HZ_INFERRED } = {}) {
  let windows = 0, payload = 0;
  const perOp = list.ops.map(op => { const c = opCost(op); windows += c.windows; payload += c.payload; return c; });
  const overhead = windows * WINDOW_OVERHEAD_BYTES, spiBytes = overhead + payload;
  return {
    ops: list.ops.length, windows, payloadBytes: payload, overheadBytes: overhead, spiBytes,
    spiMs: spiBytes * 8 / spiHz * 1000, spiHz, perOp, tier: 'estimated',
  };
}

/** Memory model per rendering strategy (bytes of MCU SRAM for pixel storage). */
export function memoryModel(project) {
  const { width: W, height: H } = project.board.display;
  const assetBytes = Object.values(project.assets).reduce((s, a) => s + a.width * a.height * BYTES_PER_PIXEL, 0);
  return {
    sramBytes: 16384,
    strategies: [
      { id: 'direct', label: 'Direct drawing (OLED GDDRAM holds the frame)', bytes: 0, approved: true },
      { id: 'band8', label: 'Band buffer, 8 rows (not implemented)', bytes: W * 8 * BYTES_PER_PIXEL, approved: false },
      { id: 'full', label: 'Full framebuffer (not implemented; exceeds 16 KiB SRAM)', bytes: W * H * BYTES_PER_PIXEL, approved: false },
    ],
    flash: { fontTableBytes: FONT_TABLE_BYTES, assetBytes, note: 'code size unknown until compiled with XC16 (S-4 / DEH-55)' },
    tier: 'estimated',
  };
}
// #endregion

// #region Full redraw vs changed regions (simulated comparison, not implemented on hardware)
/**
 * Compares redrawing everything with redrawing only the components whose ops changed
 * between two draw lists of the same page. The changed-region cost redraws, per dirty
 * rect, the background plus every op that intersects it (clipped to the rect).
 */
export function compareRedraw(prev, next, opts) {
  const full = frameMetrics(next, opts);
  if (!prev || prev.pageId !== next.pageId) return { full, changed: null, dirtyRects: [], changedIds: [] };
  const group = list => {
    const m = new Map();
    for (const op of list.ops) { if (!m.has(op.src)) m.set(op.src, []); m.get(op.src).push(op); }
    return m;
  };
  const a = group(prev), b = group(next), ids = new Set([...a.keys(), ...b.keys()]);
  const changedIds = [...ids].filter(id => JSON.stringify(a.get(id)) !== JSON.stringify(b.get(id)));
  if (changedIds.includes('page')) return { full, changed: full, dirtyRects: [{ x: 0, y: 0, w: next.width, h: next.height }], changedIds };
  const rects = [];
  for (const id of changedIds) for (const op of [...(a.get(id) ?? []), ...(b.get(id) ?? [])]) rects.push(bboxOf(op));
  const dirtyRects = mergeRects(rects.filter(Boolean));
  const ops = [];
  for (const r of dirtyRects) for (const op of next.ops) {
    const c = clipOp(op, r, next); if (c) ops.push(c);
  }
  const changed = frameMetrics({ ...next, ops }, opts);
  return { full, changed, dirtyRects, changedIds };
}
function bboxOf(op) { return op.op === 'fill' ? { x: op.x, y: op.y, w: op.w, h: op.h } : op.clip; }
function mergeRects(rs) {
  // Merge overlapping or touching rects until stable (small n: O(n^2) is fine).
  const out = rs.map(r => ({ ...r }));
  for (let changed = true; changed; ) {
    changed = false;
    outer: for (let i = 0; i < out.length; i++) for (let j = i + 1; j < out.length; j++) {
      const p = out[i], q = out[j];
      if (p.x <= q.x + q.w && q.x <= p.x + p.w && p.y <= q.y + q.h && q.y <= p.y + p.h) {
        const x = Math.min(p.x, q.x), y = Math.min(p.y, q.y);
        out[i] = { x, y, w: Math.max(p.x + p.w, q.x + q.w) - x, h: Math.max(p.y + p.h, q.y + q.h) - y };
        out.splice(j, 1); changed = true; break outer;
      }
    }
  }
  return out;
}
/** The part of `op` inside dirty rect `r` (null when they do not overlap). */
function clipOp(op, r, list) {
  const box = bboxOf(op);
  const x0 = Math.max(box.x, r.x), y0 = Math.max(box.y, r.y);
  const x1 = Math.min(box.x + box.w, r.x + r.w), y1 = Math.min(box.y + box.h, r.y + r.h);
  const inter = x1 > x0 && y1 > y0 ? clipRect({ x: x0, y: y0, w: x1 - x0, h: y1 - y0 }, list.width, list.height) : null;
  if (!inter) return null;
  return op.op === 'fill' ? { ...op, ...inter } : { ...op, clip: inter };
}
// #endregion
