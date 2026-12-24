// Board Profile: PIC24FJ256GA7 Curiosity (DM240016) + MikroE OLED C click (DEH-28 / T4).
// Data only. Each fact carries an evidence label:
//   documented = vendor data sheet / product page; reported = owner spec, not yet
//   checked against the lab source (T2); unknown = must be supplied.

export const PIC24_CURIOSITY_OLEDC = Object.freeze({
  id: 'pic24fj256ga705-curiosity-oledc',
  version: 1,

  // #region MCU (documented: DS30010118)
  mcu: {
    part: 'PIC24FJ256GA705',
    sramBytes: { value: 16384, evidence: 'documented' },
    flashBytes: { value: 262144, evidence: 'documented' },
    intBits: { value: 16, evidence: 'documented' }, // XC16 int
  },
  // #endregion

  // #region Inputs and outputs (reported until T2 verifies pin mapping)
  pins: {
    S1: { pin: 'RA11', dir: 'in', activeLow: true, evidence: 'reported' },
    S2: { pin: 'RA12', dir: 'in', activeLow: true, evidence: 'reported' },
    LED1: { pin: 'RA8', dir: 'out', activeHigh: true, evidence: 'reported' },
    LED2: { pin: 'RA9', dir: 'out', activeHigh: true, evidence: 'reported' },
  },
  adc: { POT: { channel: 'AN8', bits: 10, max: 1023, evidence: 'reported' } },
  // #endregion

  // #region Display (documented controller; geometry of glyphs unknown)
  display: {
    controller: 'SSD1351',
    width: 96, height: 96, pixelFormat: 'RGB565',
    hasOwnFramebuffer: { value: true, evidence: 'documented' },
    supportsInverseMode: { value: true, evidence: 'documented' },
    // Command bytes to open a window: 15h + 2, 75h + 2, 5Ch.
    windowCommandBytes: { value: 7, evidence: 'documented' },
    spiClockHz: { value: null, evidence: 'unknown' },
  },
  // #endregion

  // #region Capabilities
  capabilities: ['gpio', 'adc10', 'display.window', 'display.inverse'],
  renderStrategy: 'regions', // ADR 0002: no MCU framebuffer on this profile
  // #endregion
});
