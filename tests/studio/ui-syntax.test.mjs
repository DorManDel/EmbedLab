// CI guard for the browser-only Studio modules (they need a DOM, so CI cannot run them):
// every UI module must at least parse, and studio.html must reference the app entry.
// Full browser acceptance lives in tools/e2e/studio_acceptance.py (Playwright).
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = new URL('../../', import.meta.url);

test('Studio UI modules parse (node --check)', () => {
  const dir = new URL('src/studio/ui/', root);
  const files = readdirSync(dir).filter(f => f.endsWith('.mjs'));
  assert.ok(files.length >= 3);
  for (const f of files) execFileSync(process.execPath, ['--check', fileURLToPath(new URL(f, dir))]);
});

test('studio.html loads the app module and keeps the legacy page separate', () => {
  const html = readFileSync(new URL('studio.html', root), 'utf8');
  assert.match(html, /<script type="module" src="src\/studio\/ui\/app\.mjs"><\/script>/);
  assert.doesNotMatch(readFileSync(new URL('index.html', root), 'utf8'), /studio\/ui\/app\.mjs/);
});
