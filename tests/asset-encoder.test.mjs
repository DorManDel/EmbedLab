// Regression tests for src/asset-encoder.mjs (DEH-28 / T9).
// The legacy encoders are extracted from index.html at test time and run in a
// sandbox, so any drift between the module and the shipped page fails here.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { encodeRuns, planAnimation, coveredPixels } from '../src/asset-encoder.mjs';

// #region Legacy extraction

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

/** Return the source text of `function name(...) {...}` by brace matching. */
function extractFunction(name) {
  const start = html.indexOf(`function ${name}(`);
  assert.ok(start >= 0, `legacy function ${name} not found in index.html`);
  let depth = 0;
  for (let i = html.indexOf('{', start); i < html.length; i++) {
    if (html[i] === '{') depth++;
    else if (html[i] === '}' && --depth === 0) return html.slice(start, i + 1);
  }
  throw new Error(`unbalanced braces in ${name}`);
}

/** Build a sandbox exposing legacy rects/runs/plan for given sizes and frames. */
function legacy(width, height, frames = [], mode = 'auto') {
  const ctx = {
    W: width, H: height, aw: width, ah: height,
    af: frames.map(p => ({ p })),
    composite: f => f.p,
    q: () => ({ value: mode }),
  };
  vm.createContext(ctx);
  vm.runInContext(['rects', 'runs', 'plan'].map(extractFunction).join('\n'), ctx);
  return ctx;
}

/** Copy sandbox values into this realm (vm arrays have a foreign prototype). */
const plain = v => JSON.parse(JSON.stringify(v));

// #endregion

// #region Deterministic fixtures

/** Small seeded PRNG so fixtures are reproducible. */
function rng(seed) {
  return () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 2 ** 32);
}

/** Frame with blocky regions and a few colours, typical of pixel art. */
function blockyFrame(width, height, seed, palette = [0, 0xF800, 0x07E0, 0xFFFF]) {
  const r = rng(seed), p = new Int32Array(width * height);
  for (let k = 0; k < 12; k++) {
    const x0 = Math.floor(r() * width), y0 = Math.floor(r() * height);
    const w = 1 + Math.floor(r() * width / 3), h = 1 + Math.floor(r() * height / 3);
    const c = palette[Math.floor(r() * palette.length)];
    for (let y = y0; y < Math.min(height, y0 + h); y++)
      for (let x = x0; x < Math.min(width, x0 + w); x++) p[y * width + x] = c;
  }
  return p;
}

const SIZES = [[96, 96], [32, 24], [7, 5]];

// #endregion

// #region Tests

test('encodeRuns equals legacy rects() and runs() on full frames', () => {
  for (const [w, h] of SIZES) for (let s = 1; s <= 6; s++) {
    const p = blockyFrame(w, h, s), L = legacy(w, h);
    const mine = encodeRuns(p, w, h);
    assert.deepEqual(mine, plain(L.rects(p)), `rects ${w}x${h} seed ${s}`);
    assert.deepEqual(mine, plain(L.runs(p)), `runs ${w}x${h} seed ${s}`);
  }
});

test('encodeRuns equals legacy runs(p, prev) on delta frames', () => {
  for (const [w, h] of SIZES) for (let s = 1; s <= 6; s++) {
    const a = blockyFrame(w, h, s), b = blockyFrame(w, h, s + 100), L = legacy(w, h);
    assert.deepEqual(encodeRuns(b, w, h, a), plain(L.runs(b, a)), `${w}x${h} seed ${s}`);
  }
});

test('planAnimation equals legacy plan() for every mode', () => {
  for (const mode of ['auto', 'full', 'delta', 'bitmap']) for (let s = 1; s <= 4; s++) {
    const frames = [0, 1, 2].map(k => blockyFrame(32, 24, s * 10 + k));
    const want = legacy(32, 24, frames, mode).plan();
    const got = planAnimation(frames, 32, 24, mode);
    assert.deepEqual(got.sizes, plain(want.sizes), `sizes ${mode} ${s}`);
    assert.equal(got.mode, want.mode, `mode ${mode} ${s}`);
    assert.deepEqual(got.delta, plain(want.delta));
    assert.deepEqual(got.full, plain(want.full));
    assert.deepEqual(got.initial, plain(want.initial));
  }
});

test('blank frame encodes to nothing and identical frames give empty deltas', () => {
  const p = new Int32Array(96 * 96);
  assert.deepEqual(encodeRuns(p, 96, 96), []);
  const f = blockyFrame(96, 96, 7);
  assert.deepEqual(encodeRuns(f, 96, 96, f), []);
});

test('rectangles cover exactly the non-background pixels', () => {
  const p = blockyFrame(96, 96, 3);
  const nonZero = p.reduce((n, v) => n + (v !== 0), 0);
  assert.equal(coveredPixels(encodeRuns(p, 96, 96)), nonZero);
});

// #endregion

// #region Frozen golden fixture
// Stays valid after index.html adopts the module and the legacy functions are removed.
test('matches frozen legacy golden output', () => {
  const g = JSON.parse(readFileSync(new URL('./fixtures/asset-encoder-golden.json', import.meta.url), 'utf8'));
  const frames = g.frames.map(f => Int32Array.from(f));
  assert.deepEqual(encodeRuns(frames[0], 32, 24), g.full0);
  assert.deepEqual(planAnimation(frames, 32, 24, 'auto'), g.plan);
  // Cross-check against the live legacy page while it still contains the functions.
  assert.deepEqual(g.plan.sizes, plain(legacy(32, 24, frames, 'auto').plan().sizes));
});
// #endregion
