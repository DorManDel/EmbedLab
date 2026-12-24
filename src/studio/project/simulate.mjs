// Minimal Run-mode simulation of the six binding kinds in schema.mjs (S-2).
// NOT a general behaviour engine and NOT hardware-verified: it only shows how the
// board inputs (S1, S2, POT) would drive the UI and the simulated LEDs / RGB LED.
// All functions are pure: they return a new state and never touch the project.
import { rgb565ToHex, hexToRgb565 } from './color.mjs';

// #region State
/** Initial simulation state for a project. POT starts mid-scale. */
export function createSimulation(project) {
  const state = { inputs: { S1: false, S2: false, POT: 512 }, focus: {}, inverse: false,
    leds: { LED1: false, LED2: false }, values: {}, rgb: null, events: 0 };
  for (const b of project.bindings) if (b.kind === 'cycleFocus') state.focus[b.id] = 0;
  return recomputeRgb(project, state);
}

function compById(project, id) {
  for (const p of project.pages) for (const c of p.components) if (c.id === id) return c;
  return null;
}
/** Current value of a component property: simulated override first, then the design value. */
export function simValue(project, state, id, prop) {
  return state.values[id]?.[prop] ?? compById(project, id)?.props[prop];
}
function setValue(state, id, prop, v) { state.values[id] = { ...(state.values[id] ?? {}), [prop]: v }; }
function focusTarget(project, state, bindingId) {
  const b = project.bindings.find(x => x.id === bindingId);
  return b ? b.targets[state.focus[bindingId] % b.targets.length] : undefined;
}
// #endregion

// #region Input handling
/**
 * Applies one board input. S1/S2 take a boolean level (true = pressed; the real
 * board is active-low, the simulator models the logical pressed state).
 * POT takes 0..1023 (10-bit ADC on AN8).
 */
export function simInput(project, prev, input, value) {
  const s = structuredClone(prev);
  s.events += 1;
  if (input === 'POT') {
    s.inputs.POT = Math.max(0, Math.min(1023, Math.round(value)));
    for (const b of project.bindings) if (b.kind === 'setValue' && b.input === 'POT') {
      const id = b.focusOf !== undefined ? focusTarget(project, s, b.focusOf) : b.target;
      const c = id && compById(project, id); if (!c) continue;
      const lo = c.props.min ?? 0, hi = c.props.max ?? 1023;
      setValue(s, id, b.prop, lo + Math.round(s.inputs.POT * (hi - lo) / 1023));
    }
  } else if (input === 'S1' || input === 'S2') {
    const pressed = !!value, rising = pressed && !s.inputs[input];
    s.inputs[input] = pressed;
    for (const b of project.bindings) {
      if (b.input !== input) continue;
      if (b.kind === 'ledFollows') s.leds[b.led] = pressed;
      if (b.kind === 'buttonFollows') setValue(s, b.target, 'pressed', pressed);
      if (!rising) continue;
      if (b.kind === 'cycleFocus') s.focus[b.id] = (s.focus[b.id] + 1) % b.targets.length;
      if (b.kind === 'toggleInverse') s.inverse = !s.inverse;
    }
  }
  return recomputeRgb(project, s);
}

/** Simulated RGB LED colour from the three slider values (0..255 per channel). */
function recomputeRgb(project, s) {
  const b = project.bindings.find(x => x.kind === 'rgbLed');
  if (!b) { s.rgb = null; return s; }
  const ch = id => {
    const c = compById(project, id); if (!c) return 0;
    const v = simValue(project, s, id, 'value'), lo = c.props.min, hi = c.props.max;
    return Math.round(((v - lo) / (hi - lo)) * 255);
  };
  s.rgb = { r: ch(b.r), g: ch(b.g), b: ch(b.b) };
  if (b.swatch) {
    const hex = '#' + [s.rgb.r, s.rgb.g, s.rgb.b].map(v => v.toString(16).padStart(2, '0')).join('');
    setValue(s, b.swatch, 'fill', rgb565ToHex(hexToRgb565(hex))); // what the OLED would show
  }
  return s;
}
// #endregion

// #region Draw-list overrides
/** { componentId: { props, focused } } for buildDrawList in Run mode. */
export function simOverrides(project, state) {
  const out = {};
  for (const [id, props] of Object.entries(state.values)) out[id] = { props: { ...props } };
  for (const b of project.bindings) if (b.kind === 'cycleFocus') {
    const id = focusTarget(project, state, b.id);
    if (id) out[id] = { ...(out[id] ?? {}), focused: true };
  }
  return out;
}
// #endregion
