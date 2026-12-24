// S-1 acceptance: editing commands, layer order, pages and undo/redo.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Editor, resizePatch } from '../../../src/studio/project/editor.mjs';
import { createProject, validateProject, TYPE_NAMES } from '../../../src/studio/project/schema.mjs';
import { rgbDemoProject } from '../../../tools/studio/make-examples.mjs';

const valid = ed => assert.deepEqual(validateProject(ed.project), []);

// #region Components
test('create interface from blank: add all six types, each selected and valid', () => {
  const ed = new Editor(createProject());
  const ids = TYPE_NAMES.map(t => ed.add(t));
  assert.equal(ed.page.components.length, 6);
  assert.deepEqual(ed.selection, [ids.at(-1)]);
  assert.deepEqual(new Set(ids).size, 6);
  valid(ed);
});

test('move, resize and property edits clamp to integers and keep text size derived', () => {
  const ed = new Editor(createProject());
  const r = ed.add('rect', 10, 10);
  ed.move([r], 3, -2);
  assert.deepEqual([ed.component(r).x, ed.component(r).y], [13, 8]);
  ed.update(r, resizePatch(ed.component(r), { x: 5.6, y: 4.2, w: 30.4, h: 0 }));
  assert.deepEqual([ed.component(r).x, ed.component(r).y, ed.component(r).w, ed.component(r).h], [6, 4, 30, 1]);
  ed.update(r, { props: { fill: '#ABCDEF', strokeWidth: 99 } });
  assert.equal(ed.component(r).props.fill, '#abcdef');
  assert.equal(ed.component(r).props.strokeWidth, 8);
  const t = ed.add('text', 0, 0);
  ed.update(t, { props: { text: 'HELLO', scale: 2 } });
  assert.deepEqual([ed.component(t).w, ed.component(t).h], [58, 14]);
  const l = ed.add('line', 0, 0);
  ed.move([l], 2, 2);
  assert.deepEqual([ed.component(l).props.x2, ed.component(l).props.y2], [32, 2]);
  valid(ed);
});

test('duplicate creates new ids above the original with a +4/+4 offset', () => {
  const ed = new Editor(createProject());
  const a = ed.add('button', 10, 10);
  const [copy] = ed.duplicate([a]);
  assert.notEqual(copy, a);
  assert.deepEqual([ed.component(copy).x, ed.component(copy).y], [14, 14]);
  assert.deepEqual(ed.page.components.map(c => c.id), [a, copy]);
  assert.deepEqual(ed.selection, [copy]);
  valid(ed);
});

test('delete removes components and prunes bindings that referenced them', () => {
  const ed = new Editor(rgbDemoProject());
  const red = ed.page.components.find(c => c.name === 'red').id;
  const before = ed.project.bindings.length;
  ed.remove([red]);
  assert.equal(ed.component(red), null);
  assert.ok(!JSON.stringify(ed.project.bindings).includes(`"${red}"`));
  assert.equal(ed.project.bindings.length, before - 1); // rgbLed loses a channel -> removed
  valid(ed);
});

test('layer ordering: up, down, top, bottom', () => {
  const ed = new Editor(createProject());
  const [a, b, c] = ['rect', 'text', 'line'].map(t => ed.add(t));
  ed.reorder(a, 'top');
  assert.deepEqual(ed.page.components.map(x => x.id), [b, c, a]);
  ed.reorder(a, 'down');
  assert.deepEqual(ed.page.components.map(x => x.id), [b, a, c]);
  ed.reorder(c, 'bottom');
  assert.deepEqual(ed.page.components.map(x => x.id), [c, b, a]);
  ed.reorder(c, 'up');
  assert.deepEqual(ed.page.components.map(x => x.id), [b, c, a]);
});
// #endregion

// #region Pages
test('pages: add, rename, duplicate (new component ids), delete; last page is protected', () => {
  const ed = new Editor(createProject());
  ed.add('rect');
  const p1 = ed.pageId;
  const p2 = ed.addPage();
  assert.equal(ed.pageId, p2);
  ed.renamePage(p2, '  Settings  ');
  assert.equal(ed.page.name, 'Settings');
  ed.setPage(p1);
  const p3 = ed.duplicatePage(p1);
  const [orig] = ed.project.pages[0].components, [dup] = ed.project.pages[1].components;
  assert.notEqual(orig.id, dup.id);
  assert.equal(ed.pageId, p3);
  assert.equal(ed.deletePage(p3), true);
  assert.equal(ed.deletePage(p2), true);
  assert.equal(ed.deletePage(p1), false);
  assert.equal(ed.project.pages.length, 1);
  valid(ed);
});
// #endregion

// #region Undo / redo
test('undo/redo restore exact previous documents; a gesture is one undo step', () => {
  const ed = new Editor(createProject());
  const snapshots = [structuredClone(ed.project)];
  const id = ed.add('slider'); snapshots.push(structuredClone(ed.project));
  ed.update(id, { props: { value: 100 } }); snapshots.push(structuredClone(ed.project));
  ed.beginGesture();
  for (let i = 1; i <= 10; i++) ed.updateGesture(d => { d.pages[0].components[0].x = 20 + i; });
  ed.commitGesture('Drag'); snapshots.push(structuredClone(ed.project));
  assert.equal(ed.component(id).x, 30);
  for (let i = snapshots.length - 2; i >= 0; i--) { ed.undo(); assert.deepEqual(ed.project, snapshots[i]); }
  assert.equal(ed.canUndo, false);
  for (let i = 1; i < snapshots.length; i++) { ed.redo(); assert.deepEqual(ed.project, snapshots[i]); }
  assert.equal(ed.canRedo, false);
});

test('a cancelled gesture leaves no history entry and no change', () => {
  const ed = new Editor(createProject());
  const id = ed.add('rect', 1, 1);
  const n = ed.historyLabels.length;
  ed.beginGesture(); ed.updateGesture(d => { d.pages[0].components[0].x = 50; });
  assert.equal(ed.component(id).x, 50);
  ed.cancelGesture();
  assert.equal(ed.component(id).x, 1);
  assert.equal(ed.historyLabels.length, n);
});
// #endregion
