---
authority: descriptive
last-verified: 2026-12-08
---

# UI and styling

## Menu

[MenuOverlay.vue](../src/components/MenuOverlay.vue) is a collapsible panel over the 2D canvas. Under its header is a row of large action buttons (Render in 3D, Render in VR, Tree Generator), then three submenus. It re-emits their events up to [AlgGraph.vue](../src/components/AlgGraph.vue):

- [AlgorithmsSubmenu.vue](../src/components/submenus/AlgorithmsSubmenu.vue): alg presets, confluence settings. Only the ⠿ handle on each preset row starts a drag (HTML5 drag-and-drop onto the canvas), and the whole row is used as the drag image.
- [GraphSavingSubmenu.vue](../src/components/submenus/GraphSavingSubmenu.vue): example graphs first, then save/load/import/export.
- [DisplayAndLayoutSubmenu.vue](../src/components/submenus/DisplayAndLayoutSubmenu.vue): node and label style, scale, snap, auto arrange.

Touch targets: the action buttons and example chips are at least 44px tall so XR hand pointers can hit them. The preset row buttons (M, i) are 28px; delete is a 32px outlined trash button at the far right end of the row, the drag handle 32×36px, and the layout adjustment controls 32px.

Shared building blocks: [CollapsibleHeader.vue](../src/components/shared/CollapsibleHeader.vue), [PartitionBlock.vue](../src/components/shared/PartitionBlock.vue).

The tree generator is a separate modal ([TreeGeneratorModal.vue](../src/components/TreeGeneratorModal.vue)) mounted by AlgGraph.

## Styling

- Global: [style.css](../src/style.css) defines the theme as CSS variables on `:root` (surfaces, text, primary/accent/danger, radius, font) plus base `button` styles. The app is dark-only (`color-scheme: dark`).
- The menu (MenuOverlay, the three submenus, PartitionBlock) uses only the variables. Near-duplicate shades in the menu were merged when it was moved over.
- Still hard-coded: [TwistyNode.vue](../src/components/TwistyNode.vue), the edge components, [TreeGeneratorModal.vue](../src/components/TreeGeneratorModal.vue), [ForceGraph3D.vue](../src/components/ForceGraph3D.vue), and the unused submenus.
- Edge label colors are computed in [useColorUtils.ts](../src/composables/useColorUtils.ts).
