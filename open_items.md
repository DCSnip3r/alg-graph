# Open items

Found while bootstrapping the [context tree](context/index.md) on 2026-12-06. Unverified ones are marked.

## Planned work

1. **XR in the 3D view.** Try `VueForceGraphVR` from the already-installed `vue-force-graph` before adding XR libraries. Risks are in [view_3d.md](context/view_3d.md#xr-path).
2. ~~**Commutator/conjugate input in the tree generator.**~~ Done 2026-12-06: one alg per line, and node algs are expanded and simplified with 3x3 rules (`combineAlgs`). Needs a manual test in the browser. Saved graphs keep their old labels until an edge is edited.
3. **Menu overhaul / global theme.** Move the repeated hex colors into CSS custom properties in [style.css](src/style.css) and have the scoped styles reference them. See [ui_and_styling.md](context/ui_and_styling.md).

## Cleanup candidates

- Per-folder READMEs under `src/` and `tests/` overlap with `context/` and are partly stale. Candidates for deletion.
- `vite.config.js` and `vite.config.ts` are duplicates. Vite picks `.js` first, so edits to the `.ts` file are ignored.
- Unused components: [DisplaySettingsSubmenu.vue](src/components/submenus/DisplaySettingsSubmenu.vue), [GraphLayoutSubmenu.vue](src/components/submenus/GraphLayoutSubmenu.vue), [TreeGeneratorSubmenu.vue](src/components/submenus/TreeGeneratorSubmenu.vue). Nothing imports them; DisplayAndLayoutSubmenu and the modal replaced them.
- `generateAlgTree` in [useNodeManagement.ts](src/composables/useNodeManagement.ts) has no caller in `src/` (unverified against tests).
- `3d-force-graph` is a direct dependency but only reached through `vue-force-graph` (unverified, may be needed for types).
- [App.vue](src/App.vue) has leftover `.logo` styles from the Vite template; [style.css](src/style.css) is also mostly template defaults (`body { display: flex; place-items: center }`, big `h1`).
- [useTreeGenerator.ts](src/composables/useTreeGenerator.ts): `generateUBranchCluster` repeats the single-node creation path three times, and fixed `delay()` sleeps stand in for awaiting the confluence check. Making `checkAndRepositionNode` the only thing awaited would let the sleeps go.
- Composables take untyped `any` dependency bags (e.g. `useNodeManagement({ ... }: any)`).
- The production build's main chunk is 4.1 MB (1 MB gzipped). Likely A-Frame and the VR/AR force graphs pulled in through `vue-force-graph`'s index (unverified). Lazy-loading the `/3d` route would keep it off the 2D editor's first load.
- [graphDataStore.ts](src/stores/graphDataStore.ts) is in-memory, so reloading `/3d` gives an empty scene.
- [README.md](README.md) clone URL is a placeholder (`your-username`).
