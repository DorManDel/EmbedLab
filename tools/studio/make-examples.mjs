// Regenerates the reference projects in examples/ from code (node tools/studio/make-examples.mjs).
// Built through the same factories the Studio uses, so they are valid by construction.
// The RGB demo is an ORIGINAL screen inspired by the RGB Editor project's behaviour
// (no coursework code or assets). It does NOT replace the missing LabC4 counter source.
import { writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { createProject, createComponent, allocateId } from '../../src/studio/project/schema.mjs';
import { serializeProject } from '../../src/studio/project/serialize.mjs';

// #region Blank project
export function blankProject() {
  return createProject('Blank project');
}
// #endregion

// #region RGB Editor-inspired demo
export function rgbDemoProject() {
  const p = createProject('RGB mixer demo');
  const mixer = p.pages[0];
  mixer.name = 'Mixer';
  const add = (page, type, x, y, top, props) => { const c = createComponent(p, type, x, y, { top, props }); page.components.push(c); return c; };

  add(mixer, 'text', 6, 4, { name: 'title' }, { text: 'RGB MIXER', color: '#ffffff' });
  add(mixer, 'line', 6, 13, { name: 'rule' }, { x2: 89, y2: 13, color: '#7c6cf0' });
  const r = add(mixer, 'slider', 18, 20, { name: 'red', w: 70, h: 8 }, { value: 614, fill: '#ff3b30' });
  const g = add(mixer, 'slider', 18, 34, { name: 'green', w: 70, h: 8 }, { value: 358, fill: '#34c759' });
  const b = add(mixer, 'slider', 18, 48, { name: 'blue', w: 70, h: 8 }, { value: 818, fill: '#0a84ff' });
  add(mixer, 'text', 6, 21, { name: 'labelR' }, { text: 'R', color: '#ff8a80' });
  add(mixer, 'text', 6, 35, { name: 'labelG' }, { text: 'G', color: '#9be7a8' });
  add(mixer, 'text', 6, 49, { name: 'labelB' }, { text: 'B', color: '#8ab8ff' });
  const swatch = add(mixer, 'rect', 34, 62, { name: 'swatch', w: 28, h: 12 }, { fill: '#9a59cc', stroke: '#ffffff', strokeWidth: 1 });
  const bS1 = add(mixer, 'button', 4, 80, { name: 'btnS1', w: 42, h: 13 }, { label: 'S1 NXT' });
  const bS2 = add(mixer, 'button', 50, 80, { name: 'btnS2', w: 42, h: 13 }, { label: 'S2 INV' });

  const about = { id: allocateId(p, 'page'), name: 'About', background: '#101018', components: [] };
  p.pages.push(about);
  add(about, 'rect', 2, 2, { name: 'frame', w: 92, h: 92 }, { fill: '#101018', stroke: '#7c6cf0', strokeWidth: 1 });
  add(about, 'text', 19, 8, { name: 'heading' }, { text: 'EMBED', color: '#b5a1ff', scale: 2 });
  add(about, 'text', 39, 25, { name: 'heading2' }, { text: 'LAB', color: '#7c6cf0' });
  add(about, 'text', 8, 38, { name: 'help1' }, { text: 'S1  select', color: '#ffffff' });
  add(about, 'text', 8, 50, { name: 'help2' }, { text: 'POT value', color: '#ffffff' });
  add(about, 'text', 8, 62, { name: 'help3' }, { text: 'S2  invert', color: '#ffffff' });
  add(about, 'text', 8, 78, { name: 'note' }, { text: 'simulated', color: '#9a9cb0' });

  const focus = allocateId(p, 'bind');
  p.bindings.push(
    { id: focus, kind: 'cycleFocus', input: 'S1', targets: [r.id, g.id, b.id] },
    { id: allocateId(p, 'bind'), kind: 'setValue', input: 'POT', focusOf: focus, prop: 'value' },
    { id: allocateId(p, 'bind'), kind: 'toggleInverse', input: 'S2' },
    { id: allocateId(p, 'bind'), kind: 'ledFollows', input: 'S1', led: 'LED1' },
    { id: allocateId(p, 'bind'), kind: 'ledFollows', input: 'S2', led: 'LED2' },
    { id: allocateId(p, 'bind'), kind: 'buttonFollows', input: 'S1', target: bS1.id },
    { id: allocateId(p, 'bind'), kind: 'buttonFollows', input: 'S2', target: bS2.id },
    { id: allocateId(p, 'bind'), kind: 'rgbLed', r: r.id, g: g.id, b: b.id, swatch: swatch.id },
  );
  return p;
}
// #endregion

// #region CLI
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const out = join(dirname(fileURLToPath(import.meta.url)), '../../examples');
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, 'blank.embedlab.json'), serializeProject(blankProject()));
  writeFileSync(join(out, 'rgb-mixer-demo.embedlab.json'), serializeProject(rgbDemoProject()));
  console.log('wrote examples/blank.embedlab.json, examples/rgb-mixer-demo.embedlab.json');
}
// #endregion
