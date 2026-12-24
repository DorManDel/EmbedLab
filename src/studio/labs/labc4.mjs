// LabC4 Counter/ADC as a Project Document v1 (DEH-28 / T4 Lab Fixture).
// Behaviour is reconstructed from the owner's spec (evidence: reported) until the
// working main.c is provided (T2). Node order is the execution order per Tick.

export const LABC4 = Object.freeze({
  schemaVersion: 1,
  id: 'labc4-counter-adc',
  board: 'pic24fj256ga705-curiosity-oledc',
  tickMs: 20, // reported: course reference loop delay

  // #region Parameters (editable from any Editor)
  params: {
    POT_THRESHOLD: 10,  // reported
    ADC_SAMPLES: 4,     // reported: mean of 4
    COUNTER_BITS: 16,   // assumed uint16_t until T2 confirms the type
  },
  // #endregion

  // #region Nodes
  nodes: [
    { id: 's1', module: 'io.button@1', params: { pin: 'S1' } },
    { id: 's2', module: 'io.button@1', params: { pin: 'S2' } },
    { id: 'led1', module: 'io.led@1', params: { pin: 'LED1' }, inputs: { on: 'node:s1.pressed' } },
    { id: 'led2', module: 'io.led@1', params: { pin: 'LED2' }, inputs: { on: 'node:s2.pressed' } },
    { id: 's1Edge', module: 'logic.risingEdge@1', inputs: { in: 'node:s1.pressed' } },
    { id: 's2Edge', module: 'logic.risingEdge@1', inputs: { in: 'node:s2.pressed' } },
    { id: 'count', module: 'logic.counter@1', params: { bits: 'param:COUNTER_BITS', wrapAt: 100000 }, inputs: { inc: 'node:s1Edge.pulse' } },
    { id: 'inverse', module: 'logic.toggle@1', inputs: { pulse: 'node:s2Edge.pulse' } },
    { id: 'pot', module: 'io.adcSamples@1', params: { channel: 'POT' } },
    { id: 'potMean', module: 'signal.mean@1', inputs: { samples: 'node:pot.samples' } },
    { id: 'potShown', module: 'signal.deadband@1', params: { threshold: 'param:POT_THRESHOLD', min: 0, max: 1023 }, inputs: { value: 'node:potMean.value' } },
    // Glyph 5x7 + 1 gap at scale 2 is a placeholder (font metrics unknown until T2).
    { id: 'countText', module: 'display.digits@1', params: { count: 5, x: 18, y: 20, scale: 2, glyph: { w: 5, h: 7, gap: 1 } }, inputs: { value: 'node:count.value' } },
    { id: 'potText', module: 'display.digits@1', params: { count: 4, x: 24, y: 60, scale: 2, glyph: { w: 5, h: 7, gap: 1 } }, inputs: { value: 'node:potShown.shown' } },
    { id: 'mode', module: 'display.mode@1', inputs: { inverse: 'node:inverse.on' } },
  ],
  // #endregion

  watch: ['count.value', 'inverse.on', 'potMean.value', 'potShown.shown'],
});
