# Generates low-fidelity workspace wireframes (grey boxes only; no visual design decisions).
# Three layouts x three form factors -> one SVG per layout, plus PNG screenshots via Chrome.
import html, os
OUT = '/home/claude/embedlab/docs/wireframes'

# #region drawing helpers
def box(x, y, w, h, label='', sub='', fill='#f4f4f4', bold=False, dash=False, fs=12):
    d = ' stroke-dasharray="5 4"' if dash else ''
    t = f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="6" fill="{fill}" stroke="#666"{d}/>'
    if label:
        t += f'<text x="{x+w/2}" y="{y+h/2 - (7 if sub else -4)}" text-anchor="middle" font-size="{fs}" font-weight="{600 if bold else 400}">{html.escape(label)}</text>'
    if sub:
        for i, line in enumerate(sub.split('|')):
            t += f'<text x="{x+w/2}" y="{y+h/2+10+i*13}" text-anchor="middle" font-size="{fs-2}" fill="#555">{html.escape(line)}</text>'
    return t

def tabs(x, y, w, names, active=0, h=26):
    out, cx, tw = '', x, (w - 4 * (len(names) - 1)) / len(names)
    for i, n in enumerate(names):
        out += box(cx, y, tw, h, n, fill='#d9d9d9' if i == active else '#fff', bold=i == active, fs=11)
        cx += tw + 4
    return out

def board(x, y, w, h):
    # Board illustration placeholder: OLED, buttons, pot, LEDs.
    s = min(w, h)
    o = box(x, y, w, h, fill='#e9e9e9')
    o += f'<text x="{x+10}" y="{y+18}" font-size="11" fill="#444">Board view (Workspace)</text>'
    d = s * 0.42
    o += box(x + w/2 - d/2, y + h*0.16, d, d, '96x96 OLED', 'simulated display', fill='#222', fs=11).replace('fill="#555"', 'fill="#bbb"').replace('font-weight="400">96', 'font-weight="400" fill="#eee">96')
    by = y + h*0.16 + d + 14
    if by + 26 < y + h:
        bw = min(48, (w - 20) / 5 - 6); pitch = bw + 6; start = x + w/2 - (5 * pitch - 6) / 2
        for i, n in enumerate(['S1', 'S2', 'POT', 'LED1', 'LED2']):
            o += box(start + i*pitch, by, bw, 22, n, fill='#fff', fs=10 if bw > 36 else 8)
    return o

def frame(x, y, w, h, title):
    return (f'<text x="{x}" y="{y-8}" font-size="13" font-weight="600">{html.escape(title)}</text>'
            f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="10" fill="#fff" stroke="#222" stroke-width="1.5"/>')

def svg(w, h, body, title):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}" font-family="system-ui, sans-serif">'
            f'<rect width="{w}" height="{h}" fill="#fafafa"/><text x="24" y="34" font-size="20" font-weight="700">{html.escape(title)}</text>'
            f'<text x="24" y="56" font-size="12" fill="#555">Low-fidelity wireframe for comparison only. Not a visual design. Grey boxes = regions; dashed = drawer, overlay or optional.</text>{body}</svg>')

TABS = ['Hardware', 'Logic', 'Display', 'Animation', 'Code', 'Debug/Perf', 'Mechanics']
# #endregion

# #region Layout A: tabbed studio (owner's suggestion)
def layout_a():
    b = ''
    X, Y, W, H = 24, 90, 960, 600
    b += frame(X, Y, W, H, 'Desktop 1440x900 (scaled)')
    b += box(X+10, Y+10, W-20, 30, 'EmbedLab Studio  |  project  |  Play  Pause  Step  Reset  |  Profile: Memory v  |  Optimization Lab', fill='#eee', fs=11)
    b += tabs(X+10, Y+46, W-20, TABS, 1)
    b += box(X+10, Y+80, 190, 360, 'Library', 'Templates & Components|Pages/Scenes|Assets (GIF, pixel art)|Mechanics entries', fs=12)
    b += board(X+210, Y+80, 520, 360)
    b += box(X+740, Y+80, 210, 220, 'Inspector', 'selected Component|typed inputs/outputs|bindings, events', fs=12)
    b += box(X+740, Y+306, 210, 134, 'MCU Task Manager', 'RAM / Flash / stack|SPI bytes, tick time|tier labels E/C/M/H', fs=11)
    b += box(X+10, Y+448, W-20, 142, 'Bottom panel (collapsible): Timeline | Trace | Performance Inspector', 'time-aligned lanes: inputs, Draw Ops, SPI bytes, tick time|browser frame time shown separately', dash=True)
    # Tablet
    X2 = 1010; b += frame(X2, Y, 384, 512, 'Tablet 768x1024 (scaled 0.5)')
    b += box(X2+8, Y+8, 368, 26, 'Top bar + Play/Step', fill='#eee', fs=10)
    b += tabs(X2+8, Y+38, 368, ['HW', 'Logic', 'Disp', 'Anim', 'Code', 'Perf', 'Mech'], 1, 22)
    b += box(X2+8, Y+64, 40, 300, 'Lib', fill='#eee', fs=10)
    b += board(X2+54, Y+64, 322, 300)
    b += box(X2+226, Y+70, 146, 200, 'Inspector', 'slide-over', dash=True, fs=11)
    b += box(X2+8, Y+372, 368, 132, 'Bottom panel', 'Timeline | Trace | Perf tabs', dash=True, fs=11)
    # Mobile
    X3 = 1420; b += frame(X3, Y, 200, 433, 'Mobile 384x832 (scaled 0.52)')
    b += box(X3+6, Y+6, 188, 24, 'Logic v  Play Step', fill='#eee', fs=10)
    b += board(X3+6, Y+36, 188, 210)
    b += box(X3+6, Y+252, 188, 30, 'Mini Task Manager: RAM  SPI  tick', fill='#fff', fs=9)
    b += box(X3+6, Y+288, 188, 139, 'Bottom sheet drawer', 'Library | Inspector|Trace | Perf|(simulator stays fixed)', dash=True, fs=10)
    return svg(1650, 720, b, 'Layout A: Tabbed studio (top tabs, docks around a central board)')
# #endregion

# #region Layout B: workbench with activity rail
def layout_b():
    b = ''
    X, Y, W, H = 24, 90, 960, 600
    b += frame(X, Y, W, H, 'Desktop 1440x900 (scaled)')
    b += box(X+10, Y+10, 44, H-20, '', fill='#ddd')
    for i, n in enumerate(['HW', 'Logic', 'Disp', 'Anim', 'Code', 'Perf', 'Mech', 'Opt', 'v0.3']):
        b += box(X+14, Y+20+i*50, 36, 40, n, fill='#fff' if i != 1 else '#bbb', fs=9)
    b += box(X+60, Y+10, 220, H-20, 'Side panel for the active activity', 'Logic: Blocks palette + Templates|Perf: Task Manager list|Mech: Mechanics Library|v0.3: Display / Animation / GIF', fs=11)
    b += board(X+288, Y+10, 430, 300)
    b += box(X+288, Y+318, 430, 272, 'Editor area', 'Blocks (Blockly) | read-only graph | C code|split view with board above', fs=12)
    b += box(X+726, Y+10, 224, 360, 'Inspector', 'Component properties|bindings, events|Optimization Profile', fs=12)
    b += box(X+726, Y+378, 224, 212, 'Pinned Performance', 'sparklines RAM/SPI/tick|Estimated vs Compiled', fs=11)
    X2 = 1010; b += frame(X2, Y, 384, 512, 'Tablet 768x1024 (scaled 0.5)')
    b += box(X2+8, Y+8, 32, 496, '', fill='#ddd')
    for i in range(7): b += box(X2+11, Y+16+i*40, 26, 32, '', fill='#fff')
    b += board(X2+46, Y+8, 330, 240)
    b += box(X2+46, Y+254, 330, 250, 'Editor area', 'side panel and inspector|open as overlays', fs=11)
    b += box(X2+50, Y+260, 150, 200, 'Side panel', 'overlay', dash=True, fs=10)
    X3 = 1420; b += frame(X3, Y, 200, 433, 'Mobile 384x832 (scaled 0.52)')
    b += box(X3+6, Y+6, 188, 24, 'Activity title  Play', fill='#eee', fs=10)
    b += box(X3+6, Y+36, 188, 330, 'Active activity full screen', 'e.g. Blocks editor', fs=11)
    b += box(X3+120, Y+44, 68, 68, 'mini board', 'PiP', dash=True, fs=9)
    b += tabs(X3+6, Y+372, 188, ['Board', 'Build', 'Code', 'Perf', 'More'], 0, 52)
    return svg(1650, 720, b, 'Layout B: Workbench (activity rail, side panel, board above the editor)')
# #endregion

# #region Layout C: stage + time-aligned timeline (game-engine style)
def layout_c():
    b = ''
    X, Y, W, H = 24, 90, 960, 600
    b += frame(X, Y, W, H, 'Desktop 1440x900 (scaled)')
    b += box(X+10, Y+10, W-20, 30, 'Toolbar: Play Pause Step Reset | Page/Scene v | Profile v | rooms: Mechanics  Optimization Lab  v0.3 Studios', fill='#eee', fs=11)
    b += box(X+10, Y+48, 200, 330, 'Scene tree + Library', 'Pages/Scenes > Components|drag Templates onto the stage', fs=11)
    b += board(X+218, Y+48, 520, 330)
    b += box(X+746, Y+48, 204, 330, 'Inspector', 'Component | Events|State machine|Bindings', fs=12)
    b += box(X+10, Y+386, W-20, 204, '', fill='#f4f4f4')
    b += f'<text x="{X+20}" y="{Y+404}" font-size="12" font-weight="600">Timeline (one time axis for every lane)</text>'
    for i, n in enumerate(['Inputs S1/S2/POT', 'Logic events', 'Draw Ops', 'SPI bytes / tick', 'Animation keyframes']):
        b += box(X+20, Y+414+i*34, 150, 28, n, fill='#fff', fs=10)
        b += box(X+178, Y+414+i*34, 760, 28, '', fill='#e6e6e6')
    b += f'<line x1="{X+520}" y1="{Y+410}" x2="{X+520}" y2="{Y+584}" stroke="#222" stroke-dasharray="3 3"/>'
    X2 = 1010; b += frame(X2, Y, 384, 512, 'Tablet 768x1024 (scaled 0.5)')
    b += box(X2+8, Y+8, 368, 26, 'Toolbar', fill='#eee', fs=10)
    b += board(X2+8, Y+40, 368, 280)
    b += box(X2+8, Y+326, 368, 178, 'Timeline lanes', 'scroll horizontally', fs=11)
    b += box(X2+230, Y+44, 142, 220, 'Inspector', 'drawer', dash=True, fs=10)
    X3 = 1420; b += frame(X3, Y, 200, 433, 'Mobile 384x832 (scaled 0.52)')
    b += box(X3+6, Y+6, 188, 24, 'Scene v  Play Step', fill='#eee', fs=10)
    b += board(X3+6, Y+36, 188, 220)
    b += box(X3+6, Y+262, 188, 70, 'Timeline strip', '2 lanes, scrub', fs=10)
    b += box(X3+6, Y+338, 188, 89, 'Swipe drawers', 'left: Library|right: Inspector', dash=True, fs=10)
    return svg(1650, 720, b, 'Layout C: Stage with time-aligned timeline (game-engine style)')
# #endregion

for name, fn in [('layout-a-tabbed-studio', layout_a), ('layout-b-workbench', layout_b), ('layout-c-stage-timeline', layout_c)]:
    open(f'{OUT}/{name}.svg', 'w').write(fn())
print('ok')

# #region Views: Mechanics Library, Optimization Lab, Performance Inspector (any layout)
def views():
    b = ''
    # Mechanics Library entry: memory comparison (arithmetic values, labelled)
    X, Y = 24, 90
    b += frame(X, Y, 520, 560, 'Mechanics Library: entry "Why no framebuffer on PIC24?"')
    b += box(X+10, Y+10, 160, 540, 'Entries', 'Memory comparison  [spec]|Dirty redraw  [spec, data: T4]|Resource allocation  [planned]|Profiles  [planned]||each: status, ADR, tests', fs=10)
    bars = [('SRAM total (data sheet)', 16384), ('Full RGB565 frame', 18432), ('4-bit palette frame', 4608), ('8-row block buffer', 1536)]
    for i, (n, v) in enumerate(bars):
        w = v / 18432 * 300
        b += f'<text x="{X+180}" y="{Y+40+i*60}" font-size="11">{n}: {v:,} B</text>'
        b += f'<rect x="{X+180}" y="{Y+46+i*60}" width="{w}" height="18" fill="{"#999" if i else "#444"}"/>'
    b += f'<line x1="{X+180+16384/18432*300}" y1="{Y+40}" x2="{X+180+16384/18432*300}" y2="{Y+290}" stroke="#c00" stroke-dasharray="4 3"/>'
    b += box(X+180, Y+300, 330, 70, 'Label: "Computed from sizes (bytes), not measured"', 'links: ADR 0002, research note, tests', fs=10)
    b += box(X+180, Y+380, 330, 170, 'Dirty redraw demo', 'replays a LabC4 Trace: changed digit regions|highlighted, bus bytes per tick (Estimated)', fs=11)
    # Optimization Lab
    X2 = 570
    b += frame(X2, Y, 520, 560, 'Optimization Lab: compare equivalent implementations')
    b += box(X2+10, Y+10, 500, 34, 'Fixture: LabC4 counter 00000-00120 | Profile: Memory v | Equivalence: Trace identical (check)', fill='#eee', fs=10)
    b += box(X2+10, Y+52, 245, 200, 'A: full redraw', 'C code view|metrics table (tier per row)', fs=11)
    b += box(X2+265, Y+52, 245, 200, 'B: per-digit regions', 'C code view|metrics table (tier per row)', fs=11)
    b += box(X2+10, Y+260, 500, 150, 'Graph: bus bytes per tick, A vs B', 'Estimated until T7/T8 provide Compiled / Measured', fs=11)
    b += box(X2+10, Y+418, 500, 132, 'Before/after explanation + Apply / Undo', 'auto-apply only for proven-safe reversible passes (ADR 0009)', fs=11)
    # Performance Inspector
    X3 = 1116
    b += frame(X3, Y, 510, 560, 'Performance Inspector (MCU Task Manager expanded)')
    b += box(X3+10, Y+10, 490, 34, 'Pause  Step  Reset | Tier filter: Estimated  Compiled  Measured  HW-verified', fill='#eee', fs=10)
    for i, n in enumerate(['RAM static / stack reserve', 'Flash', 'Draw Ops per tick', 'SPI bytes per tick', 'Tick work time', 'Peripheral activity']):
        b += box(X3+10, Y+52+i*62, 170, 54, n, fill='#fff', fs=10)
        b += box(X3+188, Y+52+i*62, 312, 54, 'time series lane + tier badge', fill='#e6e6e6', fs=9)
    b += box(X3+10, Y+430, 490, 120, 'Host (browser) performance', 'frame time, simulation speed|kept separate: never reported as MCU numbers', dash=True, fs=11)
    return svg(1650, 680, b, 'Views: Mechanics Library, Optimization Lab, Performance Inspector (fit any layout A/B/C)')
# #endregion

open(f'{OUT}/views-mechanics-optlab-performance.svg', 'w').write(views())
