// Run on the S-1/S-2 branch from this folder: node dirty-region-check.mjs
// Finding (2026-12-25): 9/10 scenarios pixel-identical; layer reorder is missed (150 px differ).
// Empirical check: prev frame + changed-region ops == full redraw of next frame?
import { createProject, createComponent } from '../../../src/studio/project/schema.mjs';
import { encodeRgb565 } from '../../../src/studio/project/serialize.mjs';
import { buildDrawList, clipRect } from '../../../src/studio/render/drawlist.mjs';
import { rasterize } from '../../../src/studio/render/raster.mjs';
import { compareRedraw } from '../../../src/studio/render/metrics.mjs';

// Same grouping/merging as compareRedraw, but returning the ops to apply.
function changedOps(prev, next) {
  const cmp = compareRedraw(prev, next);
  const ops = [];
  const bbox = op => op.op === 'fill' ? { x: op.x, y: op.y, w: op.w, h: op.h } : op.clip;
  for (const r of cmp.dirtyRects) for (const op of next.ops) {
    const b = bbox(op);
    const x0 = Math.max(b.x, r.x), y0 = Math.max(b.y, r.y), x1 = Math.min(b.x + b.w, r.x + r.w), y1 = Math.min(b.y + b.h, r.y + r.h);
    if (x1 <= x0 || y1 <= y0) continue;
    const inter = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
    ops.push(op.op === 'fill' ? { ...op, ...inter } : { ...op, clip: inter });
  }
  return { ops, cmp };
}
function check(name, p0, p1) {
  const a = buildDrawList(p0, 'page-1'), b = buildDrawList(p1, 'page-1');
  const prevPx = rasterize(a, p0).pixels, fullPx = rasterize(b, p1).pixels;
  const { ops, cmp } = changedOps(a, b);
  const proj = structuredClone(p1); proj.assets.__prev = { name: 'prev', width: 96, height: 96, format: 'rgb565-base64', data: encodeRgb565(prevPx) };
  const composed = rasterize({ width: 96, height: 96, ops: [{ op: 'blit', src: '_', x: 0, y: 0, w: 96, h: 96, asset: '__prev', clip: { x: 0, y: 0, w: 96, h: 96 } }, ...ops] }, proj).pixels;
  let diff = 0; for (let i = 0; i < fullPx.length; i++) if (composed[i] !== fullPx[i]) diff++;
  console.log(`${diff === 0 ? 'EQUAL ' : 'DIFFER'} ${name}: diffPixels=${diff} changed=${cmp.changedIds.join(',')} dirty=${cmp.dirtyRects.length} bytes ${cmp.changed?.spiBytes}/${cmp.full.spiBytes}`);
}
const base = () => { const p = createProject(); const add = (t, x, y, o) => { const c = createComponent(p, t, x, y, o); p.pages[0].components.push(c); return c; };
  add('rect', 10, 10, { top: { w: 30, h: 20 }, props: { fill: '#ff0000' } });
  add('rect', 25, 20, { top: { w: 30, h: 20 }, props: { fill: '#00ff00' } });       // overlaps the first
  add('text', 12, 50, { props: { text: 'HI', color: '#ffffff' } });                  // transparent text
  add('line', 0, 70, { props: { x2: 95, y2: 90, color: '#ffff00' } });
  p.assets.a1 = { name: 'i', width: 8, height: 8, format: 'rgb565-base64', data: encodeRgb565(new Uint16Array(64).fill(0x001F)) };
  add('image', 60, 45, { props: { asset: 'a1' }, top: { w: 8, h: 8 } });
  add('text', 58, 47, { props: { text: 'X', color: '#ffffff' } });                   // text over image
  return p; };
const mut = f => { const p0 = base(), p1 = structuredClone(p0); f(p1.pages[0].components); return [p0, p1]; };
check('bottom rect recoloured (under overlap)', ...mut(c => { c[0].props.fill = '#ff00ff'; }));
check('top rect moved', ...mut(c => { c[1].x += 7; c[1].y -= 5; }));
check('rect hidden (visible=false)', ...mut(c => { c[1].visible = false; }));
check('rect resized smaller', ...mut(c => { c[0].w = 5; c[0].h = 5; }));
check('rect deleted', ...mut(c => { c.splice(1, 1); }));
check('text changed', ...mut(c => { c[2].props.text = 'HELLO'; c[2].w = 29; }));
check('diagonal line moved', ...mut(c => { c[3].y += 3; c[3].props.y2 += 3; }));
check('image moved under text', ...mut(c => { c[4].x -= 3; }));
check('layer order swapped', ...mut(c => { c.push(...c.splice(0, 1)); }));
check('moved off-screen', ...mut(c => { c[1].x = 120; }));
