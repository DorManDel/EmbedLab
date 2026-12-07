# EmbedLab Studio

A visual embedded systems development studio with a virtual display, animation editor and C export.

## Prototype v0.3

Open `index.html` in a modern browser. The initial release is a standalone prototype, not a cycle-accurate PIC24 emulator. Generated C requires validation against the target BSP; browser timings are not hardware measurements.

## Deployment

GitHub Pages: deploy from `main`, root folder. Intended custom domain: `embedlab.dormandel.com`, pending owner verification and DNS configuration.

## Development

Use feature branches and pull requests. Preserve the baseline, add automated rendering/export tests, and verify the actual PIC24 driver before claiming hardware compatibility. Do not commit course-provided BSP source or other third-party assets without redistribution permission. The canonical WebForge/PCM UI integration is pending.
