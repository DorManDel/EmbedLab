# T1 baseline: load each ref's index.html, screenshot at 4 viewports, exercise key paths, record console errors.
import sys, json, os, threading, http.server, functools
from playwright.sync_api import sync_playwright
from PIL import Image

ROOT = '/home/claude/baseline'; OUT = sys.argv[1]
REFS = ['main', 'fix_animation-first', 'dev_v0.4']
VIEWS = {'mobile-384x832': (384, 832), 'mobile-land-832x384': (832, 384), 'tablet-768x1024': (768, 1024), 'desktop-1440x900': (1440, 900)}
os.makedirs(OUT, exist_ok=True)

# small 2-frame animated GIF to exercise the GIF importer
gif = os.path.join(OUT, 'test.gif')
f1 = Image.new('RGB', (48, 48), (255, 0, 0)); f2 = Image.new('RGB', (48, 48), (0, 0, 255))
f1.save(gif, save_all=True, append_images=[f2], duration=100, loop=0)

def serve(port):
    h = functools.partial(http.server.SimpleHTTPRequestHandler, directory=ROOT)
    s = http.server.ThreadingHTTPServer(('127.0.0.1', port), h)
    threading.Thread(target=s.serve_forever, daemon=True).start()
serve(8765)

CLICKS = ['s1', 's2', 'invert', 'addframe', 'gen', 'run', 'aNew', 'aLayerAdd', 'aTween', 'aPull', 'aPush', 'aExport', 'aPlay', 'aPause']
ANIM_CLICKS = {'aNew', 'aLayerAdd', 'aTween', 'aPull', 'aPush', 'aExport', 'aPlay', 'aPause'}
report = {}
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', args=['--no-sandbox'])
    for ref in REFS:
        r = report[ref] = {'views': {}, 'clicks': {}, 'errors': []}
        for name, (w, h) in VIEWS.items():
            pg = b.new_page(viewport={'width': w, 'height': h})
            errs = []
            pg.on('pageerror', lambda e, errs=errs: errs.append(str(e)))
            pg.on('console', lambda m, errs=errs: m.type == 'error' and errs.append(m.text))
            pg.goto(f'http://127.0.0.1:8765/{ref}/index.html'); pg.wait_for_timeout(800)
            pg.screenshot(path=f'{OUT}/{ref}__{name}.png')
            sw = pg.evaluate('document.documentElement.scrollWidth')
            r['views'][name] = {'errors': errs, 'horizontal_overflow_px': max(0, sw - w)}
            pg.close()
        pg = b.new_page(viewport={'width': 1440, 'height': 900})
        pg.on('dialog', lambda d: d.dismiss())
        pg.on('pageerror', lambda e: r['errors'].append(str(e)))
        pg.goto(f'http://127.0.0.1:8765/{ref}/index.html'); pg.wait_for_timeout(500)
        for c in CLICKS:
            try:
                # Explicit tab map: a startswith('a') prefix test wrongly routed 'addframe' to Animation (DEH-46).
                tab = 'Animation' if c in ANIM_CLICKS else 'Pixel Art'
                pg.get_by_role('button', name=tab, exact=True).first.click(timeout=2000); pg.wait_for_timeout(100)
                pg.click(f'#{c}', timeout=2000); pg.wait_for_timeout(150); r['clicks'][c] = 'ok'
            except Exception as e:
                r['clicks'][c] = 'fail: ' + str(e).splitlines()[0][:80]
        r['code_len'] = pg.evaluate("document.getElementById('code').value.length")
        pg.get_by_role('button', name='Animation', exact=True).first.click(); pg.click('#aExport'); pg.wait_for_timeout(200)
        r['aCode_len'] = pg.evaluate("document.getElementById('aCode').value.length")
        try:
            pg.get_by_role('button', name='Pixel Art', exact=True).first.click(); pg.set_input_files('#file', gif); pg.click('#importBtn'); pg.wait_for_timeout(800)
            r['gif_import'] = pg.evaluate("document.getElementById('code').value.slice(0,80)")
            r['frames_label'] = pg.evaluate("(document.body.innerText.match(/[Ff]rame[^\\n]{0,30}/)||[''])[0]")
        except Exception as e:
            r['gif_import'] = 'fail: ' + str(e)[:80]
        pg.screenshot(path=f'{OUT}/{ref}__after-clicks-desktop.png', full_page=True)
        pg.close()
    b.close()
json.dump(report, open(f'{OUT}/baseline.json', 'w'), indent=1)
print(json.dumps(report, indent=1))
