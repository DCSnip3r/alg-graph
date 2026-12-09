---
authority: descriptive
last-verified: 2026-12-08
---

# UI and styling

## Menu

[MenuOverlay.vue](../src/components/MenuOverlay.vue) is a collapsible panel over the 2D canvas. Its header reads "Alg Graph" and has a ? button that shows [HelpCard.vue](../src/components/HelpCard.vue), a short how-to (building, confluence, tree generator, 3D/VR controls) to keep in step with behavior. Under the header is a row of large action buttons (Render in 3D, Render in VR, Tree Generator), then three submenus. It re-emits their events up to [AlgGraph.vue](../src/components/AlgGraph.vue):

- [AlgorithmsSubmenu.vue](../src/components/submenus/AlgorithmsSubmenu.vue): alg presets (no group label; the drag hint is the handle's tooltip), confluence settings. Only the ⠿ handle on each preset row starts a drag (HTML5 drag-and-drop onto the canvas), and the whole row is used as the drag image.
- [GraphSavingSubmenu.vue](../src/components/submenus/GraphSavingSubmenu.vue): Examples (three-column grid, names wrap), then "My Graphs": one row with name, Save and Upload, and the saved list under it.
- [DisplayAndLayoutSubmenu.vue](../src/components/submenus/DisplayAndLayoutSubmenu.vue): node and label style, then Layout Adjustments as a label/control grid (scale, snap, auto arrange). Explanations are tooltips on the labels; only the auto-arrange overwrite warning is visible.

Touch targets: the action buttons and example chips are at least 44px tall so XR hand pointers can hit them. The preset row buttons (M, i) are 28px; delete is a 32px outlined trash button at the far right end of the row, the drag handle 32×36px, and the layout adjustment controls 32px.

Shared building blocks: [CollapsibleHeader.vue](../src/components/shared/CollapsibleHeader.vue), [PartitionBlock.vue](../src/components/shared/PartitionBlock.vue).

The tree generator is a separate modal ([TreeGeneratorModal.vue](../src/components/TreeGeneratorModal.vue)) mounted by AlgGraph.

## Styling

- Global: [style.css](../src/style.css) defines the theme as CSS variables on `:root` (surfaces, text, primary/accent/danger, radius, font) plus base `button` styles. The app is dark-only (`color-scheme: dark`).
- [style.css](../src/style.css) also defines a spacing scale (`--space-1`..`--space-4`, 4/8/12/16px) and a type scale (`--text-xs`..`--text-lg`). The menu uses these, not one-off px or em values.
- Button roles, global classes in style.css: plain `<button>` is primary (blue: Save, Load, Apply). `.btn-neutral` is for routine actions, including the three top action buttons. `.btn-danger-outline` is for deletes.
- One disclosure arrow everywhere: the global `.chevron` class (▾, rotated when `.collapsed`), used by MenuOverlay, CollapsibleHeader and PartitionBlock.
- Text hierarchy: submenu titles (CollapsibleHeader) are dark bands, PartitionBlock group labels are muted semibold text in normal case, and control labels are plain text. Disclosure arrows sit right after their label. No `<hr>` between submenus, and PartitionBlocks are unshaded. Submenu content carries the global `.submenu-body` class: a dark left line in the band's color that runs up into its title band (CollapsibleHeader squares its bottom-left corner while open).
- The menu panel has a max height of the viewport and scrolls inside.
- Menu checkboxes are 20px with the primary color, set once in style.css (`.menu-overlay input[type="checkbox"]`).
- The menu (MenuOverlay, the three submenus, PartitionBlock) uses only the variables.
- Still hard-coded: [TwistyNode.vue](../src/components/TwistyNode.vue), the edge components, [TreeGeneratorModal.vue](../src/components/TreeGeneratorModal.vue), [ForceGraph3D.vue](../src/components/ForceGraph3D.vue), and the unused submenus.
- Edge label colors are computed in [useColorUtils.ts](../src/composables/useColorUtils.ts).
