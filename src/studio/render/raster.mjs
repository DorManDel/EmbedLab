// Draw list -> RGB565 pixels (the Studio "simulator" view of the OLED's own GDDRAM).
// Also records which pixels each op wrote, which the performance model uses to
// count real payload instead of guessing.
import { decodeRgb565 } from '../project/serialize.mjs';
import { glyphRows, GLYPH_W, GLYPH_H, CELL_W } from './font5x8.mjs';

// #region Line pixels (Bresenham, inclusive endpoints)
export function linePoints(x1, y1, x2, y2) {
  const pts = [];
  let dx = Math.abs(x2 - x1), dy = -Math.abs(y2 - y1), sx = x1 < x2 ? 1 : -1, sy = y1 < y2 ? 1 : -1, err = dx + dy;
  for (let x = x1, y = y1; ; ) {
    pts.push([x, y]);
    if (x === x2 && y === y2) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x += sx; }
    if (e2 <= dx) { err += dx; y += sy; }
  }
  return pts;
}
// #endregion

// #region Text pixels
/** Calls plot(x, y, lit) for every pixel of the text bbox (lit=false only matters when bg is set). */
export function textPixels(op, plot) {
  const s = op.scale;
  [...op.text].forEach((ch, i) => {
    const rows = glyphRows(ch), ox = op.x + i * CELL_W * s;
    for (let r = 0; r < GLYPH_H; r++) for (let col = 0; col < CELL_W; col++) {
      if (i === op.text.length - 1 && col === GLYPH_W) continue; // no trailing gap after last char
      const lit = col < GLYPH_W && (rows[r] >> (GLYPH_W - 1 - col)) & 1;
      for (let yy = 0; yy < s; yy++) for (let xx = 0; xx < s; xx++) plot(ox + col * s + xx, op.y + r * s + yy, !!lit);
    }
  });
}
// #endregion

// #region Rasterise
/**
 * ops -> { pixels: Uint16Array(W*H), written: number[] } where written[i] is the
 * number of on-screen pixels op i wrote (its pixel payload).
 */
export function rasterize(list, project) {
  const { width: W, height: H, ops } = list;
  const px = new Uint16Array(W * H);
  const assetCache = new Map();
  const inClip = (c, x, y) => x >= c.x && y >= c.y && x < c.x + c.w && y < c.y + c.h;
  const written = ops.map(op => {
    let n = 0;
    const put = (x, y, v) => { px[y * W + x] = v; n++; };
    if (op.op === 'fill') {
      for (let y = op.y; y < op.y + op.h; y++) for (let x = op.x; x < op.x + op.w; x++) put(x, y, op.color);
    } else if (op.op === 'line') {
      for (const [x, y] of linePoints(op.x1, op.y1, op.x2, op.y2)) if (inClip(op.clip, x, y)) put(x, y, op.color);
    } else if (op.op === 'text') {
      textPixels(op, (x, y, lit) => {
        if (!inClip(op.clip, x, y)) return;
        if (lit) put(x, y, op.color); else if (op.bg !== null) put(x, y, op.bg);
      });
    } else if (op.op === 'blit') {
      if (!assetCache.has(op.asset)) assetCache.set(op.asset, decodeRgb565(project.assets[op.asset].data));
      const data = assetCache.get(op.asset), aw = project.assets[op.asset].width;
      for (let y = op.clip.y; y < op.clip.y + op.clip.h; y++) for (let x = op.clip.x; x < op.clip.x + op.clip.w; x++) {
        put(x, y, data[(y - op.y) * aw + (x - op.x)]);
      }
    }
    return n;
  });
  return { pixels: px, written };
}
// #endregion
