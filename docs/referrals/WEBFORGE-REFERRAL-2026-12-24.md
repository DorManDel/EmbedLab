# Referral brief: WebForge as a possible shared shell and component source

Date: 2026-12-24. From: EmbedLab DEH-28 work package. Status: **referral only.** WebForge is a separate project and does not block EmbedLab. No WebForge code is changed by this brief.

## What exists (source-verified in PCM)

| Record | Revision | Status |
|---|---|---|
| `docs/WEBFORGE_CANONICAL_RULES.md` v1.0 and `docs/WEBFORGE_PRODUCT_PLAN.md` v0.1 | PCM branch `docs/webforge-canonical-rules` @ `36f64c6` (2026-12-05) | In open PCM PR #45, not merged. Text says "Activation subject to PCM PR review/merge" |
| Idea notes `projects/visual-website-builder/ideas/*` (18 files, including radial engine, glass gear, embeddable modules) | PCM `main` @ `fde5d0a` | Ideas; PCM records "Source implementation: none verified" |
| Source registry candidates: Liquid FX v0.3, Settings Engine + UI, VoiceBridge optical glass and theme | MobiLab @ `18385687af70` | Candidates only: "runtime and owner approval are separate gates" |
| Jira | searched 2026-12-24 | No WebForge ticket exists |

**Conclusion:** there is no approved canonical shell, TopBar, Tile, Curtain or liquid-glass preset revision to reuse today. EmbedLab keeps its current v0.3 styling for T5 (DEH-52) and leaves a theming seam (CSS custom properties, components that receive their tokens) so a later WebForge release can be adopted without a layout rewrite.

## Owner's proposed direction, to verify against the existing PCM scope

LEGO-like no-code website authoring: drag-and-drop divs, grids and wrappers; header/body/footer/sidebar templates; responsive layouts with device-specific and automatic options; reusable components; code export.

This largely matches the existing product plan (P0 wrapper/header/sidebar/footer, P1 canvas/grid/flex/breakpoints, P2 templates/export). Two items look new and need owner confirmation before PCM is changed: **automatic layout options** (the plan only specifies breakpoints and constraints) and an explicit **"div/grid/wrapper" primitive layer** below components.

## Reuse candidates that serve both projects

1. **Settings Engine** (MobiLab `labs/settings/engine.js`): registry, store and dock layouts. A candidate for EmbedLab drawers and Inspector persistence.
2. **One Project Document pattern:** both plans independently chose a versioned document, command-based undo, a schema-driven inspector, a component registry and local-first storage. A shared small library is plausible later; it is not a dependency now.
3. **Responsive drawer and fixed-stage behaviour** from EmbedLab's T5, offered back as a WebForge component candidate once tested.

## Suggested next step (not created)

One independent Jira task in WebForge's own scope, such as "WebForge: merge or close PCM PR #45 and pin approved component revisions", created by the owner after reviewing PCM PR #45. EmbedLab does not create it, because it would change another project's scope.
