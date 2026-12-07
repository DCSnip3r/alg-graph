# Open items

Found while bootstrapping the [context tree](context/index.md) on 2026-12-06. Unverified ones are marked.

## Planned work

1. **XR in the 3D view.** `/vr` rebuilt on plain three.js + WebXR (AR passthrough and VR) on `feature/xr-three` 2026-12-07, after the A-Frame version rendered nothing. Awaiting a headset test on the Aura. See [view_3d.md](context/view_3d.md#xr-route-vr). Also seen in dev: `twisty-player` custom element defined twice on 2D editor load (not investigated).
2. ~~**Commutator/conjugate input in the tree generator.**~~ Done 2026-12-06: one alg per line, and node algs are expanded and simplified with 3x3 rules (`combineAlgs`). Tested in the browser. Saved graphs keep their old labels until an edge is edited.
3. **Menu overhaul / global theme.** The menu now uses the theme variables in [style.css](src/style.css). The node, edge, tree generator modal and 3D view styles are still hard-coded. See [ui_and_styling.md](context/ui_and_styling.md).

## Cleanup candidates

- Per-folder READMEs under `src/` and `tests/` overlap with `context/` and are partly stale. Candidates for deletion.
- Unused components: [DisplaySettingsSubmenu.vue](src/components/submenus/DisplaySettingsSubmenu.vue), [GraphLayoutSubmenu.vue](src/components/submenus/GraphLayoutSubmenu.vue), [TreeGeneratorSubmenu.vue](src/components/submenus/TreeGeneratorSubmenu.vue). Nothing imports them. DisplayAndLayoutSubmenu is the first two merged, and the tree generator button moved into AlgorithmsSubmenu. Kept for now at the user's request.
- `generateAlgTree` in [useNodeManagement.ts](src/composables/useNodeManagement.ts) has no caller in `src/` (unverified against tests).
- `3d-force-graph` is a direct dependency but only reached through `vue-force-graph` (unverified, may be needed for types).
- [useTreeGenerator.ts](src/composables/useTreeGenerator.ts): `generateUBranchCluster` repeats the single-node creation path three times, and fixed `delay()` sleeps stand in for awaiting the confluence check. Making `checkAndRepositionNode` the only thing awaited would let the sleeps go.
- Composables take untyped `any` dependency bags (e.g. `useNodeManagement({ ... }: any)`).
- The 2D editor's main chunk is still 1.06 MB (188 kB gzipped) after lazy-loading `/3d`. Not investigated.
- [graphDataStore.ts](src/stores/graphDataStore.ts) is in-memory, so reloading `/3d` gives an empty scene.
- [README.md](README.md) clone URL is a placeholder (`your-username`).
