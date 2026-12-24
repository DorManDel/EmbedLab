// Fixed-width C integer semantics for Behaviour Simulation (DEH-28 / T4).
// XC16 `int` is 16-bit. Every arithmetic step the simulator performs on target
// variables goes through these helpers, so JS numbers never drift from C results.

// #region Wrapping conversions

/** Wrap to uint16_t (0..65535). */
export const u16 = v => v & 0xFFFF;

/** Wrap to int16_t (-32768..32767). */
export const i16 = v => (v << 16) >> 16;

/** Wrap to uint32_t. */
export const u32 = v => v >>> 0;

// #endregion

// #region Arithmetic

/** C integer division: truncates toward zero. Division by zero is a modelling error, not UB to hide. */
export function divTrunc(a, b) {
  if (b === 0) throw new RangeError('division by zero in simulated C');
  return Math.trunc(a / b);
}

/** |a - b| computed in a signed type wide enough for 16-bit inputs, as `abs((int32_t)a - b)`. */
export const absDiff = (a, b) => Math.abs(a - b);

// #endregion
