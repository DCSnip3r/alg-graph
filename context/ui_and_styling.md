---
authority: descriptive
last-verified: 2026-12-06
---

# UI and styling

## Menu

[MenuOverlay.vue](../src/components/MenuOverlay.vue) is a collapsible panel over the 2D canvas. It stacks three submenus and re-emits their events up to [AlgGraph.vue](../src/components/AlgGraph.vue):

- [AlgorithmsSubmenu.vue](../src/components/submenus/AlgorithmsSubmenu.vue): alg presets (draggable chips), opens the tree generator.
- [GraphSavingSubmenu.vue](../src/components/submenus/GraphSavingSubmenu.vue): save/load/import/export.
- [DisplayAndLayoutSubmenu.vue](../src/components/submenus/DisplayAndLayoutSubmenu.vue): display toggles, layout, scale, "Render in 3D".

Shared building blocks: [CollapsibleHeader.vue](../src/components/shared/CollapsibleHeader.vue), [PartitionBlock.vue](../src/components/shared/PartitionBlock.vue).

The tree generator is a separate modal ([TreeGeneratorModal.vue](../src/components/TreeGeneratorModal.vue)) mounted by AlgGraph.

## Styling

- Global: [style.css](../src/style.css) defines the theme as CSS variables on `:root` (surfaces, text, primary/accent/danger, radius, font) plus base `button` styles. The app is dark-only (`color-scheme: dark`).
- The menu (MenuOverlay, the three submenus, PartitionBlock) uses only the variables. Near-duplicate shades in the menu were merged when it was moved over.
- Still hard-coded: [TwistyNode.vue](../src/components/TwistyNode.vue), the edge components, [TreeGeneratorModal.vue](../src/components/TreeGeneratorModal.vue), [ForceGraph3D.vue](../src/components/ForceGraph3D.vue), and the unused submenus.
- Edge label colors are computed in [useColorUtils.ts](../src/composables/useColorUtils.ts).
