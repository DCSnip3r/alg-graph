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

- Global: [style.css](../src/style.css) is the Vite starter stylesheet plus the Vue Flow base CSS import. It defines no theme variables.
- Every component has its own `<style scoped>` block with hard-coded hex colors (green `#4CAF50` buttons, dark grays `#333`/`#444`, etc.).
- Edge label colors are computed in [useColorUtils.ts](../src/composables/useColorUtils.ts).
