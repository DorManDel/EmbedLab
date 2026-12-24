# EmbedLab Studio S-1/S-2 browser acceptance (Playwright, Chrome channel).
# Usage:  python3 -m http.server 8790   (repo root)   then
#         python3 tools/e2e/studio_acceptance.py http://127.0.0.1:8790 docs/evidence/S2-studio-2026-12-25
# Writes results.json, screenshots at four viewports and demo frames. Exit code 1 on any failed check.
import json, os, sys, tempfile, struct, zlib
from playwright.sync_api import sync_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8790'
OUT = sys.argv[2] if len(sys.argv) > 2 else 'docs/evidence/S2-studio-2026-12-25'
os.makedirs(OUT, exist_ok=True)
results, frames = [], []

# region helpers
def check(name, ok, detail=''):
    results.append({'check': name, 'pass': bool(ok), 'detail': detail})
    print(('PASS ' if ok else 'FAIL ') + name + (f'  [{detail}]' if detail else ''))

def js(pg, expr):
    return pg.evaluate(expr)

def comps(pg):
    return js(pg, 'window.__studio.editor.page.components')

def to_css(pg, x, y):
    """Display pixel (x,y) -> page CSS coordinates of that pixel's centre."""
    box = pg.locator('#screen').bounding_box()
    z = js(pg, 'window.__studio.stage.zoom')
    return box['x'] + (x + .5) * z, box['y'] + (y + .5) * z, z

def drag(pg, x0, y0, x1, y1):
    ax, ay, _ = to_css(pg, x0, y0); bx, by, _ = to_css(pg, x1, y1)
    pg.mouse.move(ax, ay); pg.mouse.down()
    for i in range(1, 9): pg.mouse.move(ax + (bx - ax) * i / 8, ay + (by - ay) * i / 8)
    pg.mouse.up()

def png_bytes(w, h, rgb):
    raw = b''.join(b'\x00' + bytes(rgb) * w for _ in range(h))
    chunk = lambda t, d: struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
    return b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 2, 0, 0, 0)) + chunk(b'IDAT', zlib.compress(raw)) + chunk(b'IEND', b'')

def snap(pg, label):
    path = f'{OUT}/demo-{len(frames):02d}.png'; pg.screenshot(path=path); frames.append({'file': os.path.basename(path), 'step': label})
# endregion

with sync_playwright() as p:
    browser = p.chromium.launch(channel='chrome', args=['--no-sandbox'])

    # region Desktop: create an interface from scratch
    ctx = browser.new_context(viewport={'width': 1440, 'height': 900}, accept_downloads=True)
    pg = ctx.new_page(); errors = []
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto(f'{BASE}/studio.html'); pg.wait_for_timeout(500)
    pg.click('#newBtn'); pg.wait_for_timeout(150)
    check('starts from a blank project', len(comps(pg)) == 0)
    snap(pg, 'Blank project')

    pg.click('[data-add="rect"]'); pg.wait_for_timeout(100)
    c = comps(pg)[0]
    check('add rectangle from palette (selected, integer coords)', c['type'] == 'rect' and js(pg, 'window.__studio.editor.selection')[0] == c['id'], f"{c['x']},{c['y']} {c['w']}x{c['h']}")
    drag(pg, c['x'] + 4, c['y'] + 4, c['x'] + 24, c['y'] - 16); pg.wait_for_timeout(100)
    c2 = comps(pg)[0]
    check('drag moves by whole pixels', (c2['x'], c2['y']) == (c['x'] + 20, c['y'] - 20), f"{c2['x']},{c2['y']}")
    hx, hy = c2['x'] + c2['w'], c2['y'] + c2['h']
    drag(pg, hx - .5, hy - .5, hx + 9.5, hy + 5.5); pg.wait_for_timeout(100)
    c3 = comps(pg)[0]
    check('resize with the SE handle', (c3['w'], c3['h']) == (c2['w'] + 10, c2['h'] + 6), f"{c3['w']}x{c3['h']}")
    hexin = pg.locator('[data-f="props.fill"][data-hex]'); hexin.fill('#ff8800'); hexin.press('Enter'); pg.wait_for_timeout(100)
    fill_op = js(pg, "(()=>{const s=window.__studio;return null})()")
    check('edit fill colour in the inspector (RGB565 shown)', comps(pg)[0]['props']['fill'] == '#ff8800' and '0xFC40' in pg.inner_text('#inspector'))
    sw = pg.locator('[data-f="props.strokeWidth"]'); sw.fill('2'); sw.press('Enter'); pg.wait_for_timeout(100)
    check('edit stroke width', comps(pg)[0]['props']['strokeWidth'] == 2)
    snap(pg, 'Rectangle drawn, moved, resized, recoloured')

    pg.click('[data-add="text"]'); pg.wait_for_timeout(100)
    ti = pg.locator('[data-f="props.text"]'); ti.fill('HELLO'); ti.press('Tab'); pg.wait_for_timeout(100)
    t = [x for x in comps(pg) if x['type'] == 'text'][0]
    check('text component: content edit updates derived size', t['props']['text'] == 'HELLO' and t['w'] == 29 and t['h'] == 7, f"{t['w']}x{t['h']}")
    pg.locator('[data-f="x"]').fill('4'); pg.locator('[data-f="x"]').press('Enter')
    pg.locator('[data-f="y"]').fill('4'); pg.locator('[data-f="y"]').press('Enter'); pg.wait_for_timeout(100)
    for kind in ['line', 'button', 'slider']: pg.click(f'[data-add="{kind}"]'); pg.wait_for_timeout(80)
    pg.locator('[data-f="y"]').fill('80'); pg.locator('[data-f="y"]').press('Enter'); pg.wait_for_timeout(80)
    tmp = os.path.join(tempfile.mkdtemp(), 'logo.png'); open(tmp, 'wb').write(png_bytes(12, 10, (0x20, 0xc0, 0xff)))
    with pg.expect_file_chooser() as fc: pg.click('[data-add="image"]')
    fc.value.set_files(tmp); pg.wait_for_timeout(400)
    img = [x for x in comps(pg) if x['type'] == 'image']
    check('image component from a PNG (minimal static asset path)', len(img) == 1 and img[0]['w'] == 12 and len(js(pg, 'window.__studio.editor.project.assets')) == 1)
    types = sorted(x['type'] for x in comps(pg))
    check('all six component types created', types == sorted(['rect', 'text', 'line', 'button', 'slider', 'image']), ','.join(types))
    snap(pg, 'All six component types')

    rect_id = [x for x in comps(pg) if x['type'] == 'rect'][0]['id']
    pg.click(f'[data-layer="{rect_id}"]'); pg.click('#lyTop'); pg.wait_for_timeout(80)
    check('layer order: bring to front', comps(pg)[-1]['id'] == rect_id)
    pg.click('#lyBottom'); pg.wait_for_timeout(80)
    check('layer order: send to back', comps(pg)[0]['id'] == rect_id)
    n = len(comps(pg))
    pg.locator('#screen').focus(); pg.keyboard.press('Control+d'); pg.wait_for_timeout(80)
    check('duplicate (Ctrl+D)', len(comps(pg)) == n + 1)
    x_before = [x for x in comps(pg) if x['id'] == js(pg, 'window.__studio.editor.selection[0]')][0]['x']
    pg.keyboard.press('ArrowRight'); pg.wait_for_timeout(60)
    x_after = [x for x in comps(pg) if x['id'] == js(pg, 'window.__studio.editor.selection[0]')][0]['x']
    check('keyboard nudge (ArrowRight = 1 px)', x_after == x_before + 1)
    pg.keyboard.press('Delete'); pg.wait_for_timeout(80)
    check('delete (Del)', len(comps(pg)) == n)
    pg.click('#undo'); pg.wait_for_timeout(60)
    check('undo restores the deleted component', len(comps(pg)) == n + 1)
    pg.click('#redo'); pg.wait_for_timeout(60)
    check('redo deletes it again', len(comps(pg)) == n)

    pg.select_option('#snap', '4')
    s = [x for x in comps(pg) if x['type'] == 'slider'][0]
    drag(pg, s['x'] + 2, s['y'] + 2, s['x'] + 9, s['y'] - 3); pg.wait_for_timeout(80)
    s2 = [x for x in comps(pg) if x['id'] == s['id']][0]
    check('pixel-grid snapping (4 px)', s2['x'] % 4 == 0 and s2['y'] % 4 == 0, f"{s2['x']},{s2['y']}")
    pg.select_option('#snap', '1')
    z0 = js(pg, 'window.__studio.stage.zoom'); pg.click('#zoomIn'); pg.wait_for_timeout(60)
    check('canvas zoom in', js(pg, 'window.__studio.stage.zoom') > z0)
    pg.click('#zoomFit'); pg.wait_for_timeout(60)

    pg.click('#pageAdd'); pg.wait_for_timeout(80)
    pg.click('#pageRename'); pg.wait_for_timeout(80)
    ren = pg.locator('[data-rename]'); ren.fill('Settings'); ren.press('Enter'); pg.wait_for_timeout(80)
    pages = js(pg, 'window.__studio.editor.project.pages.map(p=>p.name)')
    check('pages: add + rename', pages[-1] == 'Settings' and len(pages) == 2, ','.join(pages))
    pg.click('#pageDup'); pg.wait_for_timeout(80)
    check('pages: duplicate', len(js(pg, 'window.__studio.editor.project.pages')) == 3)
    pg.click('#pageDel'); pg.wait_for_timeout(80)
    check('pages: delete', len(js(pg, 'window.__studio.editor.project.pages')) == 2)
    pg.click('[data-page]'); pg.wait_for_timeout(80)
    pg.locator('#projectName').fill('Acceptance UI'); pg.locator('#projectName').press('Enter'); pg.wait_for_timeout(80)
    snap(pg, 'Two pages, layers ordered')

    with pg.expect_download() as dl: pg.click('#saveBtn')
    saved_path = os.path.join(OUT, 'acceptance-ui.embedlab.json'); dl.value.save_as(saved_path)
    saved = open(saved_path).read()
    pg.click('#newBtn'); pg.wait_for_timeout(100)
    pg.set_input_files('#openFile', saved_path); pg.wait_for_timeout(300)
    reser = js(pg, "import('./src/studio/project/serialize.mjs').then(m=>m.serializeProject(window.__studio.editor.project))")
    check('save -> reopen round-trip is byte-identical', reser == saved, f'{len(saved)} bytes')
    check('no page errors during editing', not errors, '; '.join(errors[:3]))
    # endregion

    # region Run mode: simulated board on the RGB demo
    pg.select_option('#examples', 'examples/rgb-mixer-demo.embedlab.json'); pg.wait_for_timeout(400)
    before = comps(pg)
    pg.click('#modeRun'); pg.wait_for_timeout(100)
    drag(pg, before[2]['x'] + 2, before[2]['y'] + 2, before[2]['x'] + 20, before[2]['y'] + 20); pg.wait_for_timeout(80)
    check('Run mode does not edit the design', comps(pg) == before)
    st = lambda: js(pg, 'window.__studio.sim')
    names = {x['name']: x['id'] for x in before}
    b1 = pg.locator('#hwS1').bounding_box()
    pg.mouse.move(b1['x'] + 20, b1['y'] + 20); pg.mouse.down(); pg.wait_for_timeout(80)
    led_on = 'on' in pg.get_attribute('#led1', 'class')
    pg.mouse.up(); pg.wait_for_timeout(80)
    check('S1 press: LED1 lit while held, focus moves red -> green', led_on and st()['focus'] and list(st()['focus'].values())[0] == 1)
    js(pg, "(()=>{const p=document.getElementById('pot');p.value=1023;p.dispatchEvent(new Event('input'))})()"); pg.wait_for_timeout(100)
    check('POT sets the focused slider (green = 1023)', st()['values'][names['green']]['value'] == 1023)
    pg.click('#hwS2'); pg.wait_for_timeout(100)
    check('S2 toggles inverse display', st()['inverse'] is True)
    rgb = st()['rgb']; bg = pg.evaluate("getComputedStyle(document.getElementById('rgbLed')).backgroundColor")
    check('simulated RGB LED follows the sliders', bg == f"rgb({rgb['r']}, {rgb['g']}, {rgb['b']})" and rgb['g'] == 255, bg)
    check('performance panel compares full vs changed-region redraw', 'Changed regions only' in pg.inner_text('#perf') and 'simulated' in pg.inner_text('#perf').lower())
    check('simulation is labelled, not claimed as hardware', 'SIMULATED' in pg.inner_text('#modeHint') and 'not hardware-verified' in pg.inner_text('#modeHint'))
    snap(pg, 'Run mode: S1/S2/POT and RGB LED simulated')
    pg.click('#modeDesign'); pg.wait_for_timeout(80)
    check('back to Design restores the design view', js(pg, 'window.__studio.ui.mode') == 'design')
    ctx.close()
    # endregion

    # region Touch (phone, real touch events)
    mctx = browser.new_context(viewport={'width': 384, 'height': 832}, has_touch=True, is_mobile=True, device_scale_factor=2)
    mp = mctx.new_page(); merr = []
    mp.on('pageerror', lambda e: merr.append(str(e)))
    mp.goto(f'{BASE}/studio.html'); mp.wait_for_timeout(500)
    mp.select_option('#examples', 'examples/rgb-mixer-demo.embedlab.json'); mp.wait_for_timeout(400)
    sw_ = [x for x in comps(mp) if x['name'] == 'swatch'][0]
    tx, ty, _ = to_css(mp, sw_['x'] + 5, sw_['y'] + 5)
    mp.touchscreen.tap(tx, ty); mp.wait_for_timeout(100)
    check('touch: tap selects a component', js(mp, 'window.__studio.editor.selection') == [sw_['id']])
    cdp = mctx.new_cdp_session(mp)
    ex, ey, z = to_css(mp, sw_['x'] + 5 + 10, sw_['y'] + 5 - 8)
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': tx, 'y': ty}]})
    for i in range(1, 9): cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': tx + (ex - tx) * i / 8, 'y': ty + (ey - ty) * i / 8}]})
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []}); mp.wait_for_timeout(150)
    sw2 = [x for x in comps(mp) if x['id'] == sw_['id']][0]
    check('touch: drag moves a component', (sw2['x'], sw2['y']) == (sw_['x'] + 10, sw_['y'] - 8), f"{sw2['x']},{sw2['y']}")
    mp.tap('nav.tabbar [data-sheet-btn="add"]'); mp.wait_for_timeout(100)
    vis = mp.locator('[data-add="button"]').is_visible()
    mp.tap('[data-add="button"]'); mp.wait_for_timeout(150)
    check('touch: Add sheet opens and adds a component', vis and len(comps(mp)) == 12)
    mp.tap('nav.tabbar [data-sheet-btn="inspect"]'); mp.wait_for_timeout(100)
    check('touch: Inspect sheet shows the inspector', mp.locator('#inspector').is_visible())
    mp.tap('nav.tabbar [data-sheet-btn="inspect"]'); mp.wait_for_timeout(100)
    mp.tap('#modeRun'); mp.wait_for_timeout(100)
    mp.tap('#hwS1'); mp.wait_for_timeout(100)
    check('touch: S1 tap drives the simulation', list(js(mp, 'window.__studio.sim.focus').values())[0] == 1)
    check('no page errors on mobile', not merr, '; '.join(merr[:3]))
    mctx.close()
    # endregion

    # region Four viewports
    for name, (w, h) in {'desktop-1440x900': (1440, 900), 'tablet-768x1024': (768, 1024), 'mobile-384x832': (384, 832), 'landscape-832x384': (832, 384)}.items():
        vctx = browser.new_context(viewport={'width': w, 'height': h}, has_touch=w < 900)
        vp = vctx.new_page(); vp.goto(f'{BASE}/studio.html'); vp.wait_for_timeout(400)
        vp.select_option('#examples', 'examples/rgb-mixer-demo.embedlab.json'); vp.wait_for_timeout(400)
        vp.evaluate("window.__studio.editor.select([window.__studio.editor.page.components[2].id])"); vp.wait_for_timeout(150)
        m = vp.evaluate("""()=>{const r=e=>e.getBoundingClientRect();const c=r(document.getElementById('screen'));const wrap=document.querySelector('.screenWrap');const unclipped=wrap.scrollWidth<=wrap.clientWidth&&wrap.scrollHeight<=wrap.clientHeight;const s1=r(document.getElementById('hwS1'));
          const off=[...document.querySelectorAll('header button,header select,header input')].filter(e=>{const b=r(e);return b.width>0&&(b.right>innerWidth+1||b.left<-1)}).map(e=>e.id||e.textContent);
          return {overflowX:document.documentElement.scrollWidth-innerWidth,canvas:[Math.round(c.left),Math.round(c.top),Math.round(c.width)],canvasVisible:unclipped&&c.top>=0&&c.bottom<=innerHeight&&c.left>=0&&c.right<=innerWidth,boardButtonsVisible:s1.bottom<=innerHeight&&s1.top>=0,headerOffscreen:off}}""")
        check(f'viewport {name}: no horizontal overflow, display + board inputs visible, toolbar on screen',
              m['overflowX'] <= 0 and m['canvasVisible'] and m['boardButtonsVisible'] and not m['headerOffscreen'], json.dumps(m))
        vp.screenshot(path=f'{OUT}/studio__{name}.png'); vctx.close()
    # endregion
    browser.close()

json.dump({'base': BASE, 'results': results, 'demoFrames': frames,
           'passed': sum(r['pass'] for r in results), 'total': len(results)}, open(f'{OUT}/results.json', 'w'), indent=1)
print(f"\n{sum(r['pass'] for r in results)}/{len(results)} checks passed")
sys.exit(0 if all(r['pass'] for r in results) else 1)
