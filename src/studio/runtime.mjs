// Deterministic Behaviour Simulation runtime (DEH-28 / T4, ADR 0003).
// Executes a Project Document's ordered nodes once per Tick. Time is injected by
// the caller; nothing here reads a clock, so Play, Step and Reset are reproducible.

import { MODULES } from './modules.mjs';

// #region Document validation

/** Reject documents that reference unknown modules, nodes or parameters. */
export function validateDocument(doc) {
  const errors = [];
  if (doc.schemaVersion !== 1) errors.push(`unsupported schemaVersion ${doc.schemaVersion}`);
  const seen = new Set();
  for (const n of doc.nodes) {
    if (!MODULES[n.module]) errors.push(`${n.id}: unknown module ${n.module}`);
    for (const [port, ref] of Object.entries(n.inputs ?? {})) {
      const [kind, name] = ref.split(':');
      if (kind === 'node' && !seen.has(name.split('.')[0])) errors.push(`${n.id}.${port}: ${name} is not an earlier node`);
      if (kind === 'param' && !(name in doc.params)) errors.push(`${n.id}.${port}: unknown param ${name}`);
    }
    seen.add(n.id);
  }
  return errors;
}

// #endregion

// #region Runtime

/**
 * @param {object} doc     Project Document v1
 * @param {object} profile Board Profile
 * @returns {{reset(): void, step(frame: {pins?: object, adc?: object}, dtMs: number): object, trace: object[]}}
 */
export function createRuntime(doc, profile) {
  const errors = validateDocument(doc);
  if (errors.length) throw new Error('invalid Project Document: ' + errors.join('; '));

  let t, state, trace;

  /** Resolve a node parameter: literal, or `param:NAME` from the document. */
  const param = v => (typeof v === 'string' && v.startsWith('param:') ? doc.params[v.slice(6)] : v);

  function reset() {
    t = 0;
    trace = [];
    state = Object.fromEntries(doc.nodes.map(n => [n.id, MODULES[n.module].init?.() ?? {}]));
  }

  function step(frame = {}, dtMs = doc.tickMs) {
    const values = {}, out = {}, drawOps = [];
    const full = { pins: frame.pins ?? {}, adc: frame.adc ?? {} };
    for (const n of doc.nodes) {
      const m = MODULES[n.module];
      const ins = {};
      for (const [port, ref] of Object.entries(n.inputs ?? {})) {
        const [kind, name] = ref.split(':');
        if (kind === 'node') { const [id, o] = name.split('.'); ins[port] = values[id][o]; }
        else if (kind === 'param') ins[port] = doc.params[name];
      }
      const p = Object.fromEntries(Object.entries(n.params ?? {}).map(([k, v]) => [k, param(v)]));
      const ctx = { profile, frame: full, out, nodeId: n.id, draw: op => drawOps.push(op) };
      values[n.id] = m.step(ctx, ins, p, state[n.id]);
    }
    const result = {
      t,
      outputs: out,
      vars: Object.fromEntries((doc.watch ?? []).map(w => [w, w.split('.').reduce((o, k) => o?.[k], { ...values, state })])),
      drawOps,
      busBytesEstimated: drawOps.reduce((s, o) => s + o.busBytes, 0),
    };
    trace.push(result);
    t += dtMs;
    return result;
  }

  reset();
  return { reset, step, get trace() { return trace; } };
}

// #endregion
