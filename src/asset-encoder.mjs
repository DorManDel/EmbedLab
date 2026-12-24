// Asset Encoder (DEH-28 / T9)
// One deep module that turns RGB565 pixel frames into the encodings the exporters
// use, with byte counts. It reproduces, output for output, the two legacy encoders
// in index.html: `rects(p)` (Display Studio) and `runs(p, prev)` + `plan()`
// (Animation Studio). Pure functions: no DOM, no globals.

// #region Rectangle runs

/**
 * Encode a frame as solid rectangles of equal colour.
 * Horizontal runs of one colour are found per row; a run with the same
 * [x0, x1, colour] as a run on the previous row extends that rectangle down.
 *
 * Without `prev`, colour 0 (black background) is skipped.
 * With `prev`, only pixels that differ from `prev` are encoded (delta).
 *
 * @param {ArrayLike<number>} pixels  RGB565 values, row-major, width*height long
 * @param {number} width
 * @param {number} height
 * @param {ArrayLike<number>|null} [prev] previous frame for delta encoding
 * @returns {Array<[number, number, number, number, number]>} [x0, y0, x1, y1, colour], inclusive
 */
export function encodeRuns(pixels, width, height, prev = null) {
  const out = [];
  let active = new Map();
  for (let y = 0; y < height; y++) {
    const next = new Map();
    for (let x = 0; x < width;) {
      const i = y * width + x;
      const c = pixels[i];
      // Skip pixels that need no drawing: unchanged (delta) or background (full).
      if (prev ? pixels[i] === prev[i] : c === 0) { x++; continue; }
      const x0 = x++;
      while (x < width && pixels[y * width + x] === c && (!prev || pixels[y * width + x] !== prev[y * width + x])) x++;
      const key = x0 + ',' + (x - 1) + ',' + c;
      let r = active.get(key);
      if (r) r[3] = y;
      else { r = [x0, y, x - 1, y, c]; out.push(r); }
      next.set(key, r);
    }
    active = next;
  }
  return out;
}

/** Number of pixels covered by a rectangle list (used for bus-time estimates). */
export function coveredPixels(rects) {
  return rects.reduce((n, r) => n + (r[2] - r[0] + 1) * (r[3] - r[1] + 1), 0);
}

// #endregion

// #region Table sizes and animation plan

/** Bytes per rectangle entry in the legacy C tables: 4 x uint16 coords + uint16 colour. */
export const RECT_BYTES = 10;

/**
 * Size every candidate encoding of an animation and pick one.
 * Byte formulas match the legacy Animation Studio `plan()` exactly:
 *   full:   rects*10 + 4 per frame
 *   delta:  delta rects*10 + initial rects*10 + 4 per frame + 4
 *   bitmap: width*height*2 per frame + 2 per frame
 * Frame 0's delta is taken against the last frame (the animation loops).
 *
 * @param {Array<ArrayLike<number>>} frames composited RGB565 frames
 * @param {number} width
 * @param {number} height
 * @param {'auto'|'full'|'delta'|'bitmap'} [mode]
 */
export function planAnimation(frames, width, height, mode = 'auto') {
  const n = frames.length;
  const full = frames.map(p => encodeRuns(p, width, height));
  const delta = frames.map((p, i) => encodeRuns(p, width, height, i ? frames[i - 1] : frames[n - 1]));
  const initial = encodeRuns(frames[0], width, height);
  const sizes = {
    full: full.reduce((s, r) => s + r.length * RECT_BYTES, 0) + n * 4,
    delta: delta.reduce((s, r) => s + r.length * RECT_BYTES, 0) + initial.length * RECT_BYTES + (n + 1) * 4,
    bitmap: width * height * 2 * n + n * 2,
  };
  let chosen = mode;
  // Stable sort keeps the legacy tie order: full, delta, bitmap.
  if (chosen === 'auto') chosen = Object.keys(sizes).sort((a, b) => sizes[a] - sizes[b])[0];
  return { full, delta, initial, sizes, mode: chosen };
}

// #endregion
