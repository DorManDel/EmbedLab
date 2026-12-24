// Save/load for EmbedLab projects (.embedlab.json).
// Output is canonical (sorted object keys, 2-space indent, trailing newline) so the
// same project always produces the same bytes: diffs stay small and round-trips exact.
import { migrate, validateProject } from './schema.mjs';

// #region Errors
export class ProjectError extends Error {
  constructor(message, problems = []) {
    super(problems.length ? `${message}\n- ${problems.slice(0, 12).join('\n- ')}` : message);
    this.name = 'ProjectError';
    this.problems = problems;
  }
}
// #endregion

// #region Canonical JSON
function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === 'object') {
    const out = {};
    for (const k of Object.keys(value).sort()) if (value[k] !== undefined) out[k] = canonical(value[k]);
    return out;
  }
  return value;
}

/** Project -> canonical JSON text. Refuses to write an invalid project. */
export function serializeProject(project) {
  const problems = validateProject(project);
  if (problems.length) throw new ProjectError('Refusing to save an invalid project', problems);
  return JSON.stringify(canonical(project), null, 2) + '\n';
}
// #endregion

// #region Parsing
/** JSON text -> validated project at the current schema (migrating older files). */
export function parseProject(text) {
  let doc;
  try { doc = JSON.parse(text); } catch (e) { throw new ProjectError(`Not valid JSON: ${e.message}`); }
  let project;
  try { project = migrate(doc); } catch (e) { throw new ProjectError(e.message); }
  const problems = validateProject(project);
  if (problems.length) throw new ProjectError('Project file is invalid', problems);
  return project;
}
// #endregion

// #region Base64 helpers for RGB565 assets (browser + Node, no Buffer dependency)
/** Uint16Array (RGB565, little-endian bytes) -> base64. */
export function encodeRgb565(pixels) {
  const bytes = new Uint8Array(pixels.length * 2);
  pixels.forEach((v, i) => { bytes[i * 2] = v & 255; bytes[i * 2 + 1] = v >> 8; });
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

/** base64 -> Uint16Array (RGB565). */
export function decodeRgb565(b64) {
  const bin = atob(b64);
  const out = new Uint16Array(bin.length >> 1);
  for (let i = 0; i < out.length; i++) out[i] = bin.charCodeAt(i * 2) | (bin.charCodeAt(i * 2 + 1) << 8);
  return out;
}
// #endregion
