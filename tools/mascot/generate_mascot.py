# Generates the original EmbedLab mascot "Pinbit" (a microcontroller chip with pin legs
# and an LED antenna) in three poses, as 96x96 pixel-art PNGs. Deterministic: rerunning
# produces identical files. Authored for EmbedLab on 2026-12-24 (DEH-57); see ASSETS.md.
import sys
from PIL import Image, ImageDraw

# #region palette and canvas
SIZE = 96
OUTLINE = (29, 59, 74, 255)
BODY = (43, 179, 163, 255)
BODY_SHADE = (31, 140, 128, 255)
PIN = (184, 196, 204, 255)
EYE = (255, 255, 255, 255)
PUPIL = (29, 59, 74, 255)
LED_ON = (255, 210, 63, 255)
LED_OFF = (120, 130, 136, 255)
CHEEK = (255, 140, 150, 255)
# #endregion

def base(draw, led_on):
    """Chip body, pins and antenna shared by every pose."""
    # Pin legs: four per side, drawn first so the body overlaps them.
    for i in range(4):
        y = 40 + i * 10
        draw.rectangle([20, y, 27, y + 4], fill=PIN, outline=OUTLINE)
        draw.rectangle([68, y, 75, y + 4], fill=PIN, outline=OUTLINE)
    # Feet: two short pins at the bottom.
    draw.rectangle([36, 80, 41, 88], fill=PIN, outline=OUTLINE)
    draw.rectangle([54, 80, 59, 88], fill=PIN, outline=OUTLINE)
    # Body: rounded chip package with a shaded lower band and a pin-1 notch dot.
    draw.rounded_rectangle([26, 30, 69, 81], radius=6, fill=BODY, outline=OUTLINE, width=2)
    draw.rectangle([28, 70, 67, 79], fill=BODY_SHADE)
    draw.ellipse([30, 34, 34, 38], fill=BODY_SHADE)
    # Antenna with LED on top.
    draw.rectangle([47, 18, 48, 30], fill=OUTLINE)
    draw.ellipse([42, 9, 53, 20], fill=LED_ON if led_on else LED_OFF, outline=OUTLINE, width=2)

def eyes_open(draw):
    for x in (36, 52):
        draw.ellipse([x, 46, x + 8, 56], fill=EYE, outline=OUTLINE)
        draw.rectangle([x + 3, 49, x + 5, 53], fill=PUPIL)

def eyes_closed(draw):
    for x in (36, 52):
        draw.line([x, 52, x + 8, 52], fill=OUTLINE, width=2)

def eyes_happy(draw):
    for x in (36, 52):
        draw.line([x, 53, x + 4, 48], fill=OUTLINE, width=2)
        draw.line([x + 4, 48, x + 8, 53], fill=OUTLINE, width=2)
    draw.rectangle([33, 58, 36, 60], fill=CHEEK)
    draw.rectangle([59, 58, 62, 60], fill=CHEEK)

def mouth(draw, smile):
    if smile:
        draw.arc([42, 56, 53, 66], start=20, end=160, fill=OUTLINE, width=2)
    else:
        draw.line([44, 62, 51, 62], fill=OUTLINE, width=2)

POSES = {
    'idle': lambda d: (base(d, False), eyes_open(d), mouth(d, False)),
    'blink': lambda d: (base(d, False), eyes_closed(d), mouth(d, False)),
    'happy': lambda d: (base(d, True), eyes_happy(d), mouth(d, True)),
}

if __name__ == '__main__':
    out = sys.argv[1]
    for name, draw_pose in POSES.items():
        im = Image.new('RGBA', (SIZE, SIZE), (0, 0, 0, 0))
        draw_pose(ImageDraw.Draw(im))
        im.save(f'{out}/pinbit-{name}.png', optimize=False)
    print('ok')
