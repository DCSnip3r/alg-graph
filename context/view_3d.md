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

## VR route

"Render in VR" does the same handoff and routes to `/vr` ([ForceGraphVR.vue](../src/components/ForceGraphVR.vue)), which renders `VueForceGraphVR` (wraps [3d-force-graph-vr](https://github.com/vasturiano/3d-force-graph-vr), A-Frame 1.7/WebXR). Built from the [VR route handoff](handoffs/vr_route.md). Not yet tested on a headset.

- Cubes come from the same factory and preload. A-Frame bundles its own three.js fork (`super-three` 0.173.5) while the cubes come from three 0.181. `aframe-forcegraph-component` already builds its default nodes and links with three 0.181 (via `three-forcegraph`) inside A-Frame's scene, so mixing copies is the library's normal path, not something new here.
- Cubes are not billboarded. They keep the factory's orientation, so they stay fixed relative to the space while the user moves around them. The 3D view's billboarding and Shift+drag rotation are desktop workarounds and are not carried into VR (XR has no Shift+drag equivalent). Note that `window.requestAnimationFrame` does not fire during a WebXR session, so any future per-frame cube logic in VR needs an A-Frame component tick.
- Node and link labels appear when the mouse or a controller laser points at them (3d-force-graph-vr tooltip text attached to the camera). Edge labels are not shown permanently.
- The `exit-vr` event on the scene routes back to `/`. Outside VR the page has a close button and A-Frame's own VR button (bottom right).
- 3d-force-graph-vr keeps its default scale: camera 300 units from the origin, cubes scaled ×5. In a headset this may read as a large, distant graph. Scaling the `forcegraph` entity is the likely fix if so.

`VueForceGraphAR` (AR.js, marker-based) is probably the wrong fit for glasses.
