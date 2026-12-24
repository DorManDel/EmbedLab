# EmbedLab Studio

A visual embedded systems development studio with a virtual display, animation editor and C export.

## Prototype v0.3

Open `index.html` in a modern browser. The initial release is a standalone prototype, not a cycle-accurate PIC24 emulator. Generated C requires validation against the target BSP; browser timings are not hardware measurements.

## Deployment

GitHub Pages: deploy from `main`, root folder. Intended custom domain: `embedlab.dormandel.com`, pending owner verification and DNS configuration.

## Development

Use feature branches and pull requests. Preserve the baseline, add automated rendering/export tests, and verify the actual PIC24 driver before claiming hardware compatibility. Do not commit course-provided BSP source or other third-party assets without redistribution permission. The canonical WebForge/PCM UI integration is pending.

## EmbedLab Studio (preview, dev/v0.4)

A visual UI designer for the PIC24FJ256GA705 Curiosity board + OLED C click, beside the legacy GIF Studio.

```bash
python3 -m http.server 8000      # ES modules need HTTP
# http://localhost:8000/studio.html     (legacy: index.html, also from file://)
node --test "tests/**/*.test.mjs"
```

Design mode edits pages of rectangles, lines, text, images, buttons and sliders (integer pixels, snap, zoom, layers, undo/redo, save/load `.embedlab.json`). Run mode **simulates** S1, S2, the potentiometer and the RGB LED. The Performance panel shows **estimated** SPI payload, overhead, time and memory from the shared draw list. Nothing is hardware-verified yet. Details: `docs/architecture/studio-s1-s2.md`.
