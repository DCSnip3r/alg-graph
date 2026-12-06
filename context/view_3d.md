---
authority: descriptive
last-verified: 2026-12-06
---

# 3D view

"Render in 3D" copies the 2D graph into [graphDataStore.ts](../src/stores/graphDataStore.ts) and routes to `/3d` ([AlgGraph.vue](../src/components/AlgGraph.vue) → [ForceGraph3D.vue](../src/components/ForceGraph3D.vue)). The route is lazy-loaded, so the 3D/VR libraries (~3 MB) load only when it opens. Keep them out of anything the 2D editor imports. The store is not persisted, so a refresh on `/3d` shows an empty graph.

## Pieces

- [graphConverter.ts](../src/utils/graphConverter.ts): Vue Flow nodes/edges → `{ nodes, links }` for the force graph.
- [twisty3DNodeFactory.ts](../src/utils/twisty3DNodeFactory.ts): makes one hidden `TwistyPlayer` per alg, pulls its three.js object via `experimentalCurrentThreeJSPuzzleObject()`, and caches it. `nodeThreeObject` must be synchronous, so everything is preloaded before the graph mounts.
- [ForceGraph3D.vue](../src/components/ForceGraph3D.vue): renders `VueForceGraph3D`, billboards every cube toward the camera each frame, Shift+drag applies a shared extra rotation (stored in display settings).

## XR path

[vue-force-graph](https://github.com/zjfcool/vue-force-graph) already ships `VueForceGraphVR` (wraps [3d-force-graph-vr](https://github.com/vasturiano/3d-force-graph-vr), A-Frame/WebXR) and `VueForceGraphAR` (AR.js marker-based). A-Frame 1.7 is already in `node_modules` as a transitive dep. Both accept `nodeThreeObject`, so the cube factory should carry over.

Things to check when trying it:
- The cube objects are owned by hidden TwistyPlayers that render with their own WebGL context. Inserting the same `Object3D` into A-Frame's scene reparents it, so the hidden players may stop animating or fight over it.
- The camera billboarding in `applyRotationToCubes` reads the force graph's camera. In VR the headset owns the camera.
- `VueForceGraphAR` is marker-based and probably the wrong fit for glasses. VR mode via `immersive-vr`, or `immersive-ar` passthrough if the A-Frame version supports it, is the likelier route.
