// Colour helpers shared by the Studio model, the rasteriser and (later) the C generator.
// The project stores colours as "#rrggbb" (editor friendly, board neutral); every
// consumer converts through these functions so preview and export quantise identically.
import { rgb565 } from '../../core.mjs';

// #region Validation
const HEX = /^#[0-9a-f]{6}$/i;

/** True when `value` is a "#rrggbb" string. */
export function isHexColor(value) {
  return typeof value === 'string' && HEX.test(value);
}
// #endregion

// #region Conversions
/** "#rrggbb" -> RGB565 integer (0..0xFFFF). Truncates low bits like the course code. */
export function hexToRgb565(hex) {
  if (!isHexColor(hex)) throw new TypeError(`Invalid colour: ${hex}`);
  const n = parseInt(hex.slice(1), 16);
  return rgb565(n >> 16, (n >> 8) & 255, n & 255);
}

/** RGB565 -> {r,g,b} 0..255, expanding 5/6-bit channels by bit replication. */
export function rgb565ToRgb(c) {
  const r5 = (c >> 11) & 31, g6 = (c >> 5) & 63, b5 = c & 31;
  return { r: (r5 << 3) | (r5 >> 2), g: (g6 << 2) | (g6 >> 4), b: (b5 << 3) | (b5 >> 2) };
}

/** RGB565 -> "#rrggbb" (the colour the display will actually show). */
export function rgb565ToHex(c) {
  const { r, g, b } = rgb565ToRgb(c);
  return '#' + [r, g, b].map(v => v.toString(16).padStart(2, '0')).join('');
}

/** "#rrggbb" -> the quantised "#rrggbb" the OLED can show. */
export function quantizeHex(hex) {
  return rgb565ToHex(hexToRgb565(hex));
}

/** RGB565 -> "0xABCD" for code previews. */
export function rgb565Literal(c) {
  return '0x' + c.toString(16).toUpperCase().padStart(4, '0');
}

/** SSD1351 inverse display mode (command 0xA7) as seen by the viewer: every bit flipped. */
export function invert565(c) {
  return (~c) & 0xFFFF;
}
// #endregion
