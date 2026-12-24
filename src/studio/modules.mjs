// Module registry for Behaviour Simulation (DEH-28 / T4).
// A module is a named, typed building block. The same ids will later map to
// Blocks, read-only graph nodes and generated C. Modules are pure apart from
// their declared state, which the runtime owns (so Reset and snapshots work).

import { u16, divTrunc, absDiff } from './intmath.mjs';

// #region Inputs and outputs

/** Button on an input pin. Output `pressed` honours the pin's active level. */
const button = {
  id: 'io.button@1',
  step(ctx, ins, p) {
    const pin = ctx.profile.pins[p.pin];
    const level = ctx.frame.pins[p.pin] ?? (pin.activeLow ? 1 : 0); // idle level if not driven
    return { pressed: pin.activeLow ? level === 0 : level === 1 };
  },
};

/** LED on an output pin, driven by a boolean input. */
const led = {
  id: 'io.led@1',
  step(ctx, ins, p) {
    ctx.out[p.pin] = ins.on ? 1 : 0;
    return {};
  },
};

/** Raw ADC samples for one channel in this tick (Input Frame provides them). */
const adcSamples = {
  id: 'io.adcSamples@1',
  step(ctx, ins, p) {
    return { samples: ctx.frame.adc[p.channel] ?? [0] };
  },
};

// #endregion

// #region Logic

/** Pulse once when the input goes false -> true (a press, for active-low buttons). */
const risingEdge = {
  id: 'logic.risingEdge@1',
  init: () => ({ prev: false }),
  step(ctx, ins, p, s) {
    const pulse = ins.in && !s.prev;
    s.prev = !!ins.in;
    return { pulse };
  },
};

/** Counter incremented by a pulse, wrapping as an unsigned C variable. */
const counter = {
  id: 'logic.counter@1',
  init: () => ({ value: 0 }),
  step(ctx, ins, p, s) {
    if (ins.inc) s.value = p.bits === 16 ? u16(s.value + 1) : (s.value + 1) % p.wrapAt;
    return { value: s.value };
  },
};

/** Boolean flipped by each pulse. */
const toggle = {
  id: 'logic.toggle@1',
  init: () => ({ on: false }),
  step(ctx, ins, p, s) {
    if (ins.pulse) s.on = !s.on;
    return { on: s.on };
  },
};

// #endregion

// #region Signal conditioning

/** Integer mean of the samples, truncated like C integer division. */
const mean = {
  id: 'signal.mean@1',
  step(ctx, ins) {
    const xs = ins.samples;
    return { value: divTrunc(xs.reduce((a, b) => a + b, 0), xs.length) };
  },
};

/**
 * Deadband: the shown value follows the input only when it moved by at least
 * `threshold`, or when the input reaches an endpoint the shown value is not at.
 */
const deadband = {
  id: 'signal.deadband@1',
  init: () => ({ shown: null }),
  step(ctx, ins, p, s) {
    const v = ins.value;
    const atEndpoint = (v === p.min || v === p.max) && s.shown !== v;
    const changed = s.shown === null || absDiff(v, s.shown) >= p.threshold || atEndpoint;
    if (changed) s.shown = v;
    return { shown: s.shown, changed };
  },
};

// #endregion

// #region Display

/**
 * Zero-padded number shown as fixed-position digits. Only digit positions whose
 * character changed are redrawn (one window write each), which is the LabC4
 * per-digit redraw. Glyph geometry is a placeholder until T2 provides the font.
 */
const digits = {
  id: 'display.digits@1',
  init: () => ({ shown: null }),
  step(ctx, ins, p, s) {
    const text = String(ins.value).padStart(p.count, '0').slice(-p.count);
    const w = p.glyph.w * p.scale, h = p.glyph.h * p.scale, pitch = (p.glyph.w + p.glyph.gap) * p.scale;
    for (let i = 0; i < p.count; i++) {
      if (s.shown && s.shown[i] === text[i]) continue;
      ctx.draw({
        op: 'glyph', node: ctx.nodeId, index: i, char: text[i],
        x: p.x + i * pitch, y: p.y, w, h,
        busBytes: w * h * 2 + ctx.profile.display.windowCommandBytes.value,
      });
    }
    s.shown = text;
    return {};
  },
};

/** Controller display mode (normal/inverse). No pixels are rewritten (ADR 0002). */
const displayMode = {
  id: 'display.mode@1',
  init: () => ({ inverse: false }),
  step(ctx, ins, p, s) {
    if (!!ins.inverse !== s.inverse) {
      s.inverse = !!ins.inverse;
      ctx.draw({ op: 'displayMode', node: ctx.nodeId, mode: s.inverse ? 'inverse' : 'normal', busBytes: 1 });
    }
    return {};
  },
};

// #endregion

export const MODULES = Object.freeze(Object.fromEntries(
  [button, led, adcSamples, risingEdge, counter, toggle, mean, deadband, digits, displayMode].map(m => [m.id, m]),
));
